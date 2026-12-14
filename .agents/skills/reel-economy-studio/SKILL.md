---
name: reel-economy-studio
description: Workflow produksi dokumenter long-form YouTube 16:9 (mode ramping 8-10 menit untuk Ep 02+, max-CTR) khusus channel Reel Economy di D:\PROYEK\PRO-Shorts-Studio: ide Blue-Ocean & fact-check, Edge TTS ryan-uk Rp 0 (atau ElevenLabs API), aturan ketat 0% visual reuse (foto arsip + video 35mm + animasi 2D variatif + stickman kertas arsip), 7 gaya selective editorial emphasis TANPA auto-caption, BGM Act crossfade 3.0 detik + SFX presisi, proteksi CPU & ukuran YouTube ringkas, Director Screening Room + review-notes.json, auto chapters.txt & Soft-CC subtitles-en.srt, serta Publish Pack ala Depth Theory. Gunakan saat user ingin membuat, merevisi, atau mempublikasikan episode Reel Economy.
---

# Reel Economy Studio — 16:9 Long-Form Documentary Workflow (YouTube Tier-1)

Workspace root: `d:\PROYEK\PRO-Shorts-Studio`
Channel folder: `channels/reel-economy/<ep-slug>/`

---

## Core Non-Negotiable Rules

1. **STRICT 0% Visual Reuse:** Every single shot across the entire 15–20 min documentary MUST use a unique photo, 35mm archival video cut, or 2D animation (`auditZeroReuse` must report `duplicates: []`).
2. **NO Burned Auto-Captions — Frequent Varied Descriptive Editorial Overlays:** Never render word-by-word Shorts auto-captions onto video. Instead, place **frequent descriptive editorial helper overlays** throughout photo/video shots to actively reinforce and clarify what the visual and VO are explaining, rotating richly across all **7 varied Selective Editorial Emphasis styles** (`pill`, `stamp`, `editorial`, `quote`, `highlight`, `ticker`, `callout`) via `tools/render-reel-overlays.mjs`. **Zero-Overlap Rule:** NEVER place two lower-left overlays (e.g. `callout` + `pill`) active at the same timestamp — stagger `in`/`out` cleanly or pair opposite screen zones (e.g. lower-left `pill` + upper-right `stamp`/`ticker`).
3. **Always Export Clean Soft-CC (`output/subtitles-en.srt`) & `output/chapters.txt`:** Generated automatically by `tools/stitch-reel.mjs` from `vo-align/*.json` for YouTube's CC tab (SEO + accessibility without cluttering picture).
4. **Visual Variety Standards:**
   - **Cold Open (Vector ONLY — single standard, NO dual options):** Always open with a sharp SVG/Canvas 2D **Vector Opening** (crisp high-contrast architectural/vector reveal like `vector-wallstreet-opening`) + punchy archival montage. Never waste time rendering 2 opening variants.
   - **Stickman Sketches (KEEP warm archival paper texture):** User loves warm archival paper stickmen — vary hats (`cap`, `fedora`, `tophat`), poses, multi-character scenes, and hand-drawn props on every appearance.
   - **Varied Charts & Stats:** Never repeat the same chart template back-to-back. Rotate `data-climb-chart`, `growth-curve`, `scale-balance`, `gauge-compare`, `compare-bars`, `sucker-rally-chart`, `domino-chain`, `bubble-timeline`, `order-slip-chaos`, `belief-dissolve`, and 3 `stat-counter` themes (`crimson-alert`, `ticker`, `newspaper`).
   - **Media Mix:** Blend curated Public Domain **35mm archival video** (Prelinger/Archive.org, visually QA'd via contact sheets) + sharp **archival photos** (Wikipedia `pageimages` / Library of Congress / NARA; use `portrait: true` blurred-backdrop framing on vertical portraits so foreheads are NEVER cropped!).
5. **Master Audio & Transitions:**
   - Normalize **VO only** (`-15 LUFS`, final master `~-14 LUFS`, `True Peak < -0.2 dBFS`) — NEVER apply `loudnorm` after mixing BGM.
   - All inter-chapter BGM transitions MUST be built in **ONE continuous Master Audio Pass** in `tools/stitch-reel.mjs`: **5 continuous Scott Buckley BGM Acts joined with TRUE 3.0s overlap `acrossfade=d=3.0:c1=qsin:c2=qsin`**, 1 uninterrupted vinyl room-tone bed (`-41 dB`), and global VO-synced SFX cues aligned to exact word timestamps in `vo-align/*.json`.
   - **Mandatory Global Calibrated SFX, Anti-Monoton & Peak Pre-Roll Triple-Sync Rule (Updated 8 Des 2026):**
     - **Palet Utama (`sfx/doc-kit/`, 27 file foley multi-take terkalibrasi `-15..-19 dB mean / -1 dBFS max` via `earshot` + `tools/calibrate-sfx-kit.mjs`):** Gunakan **Object-Matched Foley** sesuai gambar (*kertas/dokumen* → `paper-turn_1..3` / `folder-close_1..2`; *laci berkas* → `cabinet-drawer_1..2`; *arsip foto/tanggal* → `camera-shutter_1..2` / `projector-click`; *stempel besar* → `stamp-heavy_1..2` / `real/stamp-thud`; *mesin tik/pena* → `typewriter-key_1..3` / `pen-write`; *grafik/angka/checklist* → `mech-tick_1..3` / `card-settle_1..2` / `lock-click`; *uang* → `real/cash-register`; *transisi & drama* → `whoosh-air_1..2`, `riser-tense`, `deep-impact_1..2` / `earshot/sub-boom-deep`).
     - **Zero-Consecutive-Repeat & Restraint Rule:** DILARANG memutar file SFX yang sama persis 2× berturut-turut (wajib rotasi `_1` → `_2` → `_3` atau ganti kategori foley), dan **hindari menyebar 30+ klik monoton** — pasang ~12–20 cue bermakna & berkarakter per bab.
     - **Calibrated Audible Gain & Wajib Rekomendasi BGM + SFX dB (Update 10 Des 2026 — Anti-Tebak Loudness Sendiri):** Jangan biarkan user menebak-nebak loudness di produk akhir! Untuk file terkalibrasi di `sfx/doc-kit/`: **Hero Hit / Reveal / Stempel Utama** = **`-6` s/d `-8 dB`**; **Foley Visual & Transisi** = **`-8` s/d `-11 dB`**; **Accent Ringan / Checklist / Grafik** = **`-10` s/d `-13 dB`**; **Vinyl Room Tone** = **`-41 dB`**. Untuk BGM, kalibrasi `bgmDb` berdasarkan *mean loudness* asli tiap track terhadap VO `-15 LUFS` (*Decoherence / Permafrost / Adrift* ≈ **`-13.5` s/d `-14 dB`**, *Floating Cities* yang lebih pelan ≈ **`-7.5` s/d `-8 dB`**), dengan `silenceDrops` lembut **`-6 dB` relatif** terhadap `bgmDb`. **WAJIB tampilkan tabel Rekomendasi BGM dB & SFX dB per bab** saat menyerahkan preview/screening agar user tinggal review & ACC tanpa harus mengatur loudness dari nol.
     - **Delay Index & Peak Pre-Roll Triple-Sync (`±0.03s`):** Selalu baca **`syncOffsetSec`** dari indeks global **`sfx/_sfx-peaks.json`** (`node tools/calibrate-sfx-kit.mjs` otomatis memotong *dead leading silence* `< 5ms` di semua one-shot kit dan menghitung `syncOffsetSec`: one-shot/foley = `min(peak, onset+0.03s)` agar tidak pernah kecepatan `0,5–1,1s`, khusus *whoosh/riser* = `peakSec`) sehingga **`sfx.time = targetVisualAndVoSec - syncOffsetSec`**, dan tambah `+0.08s` untuk overlay PNG yang punya fade-in `0.22s`.
   - **YouTube Content-ID Safe BGM Rule:** ONLY use verified claim-free tracks in `channels/reel-economy/_bgm/` (`01_tension_decoherence.mp3`, `02b_mystery_permafrost.mp3`, `03_somber_adrift.mp3`, plus any newly verified clean tracks). **NEVER use `Passage of Time`** (archived in `_claimed_sentric_avoid/` due to Sentric Music Publishing third-party false Content ID claims).
6. **Thermal/CPU Safety & Upload-Friendly Size (`180–250 MB`):**
   - `tools/assemble-reel.mjs` & `tools/stitch-reel.mjs` automatically cap FFmpeg `-threads` to half CPU cores (`2..4`) and use compact YouTube-ready defaults (`-profile:v high -preset veryfast -crf 23 -maxrate 2400k -bufsize 4800k -g 120`, subtle grain `noise=alls=2:allf=t`) so 15–16 min 1080p lands naturally around **`180–250 MB`** without overheating/crashing the PC.
7. **Director's Screening Room Philosophy:**
   - Antigravity runs heavy production in the background.
   - The Web App (`Pro Video Studio` → **Reel Economy**) is a clean **16:9 Screening Room & Revision Notes hub** (zero Shorts/auto-caption clutter).
   - User watches chapters or master, sets approval statuses (`approved` / `needs_revision`), and writes general or timestamped notes saved to `channels/reel-economy/<slug>/review-notes.json` (+ `review-notes.md`).
   - When the user says *"kerjakan revisi dari web app"*, read `review-notes.json`, fix ONLY affected chapters, rebuild them, and mark resolved notes `done: true`.
8. **100% Clean Organic Signal, TV-First Readability & Paced Testing (Updated 30 Nov 2026):**
   - **NEVER self-view, self-like, or self-comment** with secondary accounts, and **NEVER share links to relatives/Indonesian WA circle groups** (destroys AVD and poisons YouTube's Tier-1 US/UK audience matching).
   - **YouTube Only** until validated (postpone creating a Facebook Page).
   - **TV-First Readability:** Keep charts, numbers, editorial emphasis, and historical quotes large and high-contrast for living-room TV viewing.
   - **Keputusan Audit 7 Des 2026 (Ep. 01 Hari ke-8: 223 views, 33,1 jam watch time, AVD 8:54–10:14 / 56–64%, CTR 2,89%):**
     - **Ep. 01 (`1929 Crash`) — BIARKAN ORGANIK MURNI:** Tidak perlu edit maupun A/B Test tambahan (3 variasi sudah diuji; jangan menyedot energi lagi di Ep. 01 saat grafik sudah naik organik ~50 views/hari).
     - **Mode Ramping Ep. 02+ (`8–10 Menit`, Hemat Tenaga 40–50%):** Pangkas target durasi dari 15–20 menit menjadi **`8–10 menit`** (~7.500–9.500 karakter, 5–6 bab, tetap mid-roll YouTube, tetap 0% visual reuse) agar effort produksi jauh lebih ringan sambil menguji potensi CTR >4–5% pada topik personal (*Everyday Economy History*).
     - **Target Publish Ep. 02:** **Minggu, 13 Des 2026 (21:00 WIB)** · Prioritas kerja #3 (setelah harian Solo & Daily aman).
   - **Keputusan Audit 14 Des 2026 — Hold 72 Jam Ep. 02 & Tunda Produksi Ep. 03 (Extended Gate `25 Des / 7–10 Jan 2027`):**
     - **Ep. 01 (`1929 Crash`) — BIARKAN ORGANIK MURNI:** CTR naik organik `2,56% → 2,78% → 3,13%` (`863` imp di `1–15 Des`), AVD pekan ini **`11:03` (`69,45%`)**, Smart TV `80%` (`12:25`), US `100%` Tier-1, watch time `55,48 jam`.
     - **Ep. 02 (`FICO Credit Score`, `rfu2WiykfIE`) — HOLD MURNI ORGANIK S/D KAMIS PAGI 17 DES (~84 JAM):** Di 12–18 jam pertama baru `3` impressions / `2` views (100% sehat secara teknis, cold-start klaster topik berbeda). **DILARANG** edit atau tonton sendiri sampai **Kamis pagi, 17 Des 2026** (menyesuaikan jadwal kerja PC lokal). Jika pada Kamis pagi impressions masih **`< 50`** atau CTR **`< 3%`**, lakukan **1× Hard Swap serentak**: ganti ke `thumbnail_16x9_swap.jpg` (*"THEY WATCHED YOU"*) + tajamkan judul ke konflik/ancaman (*"How Two Strangers Invented the Credit Score Trap"* / sejenis).
     - **Tunda Produksi Ep. 03 Sampai Hasil Ep. 02 Jelas (Menuju Gate 25 Des):** Jangan buang energi memproduksi Ep. 03 sebelum melihat hasil distribusi Ep. 02 di hari ke-7 (20 Des). Jika nanti lanjut ke Ep. 03, **WAJIB kembali ke klaster "Wall Street / Krisis / Runtuhnya Bank & Ekonomi"** yang terbukti langsung menyambung dengan audiens Smart TV Ep. 01 (`AVD 12:25 / 78%`). Final Gate tetap di **`7–10 Jan 2027`**: jika dari 3 video belum ada yang tembus **CTR ≥ 4%** atau **views ≥ 1.000** → **Parkir / Freeze Reel Economy tanpa penyesalan**.
9. **4 Structural & VO Upgrades Mandatory for Ep 02+ (Updated 4 Des 2026 — Ep 01 5-Day Ask Studio Audit: AVD `7:10` / 45.1%, Suggested AVD `9:56` / 62.4%, Browse CTR `4.61%` vs Suggested CTR `1.47%`):**
   - **Instant Stakes Hook (`00:00–00:20` anti-drop — CRITICAL UPGRADE):** Ep 01 dropped sharply `100% → 59%` by `00:48` (dips at `00:10`, `00:29`, `00:38`) because the opening told the chronological `$1` anecdote first and delayed the core premise/stakes until `00:48`. **Rule:** Deliver the central paradox + personal stakes within the **first 15–20 seconds**, THEN launch into the story, followed by a tight **45–60s Post-Hook Bridge** explaining the core mechanism before zooming out into wider historical context.
   - **Hard Act-Reset at the ~5:30–6:00 Turning Point (`6:00` anti-drop):** Ep 01 stepped down `60% → 44%` (`5:54–7:01`) at the shift from buildup into crisis. **Rule:** Insert an unmistakable **pattern interrupt** when shifting from setup to crisis/inflection—brief audio/BGM drop + impact hit + dramatic full-screen Date/Title card + faster pacing / fresh animation style.
   - **Suggested-First Title & Single-Thumbnail Clarity (`168×94px` mobile sidebar) — MAX CTR PRIORITY:** Because Suggested delivers ~71–80% of early impressions (`408/572` on Ep 01), cold viewers scan Thumbnail (`0.3s`) → Title (`0.5s`) next to rival documentaries. **Rule:** (1) Title MUST explicitly name the high-recognition topic (e.g. `Credit Score`, not vague clickbait) paired with a concrete curiosity contrast (`$800`); (2) Thumbnail MUST use **1 clear human/object focal point + extreme contrast + max 2–3 words or 1 bold numeric contrast** (`300 → 850` / `DENIED`), never repeating title words. **New-Channel Rule (<1,000 subs / <2,000 impressions):** **NEVER run 3-way A/B Test & Compare** on low impressions. Lock **1 strongest Squint-Test-passing thumbnail** at launch; if 72h CTR stays `<4%`, perform a clean **1-to-1 hard swap** instead.
   - **Blue-Ocean Topic & Permanent Free VO Standard (Updated 4 Des 2026):** Before writing a single word of script, run a **YouTube Competition Check** to avoid Red-Ocean textbook topics (like 1933 Bank Holiday). Prioritize **Everyday Economy History** (hidden origins of money systems in viewers' wallets today). **VO Default Locked Permanently:** Use **Standalone Edge TTS `ryan-uk`** (`en-GB-RyanNeural`, `rate=+10%`, Broadcast Studio EQ `-15 LUFS`, Rp 0/episode via `tools/gen-reel-vo.mjs --engine edge --voice ryan-uk`) for Ep 02+ onward to eliminate ElevenLabs credit bottlenecks. Target Ep 02 (`FICO Credit Score`) publish: **Sunday 13 Dec 2026, 21:00 WIB**.

---

## End-to-End 7-Stage Pipeline

### Stage 1: Brainstorm, Blue-Ocean Competition Check, Packaging-First & Fact-Check (Shared Workspace)
- **Blue-Ocean Competition Gate (MANDATORY before scripting):** Search YouTube first for every candidate topic; reject Red-Ocean topics that already have 5+ documentary videos with near-identical titles unless we have a genuinely distinct, high-curiosity angle.
- **Packaging-First:** Validate **Title + 1 Thumbnail concept** (passing `168×94px` Squint Test with strong human/numeric contrast) BEFORE finalizing the full script.
- Structure (Mode Ramping Ep. 02+ — 7 Des 2026): **Cold Open (`00:00–00:20` Instant Stakes Hook + cerita pembuka, ~45–60s)** + **30–45s Post-Hook Bridge** + **5–6 Chapters padat** (~7.500–9.500 chars, **8–10 menit** — hemat tenaga 40–50% dibanding 16 menit, tetap mid-roll) + **Hard Act-Reset di ~3:30–4:30** + **3–4 Musical Acts**.
- **Fact-Check EVERY statistic, date, name, and direct quote BEFORE generating VO**, logging real authoritative source URLs (`Federal Reserve History`, `Library of Congress`, `SEC Historical Society`, academic papers, books) for the final Publish Pack.
- Save cleaned per-chapter scripts into `channels/reel-economy/<slug>/vo-scripts/00_cold_open.txt` .. `10_*.txt`.

### Stage 2: VO Generation (Standalone Edge TTS Rp 0 OR ElevenLabs API) + Silence Trim + Per-Chapter Align
- **Engine 1 — Standalone Edge TTS (`--engine edge`, Rp 0, mandiri via `engine/edge-tts.mjs` + `msedge-tts`, 0% ketergantungan MPT):**
  - Default profil pemenang sampling: **`ryan-uk` (`en-GB-RyanNeural`, `rate=+10%`, auto-chunk ~850 char, retry 3×, Broadcast Studio EQ `-15 LUFS`)**.
  - Dry-run & eksekusi:
    ```powershell
    node tools/gen-reel-vo.mjs --ep channels/reel-economy/<slug> --engine edge --voice ryan-uk
    node tools/gen-reel-vo.mjs --ep channels/reel-economy/<slug> --engine edge --voice ryan-uk --run
    ```
- **Engine 2 — ElevenLabs API (`--engine elevenlabs`, default lama):**
  - Local API config (gitignored): `elevenlabs-key.local.json`. **ALWAYS dry-run first (0 credits spent)**, lalu `--run` setelah ACC user.
  - Both engines automatically strip markdown/stage cues, skip existing MP3s, trim leading/trailing silence, and run `engine/align.py` per chapter into `vo-align/<chapter>.json`.
- If user uploaded MP3s manually into `vo/`, run:
  ```powershell
  node tools/gen-reel-vo.mjs --ep channels/reel-economy/<slug> --trim-only
  ```

### Stage 3: Curate Assets (0% Reuse) & Visual Contact-Sheet QA
- Curate unique archival photos + cut unique 35mm clips (`footage/`).
- **Mandatory Contact-Sheet QA:** Generate grid contact sheets of ALL new photos and 35mm clips and visually inspect every frame with `read_file` BEFORE assembling. Replace any unrelated, blurry, watermarked, or off-topic shots immediately.
- Author `timeline-cold-open-opt2.json` and `timeline-ch01..ch10.json` with exact SFX timestamps locked to `vo-align/*.json`.
- Verify 0% reuse:
  ```powershell
  node tools/stitch-reel.mjs --ep channels/reel-economy/<slug> --opening opt2 --audit-only
  ```

### Stage 4: Render Overlays, 2D Animations & Chapter Previews (FAST-PATH — Target 6–8 Menit/Bab)
> **Aturan Kecepatan Produksi (Locked 8 Des 2026 — Zero Waste, Zero Double-Render):**
> 1. **Wikimedia Cached Thumb Fetch (`< 15 detik`, Anti-429):** SELALU query Wikimedia API dengan `&iiurlwidth=1280` dan download dari URL cache `thumb.wikimedia.org` (`curl.exe -4 -sSL --connect-timeout 8 --max-time 15`, jeda `1.2s`). **JANGAN** download file original raksasa `upload.wikimedia.org` yang memicu rate-limit HTTP 429 dan menggantung puluhan detik.
> 2. **1× Pre-Flight Audit Sebelum Render:** Begitu `timeline-<ch>.json` selesai ditulis, jalankan 1× skrip audit Node untuk cek sekaligus: `0` zone-overlap overlay, `0` duplikat SFX berurutan, `0` missing file, dan `0%` visual reuse kumulatif.
> 3. **1× Assemble Anti-Lupa Overlay:** `tools/assemble-reel.mjs` sekarang **otomatis mendeteksi & menjalankan `tools/render-reel-overlays.mjs`** jika ada PNG overlay yang belum dirender (anti double-render!). Jika hanya merevisi audio/BGM/SFX/timing, wajib pakai flag **`--audio-only`** (`~10 detik`, zero video re-encode).
> 4. **QA Grid Final 2 Detik (`tools/qa-grid.mjs`):** Setelah `assemble-reel.mjs` selesai, jalankan `node tools/qa-grid.mjs --in <output/segments/chXX.mp4>` (2 detik, kebal bug mixed `yuvj420p`/`yuv420p` FFmpeg) lalu inspeksi hasilnya via `read_file` sebelum diserahkan ke user.

- Render 2D Canvas animations with cache + inspect generated `anim/*.sheet.jpg` contact sheets for zero clipping/overlap:
  ```powershell
  node tools/render-reel-anim.mjs --spec channels/reel-economy/<slug>/timeline-<ch>.json --out channels/reel-economy/<slug>/anim --skip-existing
  ```
- Assemble chapter previews (auto-renders any missing PNG overlays in 1 pass!) + 2-second visual QA grid:
  ```powershell
  node tools/assemble-reel.mjs --timeline channels/reel-economy/<slug>/timeline-<ch>.json --out channels/reel-economy/<slug>/output/segments/<ch>.mp4
  node tools/qa-grid.mjs --in channels/reel-economy/<slug>/output/segments/<ch>.mp4
  ```
- Optional fast audio/SFX-only revision (`~10s`):
  ```powershell
  node tools/assemble-reel.mjs --timeline channels/reel-economy/<slug>/timeline-<ch>.json --out channels/reel-economy/<slug>/output/segments/<ch>.mp4 --audio-only
  ```

### Stage 5: Director Screening & Revision Loop (Web App)
- User reviews chapters in **Pro Video Studio → Reel Economy Screening Room** (or VLC), marks chapters `Approved ✓`, and logs general or timestamped notes to `review-notes.json`.
- Antigravity reads `review-notes.json` / `review-notes.md`, executes only requested chapter fixes, re-renders affected chapters, and marks completed notes `done: true`.

### Stage 6: Master Final Render (Crossfade Audio + Auto Chapters & `.srt` + Audio QA)
- Trigger via Web App **"Render Final (Master 1080p)"** button or CLI:
  ```powershell
  node tools/stitch-reel.mjs --ep channels/reel-economy/<slug> --opening opt2 --mode copy
  ```
  *(Use `--mode youtube` if older high-bitrate segments need 1-pass `~180–250 MB` compression.)*
- Automatically produces:
  - Final 1080p MP4 (`~180–250 MB`, 5 BGM Acts crossfaded 3.0s, uninterrupted vinyl bed, `-14 LUFS`, 0 silence gaps)
  - `output/chapters.txt` (exact YouTube timestamps)
  - `output/subtitles-en.srt` (clean English Soft-CC for YouTube CC tab)
- Always run fast audio-only (`-vn`) `ebur128` + `silencedetect` check on full master & Act boundaries.

### Stage 7: Viral 16:9 Thumbnail, Depth-Theory Publish Pack & Tier-1 Scheduling
- **Thumbnail 16:9 Formula (MagnatesMedia × Johnny Harris × ColdFusion):**
  - 3-Layer Depth (dark moody archival background + sharp rim-lit hero focal element + foreground depth interrupter).
  - Curiosity Gap synergy with Title (**NEVER repeat title text on thumbnail**); max 2–4 punchy words passing the mobile **Squint Test** (`168×94px` legible in `<0.5s`).
  - Dark cinematic base + single 10% high-contrast pop color (Crimson Red or Gold).
- **Publish Pack (`publish-pack.md`) — 4-Part Depth-Theory Format:**
  1. 3 High-CTR Title options + Pinned Comment (curiosity/discussion trigger).
  2. Immersive 2-sentence `"Picture this: ..."` description hook (zero begging).
  3. Exact `chapters.txt` timestamps (`0:00 ...`).
  4. **Sources:** Verified historical/academic links + **Footage, Photos & Music Credits** (including mandatory **CC-BY 4.0 Scott Buckley** attribution!).
- **Best Tier-1 Publish Schedule (US + UK Peak Overlap in WIB):**
  - **#1 Prime Slot:** **Sunday 21:00–22:00 WIB** (`9:00–10:00 AM EST` / `2:00–3:00 PM UTC`).
  - **#2 Secondary Slot:** **Monday or Tuesday 23:30–01:00 WIB** (`12:30–2:00 PM EST` / `5:30–7:00 PM UTC`).
  - Avoid Friday/Saturday nights (US/UK offline/out-of-home).
