package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
)

var (
	sbURL  = os.Getenv("SUPABASE_URL")
	sbKey  = os.Getenv("SUPABASE_SERVICE_KEY")
	engine = os.Getenv("ENGINE_URL")
	client = &http.Client{Timeout: 5 * time.Second}
)

type ctxKey struct{}

func uid(r *http.Request) string { return r.Context().Value(ctxKey{}).(string) }

// sb memanggil Supabase (PostgREST / Auth); diganti sbDev pada DEV_MODE.
var sb = sbHTTP

func sbHTTP(method, path, bearer string, body, out any) int {
	b, _ := json.Marshal(body)
	req, err := http.NewRequest(method, sbURL+path, bytes.NewReader(b))
	if err != nil {
		return 502
	}
	req.Header.Set("apikey", sbKey)
	req.Header.Set("Authorization", "Bearer "+bearer)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Prefer", "return=representation")
	res, err := client.Do(req)
	if err != nil {
		return 502
	}
	defer res.Body.Close()
	if out != nil && res.StatusCode < 300 {
		if json.NewDecoder(res.Body).Decode(out) != nil {
			return 502
		}
	}
	return res.StatusCode
}

func hash(s string) string { h := sha256.Sum256([]byte(s)); return hex.EncodeToString(h[:]) }

func reply(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

// auth menerima JWT Supabase (web) atau token perangkat "snt_" (hanya untuk scan).
func auth(device bool) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			t := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
			id := ""
			if strings.HasPrefix(t, "snt_") && device {
				var rows []struct {
					UserID string `json:"user_id"`
				}
				sb("PATCH", "/rest/v1/device_tokens?token_hash=eq."+hash(t), sbKey,
					map[string]any{"last_seen": time.Now().UTC()}, &rows)
				if len(rows) == 1 {
					id = rows[0].UserID
				}
			} else if t != "" {
				var u struct {
					ID string `json:"id"`
				}
				sb("GET", "/auth/v1/user", t, nil, &u)
				id = u.ID
			}
			if id == "" {
				reply(w, 401, map[string]string{"error": "tidak berwenang"})
				return
			}
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, id)))
		})
	}
}

func scan(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Prompt string `json:"prompt"`
		Source string `json:"source"`
	}
	if json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in) != nil || strings.TrimSpace(in.Prompt) == "" {
		reply(w, 400, map[string]string{"error": "prompt wajib diisi"})
		return
	}
	masked, apis, sec, hasPII := Mask(in.Prompt)
	ctx, cancel := context.WithTimeout(r.Context(), engineTimeout())
	defer cancel()
	level, conf, err := classify(ctx, engine, masked)
	if err != nil {
		log.Println("engine:", err)
	}
	level, status := Decide(level, conf, sec, hasPII, err)
	row := map[string]any{"user_id": uid(r), "source": in.Source, "prompt_masked": masked,
		"level": level, "status": status, "confidence": conf, "affected_apis": apis}
	if code := sb("POST", "/rest/v1/scans", sbKey, row, nil); code >= 300 {
		reply(w, 502, map[string]string{"error": "gagal menyimpan"})
		return
	}
	reply(w, 200, row)
}

func list(w http.ResponseWriter, r *http.Request) {
	rows := []map[string]any{}
	if sb("GET", "/rest/v1/scans?order=created_at.desc&limit=100&user_id=eq."+uid(r), sbKey, nil, &rows) >= 300 {
		reply(w, 502, map[string]string{"error": "gagal memuat"})
		return
	}
	reply(w, 200, rows)
}

func patch(w http.ResponseWriter, r *http.Request) {
	var in struct {
		IsRead    *bool  `json:"is_read,omitempty"`
		Corrected string `json:"corrected_level,omitempty"`
	}
	if json.NewDecoder(r.Body).Decode(&in) != nil || (in.Corrected != "" && rank[in.Corrected] == 0) {
		reply(w, 400, map[string]string{"error": "data tidak valid"})
		return
	}
	rows := []any{}
	code := sb("PATCH", "/rest/v1/scans?id=eq."+url.QueryEscape(chi.URLParam(r, "id"))+"&user_id=eq."+uid(r), sbKey, in, &rows)
	if code >= 300 || len(rows) == 0 {
		reply(w, 404, map[string]string{"error": "tidak ditemukan"})
		return
	}
	reply(w, 200, rows[0])
}

func stats(w http.ResponseWriter, r *http.Request) {
	var rows []struct{ Level, Status string }
	if sb("GET", "/rest/v1/scans?select=level,status&user_id=eq."+uid(r), sbKey, nil, &rows) >= 300 {
		reply(w, 502, map[string]string{"error": "gagal memuat"})
		return
	}
	out := map[string]int{}
	for _, x := range rows {
		if x.Level == "" {
			out[x.Status]++
		} else {
			out[x.Level]++
		}
	}
	reply(w, 200, out)
}

func newToken(w http.ResponseWriter, r *http.Request) {
	b := make([]byte, 24)
	rand.Read(b)
	t := "snt_" + hex.EncodeToString(b)
	if sb("POST", "/rest/v1/device_tokens", sbKey, map[string]string{"user_id": uid(r), "token_hash": hash(t)}, nil) >= 300 {
		reply(w, 502, map[string]string{"error": "gagal membuat token"})
		return
	}
	reply(w, 201, map[string]string{"token": t})
}

func main() {
	loadEnv()
	origin := os.Getenv("WEB_ORIGIN")
	if origin == "" {
		origin = "http://localhost:3000"
	}
	addr := ":8080"
	if os.Getenv("DEV_MODE") == "1" {
		sb, addr = sbDev, "127.0.0.1:8080" // tanpa login, jadi hanya bisa diakses dari PC ini
		log.Println("DEV_MODE: tanpa Supabase dan tanpa login")
	}
	r := chi.NewRouter()
	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH")
			if r.Method == "OPTIONS" {
				w.WriteHeader(204)
				return
			}
			next.ServeHTTP(w, r)
		})
	})
	r.With(auth(true)).Post("/api/v1/scan", scan)
	r.Group(func(r chi.Router) {
		r.Use(auth(false))
		r.Get("/api/v1/scans", list)
		r.Patch("/api/v1/scans/{id}", patch)
		r.Get("/api/v1/stats", stats)
		r.Post("/api/v1/tokens", newToken)
	})
	log.Println("backend di", addr, "engine:", engine)
	log.Fatal(http.ListenAndServe(addr, r))
}
