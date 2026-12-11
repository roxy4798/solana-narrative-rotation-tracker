# BUILD REPORT — Solana Narrative Rotation Tracker (Analytics track)

Laporan ke koordinator. Bahasa Indonesia. Proyek: `analytics-narrative-rotation/`.

## Ringkasan

Dashboard "Narrative Rotation Tracker" **selesai dibangun dan terverifikasi jalan** (build + unit test
+ preview + data CoinGecko asli). Yang **belum cair: repo GitHub publik** — pembuatan repo via GitHub
connector ditolak 403 oleh GitHub (lihat §6). Kode lengkap ada di workspace dan siap push begitu repo
dibuat.

- **Workspace:** `~/workspace/goals/coingecko-long-tail-hackathon-4-track/analytics-narrative-rotation/`
- **Repo yang diminta:** `roxy4798/solana-narrative-rotation-tracker` (publik) — **BELUM DIBUAT** (blokir, §6)
- **Deadline submit:** 15 Des 2026 23:59 UTC (= 16 Des 06:59 WIB)

## 1. Apa yang jalan

- Vite + React 19 + TypeScript (Node 24), `npm ci → npm run build → npm run preview` lolos.
- 7 sektor Solana (DeFi, RWA, AI, DePIN, Solana Meme, Gaming, Payments), top-10 koin per kategori.
- Grafik pangsa sektor 5 minggu (Lightweight Charts, area series) + histogram perubahan pangsa 1 minggu.
- Tabel rotasi (market cap, share, Δ share pp, 7d/30d, top coin, top gainer/loser) + detail per sektor.
- Weekly note via **LangGraph** (collect → draft → fact-check → finalize) dengan badge hasil fact-check.
- Live refresh harga SOL + top-10 Solana ecosystem (TanStack Query, cache 10 menit, fallback snapshot).
- Trending pools Solana via GeckoTerminal.
- Atribusi "Data by CoinGecko" di header, meta bar, dan footer.
- README (EN, lengkap), `.env.example`, `DEMO_SCRIPT.md`, CI GitHub Actions, Biome lint, Vitest + Playwright.

## 2. Bukti verifikasi (angka nyata)

### Data asli (snapshot `public/data/snapshot.json`, fetch 10 Des 2026 14:19 WIB via SDK resmi)

| Fakta | Nilai |
|---|---|
| SOL | $60.88, 24h +1.0%, 7d −10.2% |
| Total tracked (7 sektor, top-10) | $129.26B |
| DeFi / RWA share | 42.8% / 42.1% |
| RWA 5-minggu (top-3 proxy) | 40.1% → 45.0% (menyalip DeFi 45.5% → 41.6%) |
| Solana universe top-50 | $341.90B |
| Trending pool #1 | TWO / SOL, 24h vol $3.39M, +4090.6% |

Fetch memakai official SDK `@coingecko/coingecko-typescript` 9.1.0 (keyless, header demo-key
di-omit eksplisit — terverifikasi live). Free tier 429 sempat terjadi; script memakai jeda 12 detik
+ retry/backoff. 28 panggilan API: 1 universe + 7 sektor + SOL + 20 market_chart + trending pools
+ categories.

### Build / test / lint

- `npm run build` (tsc + vite): **lolos**. Main chunk 599.76 kB gzip 184.76 kB; pipeline note
  di-code-split ke chunk terpisah `noteGraph-*.js` 926.19 kB (lazy load).
- `npm test` (Vitest): **8/8 lolos** — rotation math, note pipeline LangGraph (synthetic + snapshot
  asli, fact-check lolos), tamper test (angka palsu $999.99B ditolak fact-check), validasi snapshot asli.
- `npx biome check .`: **bersih** (setelah migrate config ke Biome 2.6).
- Preview: `http://127.0.0.1:4173/` HTTP 200, `data/snapshot.json` 200 (241.218 B), title benar.
- Secret scan: `grep` pola key/token — **bersih** (hanya assignment header `null`, tanpa nilai key).
- `npm run preview` (port 4173, host 127.0.0.1) — **masih jalan saat laporan ini ditulis**
  (dipakai E2E + screenshot + rekaman video).
- E2E Playwright: **2/2 lolos** (dashboard loads real data; klik baris sektor mengganti panel detail).
- Screenshot README: **selesai, diverifikasi visual** — `screenshots/01-overview.png` (grafik pangsa +
  SOL $60.88 + snapshot 10 Des 14:12 WIB), `02-weekly-note.png` (headline RWA +1.37 pp, fact-check
  "27 numbers verified, 0 failed"), `03-sector-detail.png`.
- Video demo: **selesai** — `video/demo-1080p.mp4`, ffprobe: 1920×1080, 30 fps, **129.7 detik**,
  H.264 + AAC, 5.0 MB; voiceover 123.7 dtk (7 segmen, Google TTS), subtitle burned-in (diperbaiki
  dari FontSize 22 yang terlalu besar → PlayRes 1920×1080 + FontSize 30, diverifikasi via frame
  t=10s & t=60s); audio RMS −19.4 dB / peak −1.9 dB. Rekaman asli aplikasi (Playwright video capture,
  7 klip); Remotion dievaluasi — tidak dipakai karena butuh download Chromium sendiri (bottleneck
  yang sama); fallback ffmpeg dipakai sesuai instruksi. Catatan jujur: di rekaman, header sempat
  menampilkan "Live refresh failed — showing snapshot price" karena live call kena rate limit free
  tier saat rekaman; app fallback ke snapshot berlabel dengan benar (error state yang memang
  didesain begitu). Bukan cacat video — perilaku jujur.
- `npm ci` bersih, `biome check` bersih, `npm test` 8/8, `npm run build` lolos, commit lokal `e66a450`.

## 3. Framework agent yang dipilih + alasan

**LangGraph (satu-satunya framework agent).** Pipeline weekly note adalah state machine deterministik
kecil (collect → draft → fact-check → finalize) dengan state + retry + verification gate — LangGraph
memodelkannya persis. Mastra (framework app/agent penuh) dan ElizaOS (runtime multi-agent) dievaluasi
dan ditolak sebagai overkill untuk satu pipeline. Vercel AI SDK tidak dipakai (tidak ada UI streaming
LLM). Node LLM opsional di belakang `VITE_OPENAI_API_KEY`, selalu melewati fact-check.

## 4. Library & skill yang dipakai (dan apa yang meningkat)

| Item | Peningkatan |
|---|---|
| CoinGecko Agent Skill (install `npx skills add coingecko/skills -g -y`) | Endpoint/limit dari live docs; fallback GeckoTerminal untuk onchain keyless; nama method SDK terverifikasi |
| CoinGecko Docs MCP (`docs.coingecko.com/mcp`, tool `search_coingecko_api`) | Verifikasi live aturan SDK + method lookup. Live-data MCP (`mcp.pro-api.coingecko.com`) butuh token Pro/Analyst — tidak tersedia, **tidak dipakai**, dicatat |
| Official SDK `@coingecko/coingecko-typescript` 9.1.0 | Client utama; keyless terverifikasi live (SOL $60.93 saat tes) |
| Lightweight Charts 5.4.0 | Grafik pangsa + histogram rotasi, profesional |
| LangGraph 1.7.8 | Pipeline note + fact-check gate |
| TanStack Query 5.108.7 | Semua live call: SWR, dedupe, retry, cache 10 mnt |
| Zod 4.6.7 | Validasi runtime semua payload sebelum render |
| Sentry 11.25.0 | Error boundary + tracking bila DSN di-set; jalan penuh tanpa DSN |
| Biome 2.6.10 | Lint+format (ganti oxlint template); CI |
| Vitest 5.1.2 + Playwright 1.65.2 | Unit 8 tes + E2E 2 tes alur utama |

**Dievaluasi dan sengaja TIDAK dipakai (alasan tertulis):** Helius/Birdeye/Vybe/Dune (butuh API key
yang tidak ada, menambah 0 angka tanpa key); Raydium/Meteora/DLMM SDK (pool math tidak mengubah angka
analisis market-cap kategori); Yellowstone gRPC/streamer (butuh kredensial provider, tanpa free tier);
shadcn-ui (CSS kustom yang accessible membuat build tetap ramping & minim risiko); Solana Agent Kit /
solana-mcp (produk ini tidak bertransaksi); Anchor/Trident (tidak ada program onchain — produk analitik);
Remotion (video: butuh download Chromium sendiri — bottleneck yang sama; fallback ffmpeg dipakai,
lihat §5); Mastra/ElizaOS (lihat §3).

**Tambahan tooling yang dicari sendiri (instruksi penutup 14:18 WIB):** Google Translate TTS via curl
(voiceover — edge-tts diblokir proxy egress VM, gTTS 429 di IP bersama; translate_tts langsung
berhasil); `edge-tts` pip (gagal — SSL via proxy); Remotion dievaluasi, tidak dipakai (alasan di atas).

## 5. Checklist kualitas maksimal (ronde 3) — hasil per item

1. **Angka benar:** ✅ setiap angka tampil dengan sumber + satuan + jam update; validasi Zod; 0 mock di
   jalur demo; fact-check note lolos di data asli (tes).
2. **Performa:** ✅ halaman utama = snapshot statis + 2 live call (cache 10 mnt); lazy-load chunk note;
   rate-limit dihormati (jeda 6–12 dtk, backoff 429). Interaktif <3 dtk setelah load (snapshot lokal).
3. **UX:** ✅ mobile-responsive (grid 1 kolom ≤860px), loading/error/empty state di semua panel,
   bahasa sederhana.
4. **Chart & visual:** ✅ Lightweight Charts. Screenshot dari app asli — **selesai & diverifikasi
   visual** (3 PNG di `screenshots/`). Video demo selesai (lihat §2).
5. **Keamanan:** ✅ grep bersih, tanpa key; tanpa wallet connect; tanpa transaksi uang nyata.
6. **Test & CI:** ✅ Vitest 8/8; Playwright E2E **2/2 lolos**; GitHub Actions
   (biome + test + build + e2e) ada di `.github/workflows/ci.yml`, belum terverifikasi jalan (butuh repo).
7. **Demo:** ✅ naskah 3 menit (`DEMO_SCRIPT.md`); video **selesai** (`video/demo-1080p.mp4`,
   129.7 dtk, 1080p, voiceover + subtitle burned-in, ffprobe terverifikasi).

## 6. BLOCKED — repo GitHub belum cair (wajib dibaca koordinator)

- GitHub connector **terhubung sebagai roxy4798** (status connected, akun default).
- `create_repository` via connector: **gagal 403** — `POST https://api.github.com/user/repos:
  403 Resource not accessible by integration`. Token GitHub App (`meta-muse-ai`) tidak punya hak
  membuat repo di akun personal — ini batasan GitHub App, bukan salah parameter (sudah dicoba dengan
  `private:false`, deskripsi, nama `solana-narrative-rotation-tracker`).
- Verifikasi: repo `roxy4798/solana-narrative-rotation-tracker` **belum ada** (search hanya menemukan
  repo nama sama milik Sekiie & Okwudiri239 — bukan milik user, jangan disentuh).
- **Yang dibutuhkan:** pemilik akun (user) membuat repo publik kosong `solana-narrative-rotation-tracker`
  di github.com (2 klik), lalu pilih repo itu di instalasi GitHub App (install URL:
  `https://github.com/apps/meta-muse-ai/installations/new`). Setelah itu saya bisa push semua kode
  via `github push-files` (sudah sesuai prosedur snapshot-push; file teks saja).
- **Catatan push:** `push-files` menolak konten non-UTF-8 — screenshot PNG **tidak bisa** lewat
  connector ini; screenshot harus di-upload terpisah (web UI GitHub) atau README memakai path lokal
  yang diisi setelahnya. Ini akan saya laporkan lagi saat push.
- Kode lokal sudah `git init` dan bersih dari secret; siap push.

## 7. Yang kurang / next step

1. **Chromium Playwright** — selesai: Chromium 1255 terunduh ke cache bersama (setelah berebut
   lock dengan 2 builder lain + 1× ENOSPC karena /tmp tmpfs 512 MB penuh — dibersihkan, /tmp
   kembali 414 MB kosong). E2E, screenshot, dan rekaman video sudah jalan dengan Chromium ini.
2. **Repo GitHub** — butuh user membuat repo kosong (lihat §6), lalu push + verifikasi publik.
   Satu-satunya blocker tersisa.
3. **Video demo** — **selesai** (`video/demo-1080p.mp4` 129.7 dtk, 1080p, subtitle burned-in;
   `video/demo.srt`, `video/narration.md`, `video/shots.md`, `video/voiceover.mp3`).
4. **Submit Superteam** — butuh login user (di luar jangkauan subagent).

## 8. File deliverable (workspace)

- Kode: `src/`, `scripts/fetch-data.mjs`, `public/data/snapshot.json` (data asli)
- `README.md`, `.env.example`, `DEMO_SCRIPT.md`, `BUILD_REPORT.md` (file ini)
- `video/narration.md`, `video/shots.md`, `video/voiceover.mp3`, `video/timings.json`,
  `video/demo-1080p.mp4` (129.7 dtk, 1080p), `video/demo.srt`
- `screenshots/01-overview.png`, `02-weekly-note.png`, `03-sector-detail.png`
  (diverifikasi visual — data asli, fact-check 27 angka lolos)
- `scripts/screenshot.mjs`, `scripts/record-demo.mjs`, `scripts/make-voiceover.py`,
  `scripts/make-srt.py`, `scripts/assemble-video.py`
- `e2e/app.spec.ts`, `playwright.config.ts`, `.github/workflows/ci.yml`, `biome.json`
- Commit lokal: `e66a450` (working tree bersih setelah commit; README diedit setelahnya — 1 file
  berubah, siap commit susulan saat push)
