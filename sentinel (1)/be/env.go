package main

import (
	"os"
	"strings"
)

// loadEnv membaca .env lokal tanpa menimpa variabel yang sudah ada.
func loadEnv() {
	b, _ := os.ReadFile(".env")
	for _, line := range strings.Split(string(b), "\n") {
		k, v, ok := strings.Cut(strings.TrimSpace(line), "=")
		if ok && !strings.HasPrefix(k, "#") && os.Getenv(k) == "" {
			os.Setenv(k, v)
		}
	}
	sbURL, sbKey = os.Getenv("SUPABASE_URL"), os.Getenv("SUPABASE_SERVICE_KEY")
	engine = strings.TrimRight(os.Getenv("ENGINE_URL"), "/")
}
