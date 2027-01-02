package main

// Mode uji tanpa Supabase (DEV_MODE=1): data hanya di memori, hilang saat server mati.

import (
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"time"
)

var (
	devMu    sync.Mutex
	devScans []map[string]any // terbaru di depan
	devSeq   int
)

// sbDev meniru sebagian kecil PostgREST dan Auth yang dipakai handler.
func sbDev(method, path, _ string, body, out any) int {
	devMu.Lock()
	defer devMu.Unlock()
	var result any
	code := 200
	switch {
	case path == "/auth/v1/user":
		result = map[string]string{"id": "dev"}
	case strings.HasPrefix(path, "/rest/v1/device_tokens"):
		result = []map[string]string{{"user_id": "dev"}}
	case method == "POST" && path == "/rest/v1/scans":
		row := toMap(body)
		devSeq++
		row["id"] = fmt.Sprint(devSeq)
		row["created_at"] = time.Now().UTC()
		devScans = append([]map[string]any{row}, devScans...)
		code = 201
	case method == "GET" && strings.HasPrefix(path, "/rest/v1/scans"):
		result = devScans[:min(len(devScans), 100)]
	case method == "PATCH" && strings.HasPrefix(path, "/rest/v1/scans"):
		rows := []map[string]any{}
		for _, r := range devScans {
			if strings.Contains(path, "id=eq."+r["id"].(string)+"&") {
				for k, v := range toMap(body) {
					r[k] = v
				}
				rows = append(rows, r)
			}
		}
		result = rows
	default:
		return 404
	}
	if out != nil && result != nil {
		b, _ := json.Marshal(result)
		if json.Unmarshal(b, out) != nil {
			return 502
		}
	}
	return code
}

func toMap(v any) map[string]any {
	m := map[string]any{}
	b, _ := json.Marshal(v)
	json.Unmarshal(b, &m)
	return m
}
