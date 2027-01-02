package main

import (
	"strings"
	"testing"
)

func TestMask(t *testing.T) {
	in := "sk-proj-abc_def-ghijklmnopqrstuv DB_PASSWORD=rahasia budi@contoh.co.id 081234567890 3201123456789012 postgres://u:pw@db/x"
	out, apis, sec, pii := Mask(in)
	for _, bocor := range []string{"sk-proj", "rahasia", "budi@", "0812", "3201123456789012", "u:pw"} {
		if strings.Contains(out, bocor) {
			t.Fatalf("bocor %q: %s", bocor, out)
		}
	}
	if !sec || !pii || len(apis) != 3 {
		t.Fatal(out, apis, sec, pii)
	}
	if out, _, sec, pii := Mask("tolong ringkas rapat"); out != "tolong ringkas rapat" || sec || pii {
		t.Fatal(out)
	}
}

func TestDecide(t *testing.T) {
	for _, lv := range []string{"AMAN", "RENDAH", "TINGGI", "KRITIS"} {
		if l, _ := Decide(lv, .9, true, true, nil); l != lv {
			t.Fatal("level model berubah:", lv, l)
		}
	}
	if l, s := Decide("AMAN", .9, true, false, nil); l != "AMAN" || s != "REVIEW" {
		t.Fatal(l, s)
	}
	if _, s := Decide("AMAN", .5, false, false, nil); s != "REVIEW" {
		t.Fatal(s)
	}
}
