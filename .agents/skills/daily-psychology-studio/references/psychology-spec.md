# Daily Psychology Technical Spec — PRO-Shorts-Studio (`v0.8.9`)

> Satu sumber kebenaran untuk angka, path, kalibrasi 20–23 dtk (maks 24s), Stock Picker + 8 Micro-Shots, kalibrasi SFX/BGM pasca-`loudnorm`, gaya ASS, Visual DNA Thumbnail 9:16, template `publish-pack.md` YT Shorts Only + Notion HP, dan perintah CLI. Alur kerja ada di `SKILL.md`.
> Penanda: ✅ = aktif dipakai sekarang, 🛠 = rencana peningkatan.

---

## 1. Path Toolchain & Struktur Folder ✅

### Toolchain Lokal (terpusat di `config.json`)
* **Studio Root:** `D:\PROYEK\PRO-Shorts-Studio\`
* **Config Terpusat:** `D:\PROYEK\PRO-Shorts-Studio\config.json` (dibaca otomatis oleh `engine/config.mjs`, `engine/align.py`, `engine/finish.mjs`, `engine/thumbnail.mjs`, dan `render.mjs`)
* **Alignment Engine:** `D:\PROYEK\PRO-Shorts-Studio\engine\align.py`
* **Finishing Engine:** `D:\PROYEK\PRO-Shorts-Studio\engine\finish.mjs`
* **Thumbnail Generator (9:16 PNG via Chrome CDP):** `D:\PROYEK\PRO-Shorts-Studio\engine\thumbnail.mjs` + `engine\templates\daily-psychology-thumb.html`
* **Model Whisper Lokal:** `D:\PROYEK\PRO-Shorts-Studio\models\faster-whisper-base\` (offline, int8 CPU)
* **Python `.venv` (punya `faster-whisper`):** `D:\PROYEK\MoneyPrinterTurbo-Test\MoneyPrinterTurbo\.venv\Scripts\python.exe`
* **FFmpeg:** `D:\PROYEK\MoneyPrinterTurbo-Test\MoneyPrinterTurbo\.venv\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe`
* **Fonts Directory:** `D:\PROYEK\MoneyPrinterTurbo-Test\MoneyPrinterTurbo\resource\fonts\` (`BeVietnamPro-Bold.ttf`)
* **Folder Task MPT (sumber input):** `D:\PROYEK\MoneyPrinterTurbo-Test\MoneyPrinterTurbo\storage\tasks\Video <NN> - <Judul>\`
  * File khas MPT: `combined-1.mp4`, `script.json`, file VO ElevenLabs (`.mp3`), opsional BGM (`.mp3`), dan opsional klip Google Flow (`.mp4`).

> 🛠 **Catatan portabilitas:** FFmpeg, font, dan Python `.venv` saat ini menumpang di folder proyek `MoneyPrinterTurbo`. Rencana migrasi ke `PRO-Shorts-Studio\tools\` + `config.json`.

### Setting Default Per Episode (`v0.8.8`)
| Setting | Pilihan / Default |
| :--- | :--- |
| `visual_source` | **`stock-picker` (5 sumber: Pexels+Pixabay+Coverr+Wikimedia+Archive + Kurasi AI `stock-curated.json` + 0–1 Google Flow hemat kredit)** \| `flow-first` \| `mpt-fallback` |
| `finishing_mode` | **`auto-engine` (`PSS-start.bat` Rakit Shot + `align.py` + `finish.mjs`)** \| `capcut-fast` (CapCut: cut/zoom 1,5–2,0 dtk + Auto-Caption + SFX) |
| `duration_target` | **20–23 detik (maks keras 24 detik)**, target script **38–46 kata**, 1 paragraf padat tanpa baris kosong |
| `vo_speed` | **`1.08x – 1.12x`** (0 detik jeda hening di awal & ujung rapat untuk seamless loop) |
| `hook_dur` | **2.0–2.5 detik** di awal video (maks **3–5 kata** huruf besar kontras) |
| `hook_y` | **250** (zona atas aman, center-aligned) |
| `cap_mode` | **`single`** (1 kata aktif kuning menyala, `--keep-punct`) \| `group` (2–3 kata cepat) |
| `cap_pos` | **`lower-mid`** (`y=1330`) \| opsional: `top` (`340`), `upper-mid` (`640`) |
| `bgm` | **file MP3/WAV bebas klaim** (`bgmVol: 0.10–0.12`, `bgmDuck: true`, tanpa fade-out panjang agar loop mulus) \| `none` |
| `sfx_palette` | **`sfx/psy-kit/`** + **`sfx/horror/`** (`sfxCues[].vol`: `0.28–0.38` accent, `0.38–0.50` hero maks `0.52`, `0.18–0.26` drone/bed; sync via `sfx/_sfx-peaks.json`) |
| `thumbnail_9x16` | **wajib** (PNG 9:16 via `engine/thumbnail.mjs` atau `image-generator`) |
| `platforms` | **YouTube Shorts Only** *(Daily FB STOP TOTAL per 30 Nov 2026)* |

### Struktur Folder Episode
Simpan semua hasil kerja dan output tiap episode di:
```text
D:\PROYEK\PRO-Shorts-Studio\channels\daily-psychology\video-<NN>-<slug>\
├── words.json                              # Hasil forced alignment (engine/align.py)
├── publish-pack.md                         # Judul/Deskripsi YT Shorts + FB Reels + Pinned Comment + Prompt Thumbnail
├── thumbnail_9x16.png                      # Thumbnail vertikal 9:16
├── previews\
│   ├── qa_1_3s.png                         # Cek Hook + Caption awal
│   ├── qa_15_0s.png                        # Cek istilah psikologi utama
│   └── qa_replace.png                      # Opsional: cek splice klip Google Flow
└── output\
    ├── Video<NN>_Final_WithBGM_9x16.mp4    # Video final siap upload
    └── _ass\
        └── Video<NN>_Final_WithBGM_9x16.ass # Subtitle & Hook ASS (dipisah agar player tidak auto-load ganda)
```

---

## 2. Standar Durasi, Tempo VO & Visual (`v0.8.8`) ✅

### Kalibrasi Durasi & VO (Format Padat 20–23 Detik, Maks 24s)
* **Target durasi video final:** **20–23 detik** (maks keras **24 detik**, target *The Replay Trap* `Stayed-to-Watch >70%`, `APV >120%`). *(Catatan historis `v0.7`: sebelumnya 18–24 detik / 40–50 kata.)*
* **Voice default ElevenLabs:** `Mahaputra - Neutral, Calm and Gravelly` — **naikkan speed ke `1.08x – 1.12x`** agar tempo sigap dan tidak mengantuk.
* **Aturan Paragraf:** Tulis **1 paragraf padat tanpa baris kosong** (baris kosong menambah jeda ~0,5–0,7 detik per jeda yang memicu *swipe*).
* **Kalibrasi nyata:** Pada speed `1.08x–1.10x` tanpa baris kosong (~2,35–2,5 kata/detik), target **38–46 kata** jatuh presisi di **20–23 detik** (maks 24s).
* **Aturan Loop & Detik Awal:**
  * **Detik `0.00`:** suara VO harus langsung masuk (potong seluruh jeda hening awal >0,05 detik).
  * **Akhir video:** potong rapat tepat di akhir suku kata terakhir (`--pad-end 0.05` atau 0 dtk di CapCut) dan **tanpa fade-out BGM panjang** agar transisi *seamless loop* kembali ke detik `0.00` tidak terasa putus.

### Standar Visual Utama: `stock-picker` (8 Micro-Shots + 0–1 Google Flow)
* **Aturan Pacing Inti (`v0.8`):** **Stok = 1 Shot (`1.5–2.5 detik`)** · **Google Flow = 1 Pasang / 2 Shot (`5.0–6.0 detik`)**. Narasi 4 Beat dipecah menjadi **8 Micro-Shots berpasangan** `[S1·S2]` `[S3·S4]` `[S5·S6]` `[S7·S8]`.
* **Shot 1 (`0.00s`):** gunakan visual *pattern-interrupt* paling dramatis/kontras sejak detik `0.00` (HTML visual/ilusi render `render.mjs` atau Google Flow tajam — hindari stok generik gelap di 0–3s).
* **Alur `stock-picker` di `PSS-start.bat` (`http://127.0.0.1:4321`):**
  1. Tulis `stock-queries.json` di folder episode, lalu jalankan `node engine/gather-stock.mjs --episode <epDir>` (mengumpulkan kandidat dari **5 sumber**: Pexels, Pixabay, Coverr, Wikimedia, Archive + contact sheet per beat).
  2. Agent meninjau contact sheet tiap beat, menyaring Top 3–5 klip terbaik ke `stock-curated.json` (tampil di tab **Kurasi AI** dengan kutipan frasa skrip tiap shot, download paralel non-blocking + **`Ambil #1 AI (Sisa)`** 4 paralel + *smart skip*).
  3. Bila 1 beat tidak memiliki stok pas, tandai `"recommendation": "flow-recommended"` dan siapkan prompt Google Flow 6 dtk (tombol `Copy Prompt Flow (6 dtk)` tersedia di semua pasang shot `S1+S2`, `S3+S4`, `S5+S6`, `S7+S8`).
  4. Rakit di tab **`Rakit Shot`** (0% CapCut): klik **`Auto-Sync Urutan Skrip`** (sinkron ke `words.json`) → 1 klik **`Gabung`** pada baris awal pasang Flow 6 dtk bila ada → pilih Mode Transisi Video (default **`Random`** ala MPT, `0.25s`, via FFmpeg `xfade`) → klik **`Rakit Video Utama`**.
* **Alternatif `capcut-fast` / `flow-first` (legacy `v0.7`):** susun klip mengikuti beat VO dengan cut atau **punch-in zoom `112%–118%`** tiap `1,5–2,0 detik` (sebelumnya `2–3 dtk`), hook 3–5 kata di `y=250`, Auto-Caption cepat, export `1080×1920`, `30 fps`. *(Jika `flow-first` legacy: 3–4 klip Google Flow 6 detik dipotong 4,5–6 detik).*

### Preset Cadangan MoneyPrinterTurbo (Opsional — Hanya Jika Diminta)
Bila suatu saat user memilih mode `mpt-fallback`:

| Parameter `script.json` | Nilai Wajib | Alasan |
| :--- | :--- | :--- |
| `video_aspect` | `"9:16"` | Vertikal `1080×1920` |
| `video_fit_mode` | `"cover"` | Full-bleed tanpa black bar |
| `video_clip_duration` | `2` | Ritme visual cepat (ganti adegan tiap ~2 dtk) |
| `video_concat_mode` | `"sequential"` | Mengikuti urutan `search_terms` script |
| `voice_name` | `"no-voice"` | VO direkam terpisah di ElevenLabs |
| `subtitle_enabled` | `false` | Auto-Caption dibuat terpisah |
| `bgm_volume` | `0.0` | BGM di-mix di CapCut / `finish.mjs` |
| `match_materials_to_script` | `true` | Relevansi visual terhadap narasi |
| `video_terms` (UI MPT) | `frasa 1, frasa 2, ...` | **WAJIB 1 baris dipisahkan koma (`, `)** |

---

## 3. Zona Canvas, Hook & Auto-Caption (`engine/finish.mjs`) ✅

Canvas standar: **`1080 × 1920`** (9:16), **`30 fps`**, margin aman kiri-kanan **`70px`**.

### Teks Hook Besar (2–3 Detik Awal)
* **Font:** `Be Vietnam Pro Bold`, ukuran `66`, bold, center (`\an5`).
* **Warna:** Putih solid `#FFFFFF` (`&H00FFFFFF`), outline hitam `4.5`, drop shadow `2`, layer `HookGlow` (`blur14`, alpha `&H55`).
* **Wrapping:** otomatis maksimal `24` karakter per baris (`wrapHookLines`).
* **Posisi default:** `x=540, y=250` (`--hook-y 250`).
* **Durasi default:** `2.5–3.0` detik (`--hook-dur 3.0`), transisi halus `\fad(150,280)`.

### Auto-Caption Per Kata (Signature Daily Psychology)
* **Mode default:** `--cap-mode single` (1 kata aktif tampil bergantian, identik dengan gaya Video 39 & Video 40).
* **Font:** `Be Vietnam Pro Bold`, ukuran `78` (`single`) atau `62` (`group`).
* **Warna utama:** Kuning menyala `#FDE047` (ASS BGR `&H0047E0FD`).
* **Glow:** Kuning hangat `#FACC15` (ASS BGR `&H5815CCFA`), outline `11`, `\blur14`.
* **Outline & Shadow:** Outline hitam `4.5`, shadow `1.5`.
* **Animasi Pop:** skala `106%` dalam `65ms` → kembali `100%` di `140ms`.
* **Tanda Baca Mengikuti Nada VO (`v0.8.7`, mulai `V62+`):** Kata di Word Editor (`words.json`) wajib mempertahankan tanda baca ekspresif (`,`, `?`, `!`, `?!`, `:`, `.`, `...`) lewat flag `--keep-punct` pada `engine/align.py` (aktif otomatis di `tools/gen-short-vo.mjs` & `studio/server.mjs` khusus `daily-psychology`).
* **Smoothing jeda:** jeda mikro antar-kata `<0.22s` dijembatani halus agar caption tidak berkedip.

### Peta Posisi Caption (`--cap-pos`)

| Preset `--cap-pos` | Koordinat `y` | Kegunaan |
| :--- | :--- | :--- |
| `top` | `340` | Opsional bila subjek utama di bawah |
| `upper-mid` | `640` | Opsional |
| **`lower-mid`** *(default)* | **`1330`** | **Sweet spot Daily Psychology** (aman dari deskripsi/UI bawah YT Shorts & FB Reels) |
| `bottom` | `1580` | Dipakai untuk seri motion-graphics PRO-System, bukan default Daily Psychology |

---

## 4. Audio, BGM, Splice Google Flow & Encoding Output ✅

### Audio, BGM & Auto-SFX Pasca-`loudnorm` (`v0.8.5`)
* **Output audio:** `AAC-LC`, `44100 Hz`, stereo, `192k`, `loudnorm -14 LUFS`.
* **Padding akhir:** `--pad-end 0.05` untuk seamless loop (`0.4` hanya bila non-loop).
* **BGM terkalibrasi (`project.json`):** **`bgmVol: 0.10–0.12` (`10%–12%`, `bgmDuck: true`)**, tanpa fade-out panjang agar seamless loop mulus. *(Catatan legacy `v0.1`: CLI `finish.mjs` dulu memakai `--bgm-vol 0.14` dan `--fade-out 2.0`; pada CapCut tipis `0.12–0.14` tanpa fade-out panjang).*
* **Palet SFX Terkalibrasi (`sfx/psy-kit/` & `sfx/horror/`):**
  * `sfx/psy-kit/` berisi `sub-drop_1..2`, `eerie-swish_1..2`, `clock-tick_1..3`, `alert-knock_1..2`, `focus-snap_1..2`, `twist-sting`, `riser-dark`, `pulse-thump_1..2`, `glitch-cut` (semua dinormalisasi seragam `-15..-19 dB` via `tools/calibrate-sfx-kit.mjs`).
  * Generate foley tema khusus via `python -m earshot make --spec` (film/foley/instrumen akustik: `whoosh/deep`, `boom/deep`, `switch/industrial`, `riser/dark`, `slam/title`, `sting/soft` felt piano, `laugh/person`; hindari SFX UI aplikasi garing seperti `studio/achievement`, `double-click`, atau `boom-sub` sintetik root) lalu jalankan `node tools/calibrate-sfx-kit.mjs`.
  * **Zero-Consecutive-Repeat:** dilarang memakai file SFX yang sama persis 2× berurutan (rotasi `_1` → `_2` → `_3` atau ganti kategori foley sesuai visual).
* **Sinkronisasi Peak Pre-Roll (`sfx/_sfx-peaks.json`):**
  * `sfx.time = targetVisualAndVoSec - syncOffsetSec` (selaraskan ke gabungan pergantian scene `beats[].start` + aksi klip visual DAN kata kunci `words.json`; dead leading silence `<5ms` otomatis dipotong `calibrate-sfx-kit.mjs`: one-shot/foley = `min(peak, onset+0.03s)`, *whoosh/riser* = `peakSec`).
* **Level `sfxCues[].vol` Pasca-`loudnorm` (`5–8` titik per episode):**
  * Accent / tick / snap: **`0.28–0.38`**
  * Hero drop / riser / twist: **`0.38–0.50`** (maks keras **`0.52`** — hindari `0.65–0.85` agar tidak berlebihan setelah `-14 LUFS`)
  * Drone / bed: **`0.18–0.26`**

### Penggantian Klip Google Flow (`--replace`) & Standar Prompt Minimal 6 Detik
* **Standar Prompt Google Flow (Minimal 6 Detik — Anti-Melenceng):**
  * Google Flow menghasilkan klip berdurasi **minimal 6 detik** (umumnya 6–8 detik). Jika prompt tidak menyebut durasi dan alur waktu secara eksplisit, model rentan kehabisan arahan lalu melenceng, memotong adegan, atau mengubah subjek di detik ke-3–6.
  * **Struktur wajib tiap prompt:**
    1. Pembuka eksplisit: `6-second continuous single-take vertical 9:16 cinematic video.`
    2. Timeline 3 fase terkunci (`0-2s`, `2-4s`, `4-6s`) dengan 1 subjek utama dan 1 alur aksi yang tenang/lambat (hindari menumpuk terlalu banyak aksi).
    3. Pagar penutup wajib: `single continuous shot, no scene cuts, consistent subject and lighting throughout the full 6 seconds, no text, no watermark.`
* Format flag: `--replace <mulai>-<selesai>=<path_klip.mp4>` (detik float/integer, bisa dipakai berkali-kali; bisa memakai penuh 6 detik atau rentang terpotong 4–6 detik sesuai beat VO).
* Setiap klip pengganti otomatis di-loop jika terlalu pendek, di-scale `cover` ke `1080×1920`, `30 fps`, SAR `1:1`, dan di-overlay tepat pada rentang `between(t, start, end)`.
* Penyesuaian durasi video dasar MPT otomatis:
  * Bila `targetDur <= vidDur × 1.18`: video dasar di-stretch halus (`setpts`) agar pas tanpa cut kasar.
  * Bila `targetDur > vidDur × 1.18`: video dasar di-loop (`-stream_loop -1`) lalu dipotong di `targetDur`.

### Standar Encoding Video Final (Siap Upload YT Shorts & FB Reels)
* **Codec:** H.264 Main Profile Level 4.1 (`-c:v libx264 -profile:v main -level:v 4.1 -preset medium -crf 17`).
* **Format warna & frame:** `1080×1920`, `30 fps`, `yuv420p`, `bt709`, `tv` range, `-g 30 -keyint_min 30 -sc_threshold 0 -bf 2`.
* **Streaming:** `-movflags +faststart`.

---

## 5. Spesifikasi Thumbnail 9:16 (Visual DNA Daily Psychology) ✅

Mengacu pada gaya visual konsisten channel (referensi terbukti: Video 39 `Kenapa Kita Ikut Bernyanyi`):

* **Dimensi / Rasio:** Vertikal **9:16** (`1080 × 1920`).
* **Subjek Utama (Foto Realistis):** Orang dewasa muda Indonesia/Asia dengan ekspresi wajah yang sangat jelas menggambarkan emosi topik (mis. ragu menatap layar HP, tersenyum bernyanyi, bingung, dll.), pencahayaan sinematik natural, kedalaman ruang dangkal (bokeh).
* **Tipografi Headline (Kiri Atas — 3 Lapis Brush Stroke):**
  1. Baris 1: **Banner sapuan kuas kuning cerah (`#FDE047`)** + teks tebal hitam bergaya tulisan tangan rapi (frasa pembuka, mis. `"Kenapa Kita"`).
  2. Baris 2: **Teks tebal putih solid** dengan aksen percikan/garis kuning kecil di kiri-kanan (inti topik, mis. `"Menunda Balas"`).
  3. Baris 3: **Banner sapuan kuas merah-koral (`#F85C5C`)** + teks tebal putih (penutup/twist, mis. `"Pesan Seseorang?"`).
* **Elemen Visual Psikologi (Kiri Bawah):** Ilustrasi otak 3D bercahaya biru elektrik & jalur sinapsis emas/oranye (atau simbol psikologi pendukung yang konsisten).
* **Callout Istilah Psikologi (Kanan Bawah):** Pill/banner sapuan kuas biru muda (`#93C5FD`) bertuliskan `"Ini karena <Nama Fenomena>!"` dengan teks gelap + panah melengkung kuning menunjuk ke ilustrasi otak.
* **Larangan:** Jangan letakkan teks penting terlalu mepet tepi kanan/bawah (sisakan ruang aman dari UI platform). Cek ulang ejaan bahasa Indonesia pada PNG hasil generate.

### Template Prompt `image-generator` (Siap Pakai)
```text
Vertical 9:16 YouTube Shorts / Reels thumbnail, photorealistic cinematic portrait of a relatable young Indonesian/Southeast Asian person [DESKRIPSI AKSI & EKSPRESI SESUAI TOPIK], natural warm lighting, shallow depth of field.
Top-left stacked hand-lettered bold typography with painted brush-stroke banners:
- Line 1 on bright yellow brush banner, bold black text: "[BARIS 1, mis. Kenapa Kita]"
- Line 2 bold white text with small yellow hand-drawn spark accents: "[BARIS 2, mis. Menunda]"
- Line 3 on coral-red brush banner, bold white text: "[BARIS 3, mis. Balas Pesan?]"
Bottom-left glowing translucent 3D blue human brain with bright golden neural connections.
Bottom-right light sky-blue painted brush banner with bold dark navy text: "Ini karena [NAMA FENOMENA]!" and a bright yellow hand-drawn curved arrow pointing toward the glowing brain.
Clean composition, high contrast, ultra crisp text spelling exact Indonesian words, no watermark.
```

---

## 6. Template Paket Publikasi (`publish-pack.md`) & Auto-Push Notion HP ✅

> **Aturan Copywriting Deskripsi & Caption:**
> * Jangan mengulang isi script video secara mentah (penonton sudah mendengarnya di video).
> * Buat ringkas & memberi nilai tambah baru (1 konteks riset/peneliti singkat atau 1 trik praktis sehari-hari) lalu pancing interaksi komentar.
> * **YouTube Shorts Only:** bagian Facebook Reels dihapus karena `Daily FB` berhenti total per 30 Nov 2026 (`v0.8`).

Setiap episode memiliki file `channels/daily-psychology/video-<NN>-<slug>/publish-pack.md` dengan format standar berikut:

```markdown
# Paket Publikasi — Video <NN>: <Judul Topik>

## Ringkasan Output
- **Jadwal Publish:** 14:00 WIB (Rabu / Sabtu)
- **Video Final:** `output/Video<NN>_Final_WithBGM_9x16.mp4`
- **Thumbnail 9:16:** `thumbnail_9x16.png`
- **Durasi / Spesifikasi:** `<XX.XX>s` | `1080×1920` | `30 fps` | H.264 + AAC 192k
- **Teks Hook (0–2.5 dtk):** `<Teks Hook>`
- **BGM:** `<Nama Track>` (`bgmVol 0.10–0.12`, `bgmDuck: true`, tanpa fade-out panjang)
- **Visual Source:** `<Stock Picker + 0–1 Google Flow / HTML render>`

---

## YouTube Shorts

### Opsi Judul (< 65 karakter)
1. <Judul utama — curiosity gap tanpa istilah ilmiah asing>
2. <Judul alternatif — lebih relatable/emosional>
3. <Judul alternatif — fokus cara kerja otak>

### Deskripsi YouTube Shorts
<1 kalimat ringkas penyebutan fenomena + konteks riset/peneliti singkat — TIDAK mengulang script.>

<1 kalimat trik praktis / bonus insight yang tidak disebut di video.>

<1 pertanyaan ringan pemicu komentar 👇>

#psikologi #dailypsychology #faktapsikologi #<namafenomena> #carakerjaotak #shorts

## Tags YouTube
<daftar tag dipisahkan koma, total < 500 karakter, siap 1-klik copy ke kolom Tags YouTube Studio>

---

## Pinned Comment (YouTube Shorts)
<1 pertanyaan ringan yang mudah dijawab singkat oleh penonton, mis. "Paling sering kejadian pas masuk kamar atau buka kulkas? Jujur di bawah 👇">
```

### Auto-Push Kartu 1-Tap Copy ke Notion HP (`v0.8.1`)
* **Target Page:** `42a5466f-b5d4-81cb-afdd-faddb03c7a5f` (`https://app.notion.com/p/42a5466fb5d481cbafddfaddb03c7a5f` — **🧠 Publish Pack & Pinned Comment — Daily Psychology (YT Shorts)** di bawah `Antigravity Hub`).
* **Anchor:** panggil `notion-update-page` (`insert_content`, `after_content` pada `## Daftar Episode & Pinned Comment (Terbaru di Atas)`) untuk menambahkan **1 kartu `<toggle heading="h3">` 1-Tap Copy paling atas** segera setelah `publish-pack.md` dibuat atau direvisi final.
* **Urutan Blok di Dalam Kartu:** taruh blok ````txt```` **Pinned Comment YT Shorts** di posisi **paling atas** (siap 1-tap Copy di HP jam `14:01 WIB`), diikuti blok Copy Opsi Judul, Deskripsi YT Shorts, dan Tags YouTube.

*(Arsip Legacy `v0.1` — Format Facebook Reels sebelum dihentikan per 30 Nov 2026: Baris 1 pertanyaan/hook santai, Paragraf 2 nama fenomena + trik/fakta bonus, Paragraf 3 ajakan interaksi + hashtag `#psikologi #psikologiseharihari #faktapsikologi #<namafenomena> #reelsindonesia #dailypsychology`.)*

---

## 7. Perintah CLI Siap Pakai (PowerShell) ✅

Definisikan variabel path sekali di awal sesi agar perintah bersih:

```powershell
$PY     = "D:\PROYEK\MoneyPrinterTurbo-Test\MoneyPrinterTurbo\.venv\Scripts\python.exe"
$FFMPEG = "D:\PROYEK\MoneyPrinterTurbo-Test\MoneyPrinterTurbo\.venv\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe"
$EP_DIR = "D:\PROYEK\PRO-Shorts-Studio\channels\daily-psychology\video-<NN>-<slug>"
$MPT    = "D:\PROYEK\MoneyPrinterTurbo-Test\MoneyPrinterTurbo\storage\tasks\Video <NN> - <Judul>"
```

### Step 1 — Forced Alignment (`engine/align.py`)
```powershell
& $PY "D:\PROYEK\PRO-Shorts-Studio\engine\align.py" `
  --audio "$MPT\<file_vo>.mp3" `
  --script "$MPT\script.json" `
  --model base `
  --lang id `
  --keep-punct `
  --out "$EP_DIR\words.json"
```

### Step 2 — Finishing 0% CapCut (`engine/finish.mjs`)
Tanpa penggantian klip:
```powershell
node "D:\PROYEK\PRO-Shorts-Studio\engine\finish.mjs" `
  --video "$MPT\combined-1.mp4" `
  --audio "$MPT\<file_vo>.mp3" `
  --words "$EP_DIR\words.json" `
  --hook "<Teks Hook 2-3 Detik Awal>" `
  --hook-dur 3.0 `
  --hook-y 250 `
  --cap-mode single `
  --cap-pos lower-mid `
  --bgm "$MPT\<file_bgm>.mp3" `
  --bgm-vol 0.14 `
  --fade-out 2.0 `
  --pad-end 0.4 `
  --out "$EP_DIR\output\Video<NN>_Final_WithBGM_9x16.mp4"
```

Dengan splice klip Google Flow (tambahkan satu atau lebih `--replace`):
```powershell
node "D:\PROYEK\PRO-Shorts-Studio\engine\finish.mjs" `
  --video "$MPT\combined-1.mp4" `
  --audio "$MPT\<file_vo>.mp3" `
  --words "$EP_DIR\words.json" `
  --hook "<Teks Hook 2-3 Detik Awal>" `
  --hook-dur 3.0 `
  --hook-y 250 `
  --cap-mode single `
  --cap-pos lower-mid `
  --bgm "$MPT\<file_bgm>.mp3" `
  --bgm-vol 0.14 `
  --fade-out 2.0 `
  --pad-end 0.4 `
  --replace "12.0-16.5=$MPT\<klip_google_flow_1>.mp4" `
  --replace "24.0-28.0=$MPT\<klip_google_flow_2>.mp4" `
  --out "$EP_DIR\output\Video<NN>_Final_WithBGM_9x16.mp4"
```

### Step 3 — Ekstrak Frame QA Visual
```powershell
New-Item -ItemType Directory -Force -Path "$EP_DIR\previews" | Out-Null
& $FFMPEG -y -ss 1.3  -i "$EP_DIR\output\Video<NN>_Final_WithBGM_9x16.mp4" -frames:v 1 "$EP_DIR\previews\qa_1_3s.png"
& $FFMPEG -y -ss 15.0 -i "$EP_DIR\output\Video<NN>_Final_WithBGM_9x16.mp4" -frames:v 1 "$EP_DIR\previews\qa_15_0s.png"
& $FFMPEG -y -ss 26.0 -i "$EP_DIR\output\Video<NN>_Final_WithBGM_9x16.mp4" -frames:v 1 "$EP_DIR\previews\qa_26_0s.png"
```

### Step 4 — Verifikasi Stream MP4
```powershell
& $FFMPEG -i "$EP_DIR\output\Video<NN>_Final_WithBGM_9x16.mp4" 2>&1 | Select-String "Duration|Stream"
```

### Step 5 — Generate Thumbnail 9:16 Bahasa Indonesia (`engine/thumbnail.mjs`)
```powershell
node "D:\PROYEK\PRO-Shorts-Studio\engine\thumbnail.mjs" `
  --bg "$MPT\combined-1.mp4" `
  --frame-time 4.2 `
  --line1 "Kenapa Kita" `
  --line2 "Menunda Balas" `
  --line3 "Pesan Seseorang?" `
  --badge "Ini karena Avoidance Behavior!" `
  --out "$EP_DIR\thumbnail_9x16.png"
```
> `--bg` menerima gambar (`.png`/`.jpg`/`.webp`) atau video (`.mp4`, otomatis ekstrak frame di `--frame-time`). Opsi tambahan: `--bg-pos "50% 40%"`, `--zoom 1.05`, `--align center`, `--no-brain`, atau `--json <meta.json>`.

---

## 8. Catatan Perubahan
* **v0.1 (2026-11-20):** Spesifikasi teknis awal Daily Psychology Studio — path toolchain lokal, kalibrasi VO ElevenLabs (Video 40), preset MPT, parameter ASS `finish.mjs`, Visual DNA Thumbnail 9:16 (referensi Video 39), template `publish-pack.md` (YT Shorts + FB Reels), dan perintah CLI lengkap.
* **v0.1.1 (2026-11-20):** Ditambahkan standar prompt Google Flow minimal 6 detik (`6-second continuous single-take`, pembagian fase `0-2s` / `2-4s` / `4-6s`, pagar konsistensi anti-melenceng).
* **v0.1.2 (2026-11-20):** Memperbarui standar `publish-pack.md` (§6) agar deskripsi YT Shorts & caption FB Reels bersifat ringkas, tidak mengulang script, serta memberi nilai tambah baru (fakta riset singkat atau trik praktis).
* **v0.1.3 (2026-11-21):** Menambahkan aturan wajib format pemisah koma (`, `) satu baris untuk kolom `video_terms` di UI MPT (§2).
* **v0.8.9 (2026-12-15):** Sinkronisasi angka teknis terbaru ke spec (durasi 20–23 dtk maks 24s, 38–46 kata, Stock Picker + 8 Micro-Shots, kalibrasi `bgmVol 0.10–0.12` & `sfx/psy-kit/` pasca-`loudnorm`, serta template `publish-pack.md` YouTube Shorts Only + Notion HP). Legacy `v0.1` dipertahankan sebagai arsip/fallback.

