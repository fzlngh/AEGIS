package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"regexp"
)

var secrets = []struct {
	api string
	re  *regexp.Regexp
}{
	{"Anthropic API", regexp.MustCompile(`sk-ant-[A-Za-z0-9_-]{10,}`)},
	{"OpenAI API", regexp.MustCompile(`sk-(proj-)?[A-Za-z0-9_]{20,}`)},
	{"AWS", regexp.MustCompile(`AKIA[0-9A-Z]{16}`)},
	{"GitHub", regexp.MustCompile(`gh[pousr]_[A-Za-z0-9]{30,}`)},
	{"Database", regexp.MustCompile(`(postgres|mysql|mongodb)(\+srv)?://[^\s:]+:[^\s@]+@[^\s]+`)},
}
var pii = regexp.MustCompile(`[\w.+-]+@[\w-]+\.[\w.]+|\b\d{16}\b`)

// Mask menyamarkan secret dan PII sebelum disimpan.
func Mask(s string) (out string, apis []string, hasSecret, hasPII bool) {
	apis = []string{}
	for _, p := range secrets {
		if p.re.MatchString(s) {
			s = p.re.ReplaceAllString(s, "[SECRET]")
			apis = append(apis, p.api)
			hasSecret = true
		}
	}
	hasPII = pii.MatchString(s)
	return pii.ReplaceAllString(s, "[PII]"), apis, hasSecret, hasPII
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
	if hasSecret {
		level = "KRITIS"
	}
	if level != "AMAN" || conf < 0.70 || hasPII {
		return level, "REVIEW"
	}
	return level, "AMAN"
}
