package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"time"
)

// Pola DLP. Placeholder sama dengan data training model AEGIS.
// $1 (bila ada) adalah awalan yang dipertahankan.
var dlp = []struct {
	api, placeholder string
	secret           bool
	re               *regexp.Regexp
}{
	{"Private key", "[PRIVATE_KEY]", true, regexp.MustCompile(`-----BEGIN [A-Z ]*PRIVATE KEY-----(?s:.*?)(-----END [A-Z ]*PRIVATE KEY-----|$)`)},
	{"Anthropic API", "[SECRET_KEY]", true, regexp.MustCompile(`sk-ant-[A-Za-z0-9_-]{10,}`)},
	{"OpenAI API", "[SECRET_KEY]", true, regexp.MustCompile(`\bsk-[A-Za-z0-9_-]{20,}`)},
	{"AWS", "[SECRET_KEY]", true, regexp.MustCompile(`AKIA[0-9A-Z]{16}`)},
	{"GitHub", "[SECRET_KEY]", true, regexp.MustCompile(`gh[pousr]_[A-Za-z0-9]{30,}`)},
	{"JWT", "[SECRET_KEY]", true, regexp.MustCompile(`eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+`)},
	{"Database", "[DB_URL]", true, regexp.MustCompile(`\b(postgres(ql)?|mysql|mongodb(\+srv)?|redis)://[^\s:/@]*:[^\s@]+@[^\s"']+`)},
	{"Password", "${1}[PASSWORD]", true, regexp.MustCompile(`(?i)((?:password|passwd)\s*[=:]\s*)[^\s\[]+`)},
	{"", "[EMAIL]", false, regexp.MustCompile(`\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b`)},
	{"", "[NIK]", false, regexp.MustCompile(`\b\d{16}\b`)},
	{"", "[PHONE]", false, regexp.MustCompile(`\b(\+?62|0)8\d{7,11}\b`)},
}

// Mask menyamarkan secret dan PII sebelum dikirim ke engine dan disimpan.
func Mask(s string) (out string, apis []string, hasSecret, hasPII bool) {
	apis = []string{}
	for _, p := range dlp {
		if !p.re.MatchString(s) {
			continue
		}
		s = p.re.ReplaceAllString(s, p.placeholder)
		if p.secret {
			apis = append(apis, p.api)
			hasSecret = true
		} else {
			hasPII = true
		}
	}
	return s, apis, hasSecret, hasPII
}

// engineTimeout: model di CPU bisa butuh beberapa detik (ENGINE_TIMEOUT, detik).
func engineTimeout() time.Duration {
	if n, err := strconv.Atoi(os.Getenv("ENGINE_TIMEOUT")); err == nil && n > 0 {
		return time.Duration(n) * time.Second
	}
	return 8 * time.Second
}

var rank = map[string]int{"AMAN": 1, "RENDAH": 2, "TINGGI": 3, "KRITIS": 4}

// classify memanggil AI Engine per potongan lalu mengambil level tertinggi.
func classify(ctx context.Context, url, text string) (level string, conf float64, err error) {
	r := []rune(text)
	for i := 0; i < len(r); i += 1500 {
		body, _ := json.Marshal(map[string]string{"text": string(r[i:min(i+1500, len(r))])})
		req, err := http.NewRequestWithContext(ctx, "POST", url+"/classify", bytes.NewReader(body))
		if err != nil {
			return "", 0, err
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Engine-Key", os.Getenv("ENGINE_KEY"))
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			return "", 0, err
		}
		var out struct {
			Level      string  `json:"level"`
			Confidence float64 `json:"confidence"`
		}
		err = json.NewDecoder(res.Body).Decode(&out)
		res.Body.Close()
		if err != nil || res.StatusCode != 200 || rank[out.Level] == 0 {
			return "", 0, errors.New("engine gagal")
		}
		if rank[out.Level] > rank[level] || (out.Level == level && out.Confidence < conf) {
			level, conf = out.Level, out.Confidence
		}
	}
	if level == "" {
		return "", 0, errors.New("prompt kosong")
	}
	return level, conf, nil
}

func Decide(level string, conf float64, hasSecret, hasPII bool, err error) (string, string) {
	if err != nil {
		return "", "TIDAK_DIPINDAI"
	}
	// level selalu dari model; secret atau PII hanya membuat status REVIEW
	if level != "AMAN" || conf < 0.70 || hasSecret || hasPII {
		return level, "REVIEW"
	}
	return level, "AMAN"
}
