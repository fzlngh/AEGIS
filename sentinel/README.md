# SENTINEL (inti v1)

1. Jalankan `supabase/schema.sql` di Supabase self-hosted.
2. Backend: `cd be && go mod tidy`, set SUPABASE_URL, SUPABASE_SERVICE_KEY, ENGINE_URL, WEB_ORIGIN=http://localhost:3000, lalu `go run .`
3. Frontend: `cd fe-test && npm install`, isi `.env.local` (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_API_URL), lalu `npm run dev`
4. Tes FE: `npm test`
5. Hook: set SENTINEL_URL, SENTINEL_TOKEN (dari POST /api/v1/tokens), SENTINEL_SOURCE.

AI Engine (belum dibuat): POST /classify {"text"} -> {"level","confidence"}. Tanpa engine, hasil = TIDAK_DIPINDAI.

## Coba cepat di http://localhost:3000
`cd fe-test && npm install && npm run dev`
Mode demo aktif lewat `fe-test/.env.local` (NEXT_PUBLIC_DEMO=1). Hapus baris itu untuk memakai BE asli.
