# 🎬 Panduan Clone, Shared Workspace & Edit Niche — PRO-Shorts-Studio

Panduan lengkap untuk rekan/kolaborator yang ingin memakai **PRO-Shorts-Studio** dengan **workflow produksi yang sama** (CapCut-free, lokal, deterministik, & terintegrasi dengan AI Agent Antigravity), tetapi untuk **niche & channel sendiri**—sambil tetap bisa menerima update fitur/engine terbaru lewat Git.

- **Repository GitHub:** `https://github.com/dhanadewo-boop/PRO-Shorts-Studio.git`
- **Web App Studio Lokal:** `http://127.0.0.1:4321` (jalankan via `PSS-start.bat`)

---

## 1. Konsep Shared Workspace (Kenapa Aman Dipakai Bareng?)

Repo ini sudah dipisah otomatis antara **Mesin Aplikasi (dibagi lewat Git)** dan **Aset Produksi + Rahasia (lokal per pengguna via `.gitignore`)**:

| Kategori | Folder / File | Ikut Git? | Keterangan |
| --- | --- | :---: | --- |
| **Mesin & UI Studio** | `studio/`, `engine/`, `render.mjs`, `tools/*.mjs`, `scenes/_lib/`, `fonts/` | ✅ Ya | Selalu bisa ditarik update terbarunya lewat `git pull` |
| **Otak Workflow AI** | `.agents/skills/*` | ✅ Ya | Template aturan niche, struktur naskah, QA, & publish pack |
| **Episode & Media** | `channels/`, `output/`, `audio/`, `sfx/`, `models/`, `*.mp4`, `*.mp3`, `*.wav` | ❌ Lokal | Otomatis diabaikan Git — video & audio masing-masing tidak akan tercampur |
| **API Key & Rahasia** | `.env`, `.env.local`, `elevenlabs-key.local.json`, `stock-keys.local.json` | ❌ Lokal | Aman, tidak pernah ter-push ke GitHub |

---

## 2. Cara Pull / Clone Repo (Pilih Strategi yang Cocok)

### Opsi A (Direkomendasikan): Fork + Branch Niche Sendiri
Paling rapi jika kamu ingin **bebas ubah niche, menyimpan perubahanmu sendiri di GitHub pribadi**, tetapi **tetap bisa menarik update engine terbaru** dari repo utama kapan saja.

1. Buka `https://github.com/dhanadewo-boop/PRO-Shorts-Studio` lalu klik **Fork** ke akun GitHub-mu sendiri.
2. Clone hasil fork ke laptopmu:
   ```powershell
   git clone https://github.com/<USERNAME-KAMU>/PRO-Shorts-Studio.git
   cd PRO-Shorts-Studio
   ```
3. Tambahkan repo utama sebagai `upstream` (sumber update engine):
   ```powershell
   git remote add upstream https://github.com/dhanadewo-boop/PRO-Shorts-Studio.git
   ```
4. Buat branch khusus untuk niche-mu (agar `master` tetap bersih untuk sync):
   ```powershell
   git checkout -b niche/nama-channel-kamu
   ```

### Opsi B (Cepat / Lokal Saja): Clone Langsung + Branch Lokal
Cocok jika kamu hanya mau langsung pakai di PC sendiri tanpa perlu fork di GitHub:

```powershell
git clone https://github.com/dhanadewo-boop/PRO-Shorts-Studio.git
cd PRO-Shorts-Studio
git checkout -b niche/nama-channel-kamu
```

### Opsi C: Shared Workspace (Kerja Tim pada Channel yang Sama)
Jika ingin mengerjakan **channel yang sama bareng-bareng**:
- **Kode, scene HTML, & skill:** gunakan Git (masing-masing kerja di branch `feat/<nama-episode>` lalu merge).
- **Aset berat (`channels/`, `sfx/`, BGM):** karena folder media di-ignore oleh Git, sinkronkan folder `channels/` atau `sfx/` memakai **Google Drive / Syncthing / OneDrive** jika perlu berbagi file mentah.

---

## 3. Setup Awal di Laptop Baru (Sekali Saja ±10 Menit)

### A. Prasyarat Software (Windows)
1. **Git** — `git --version`
2. **Node.js v20+** — `node -v`
3. **Google Chrome** — dipakai oleh engine untuk merender HTML scene, overlay Hook/Thumbnail, dan animasi 2D.
4. **FFmpeg (`ffmpeg.exe` & `ffprobe.exe`)** — download build Windows (misalnya dari `gyan.dev` atau `BtbN`), lalu letakkan di dalam folder `tools/`:
   - `tools/ffmpeg.exe`
   - `tools/ffprobe.exe`
5. **Python 3.10+ & `faster-whisper`** — dipakai oleh `engine/align.py` untuk sinkronisasi caption/subtitle per kata (`words.json` & `.srt`):
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install faster-whisper
   ```

### B. Sesuaikan Path Lokal di `config.json`
Buka file `config.json` di root proyek dan arahkan `python` (serta `chrome`/`ffmpeg` bila lokasinya berbeda) ke path laptopmu:

```json
{
  "paths": {
    "chrome": "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "ffmpeg": "tools/ffmpeg.exe",
    "fontsDir": "fonts",
    "sfxDir": "sfx",
    "python": ".venv/Scripts/python.exe",
    "whisperModelsDir": "models",
    "mptTasksDir": ""
  }
}
```
> **Tips:** Agar `config.json` lokalmu tidak bentrok saat `git pull`, kamu bisa tandai lokal dengan `git update-index --skip-worktree config.json` setelah menyesuaikannya.

### C. Buat File Kunci API Lokal (Opsional — Semua di `.gitignore`)
1. **Voice Over Otomatis via ElevenLabs API** (opsional — bisa juga upload file MP3 VO manual di Panel 1 Studio):
   Buat file `elevenlabs-key.local.json` di root folder:
   ```json
   {
     "apiKey": "ISI_API_KEY_ELEVENLABS_KAMU",
     "voices": {
       "mahaputra": { "id": "VOICE_ID_SHORTS_KAMU", "name": "Voice Shorts" },
       "alistair": { "id": "VOICE_ID_LONGFORM_KAMU", "name": "Voice Longform" }
     }
   }
   ```
2. **Stock Video Picker (Pexels / Pixabay gratis):**
   Buat file `.env` di root folder:
   ```env
   PEXELS_API_KEY=isi_api_key_pexels
   PIXABAY_API_KEY=isi_api_key_pixabay
   ```
3. **Efek Suara (SFX):**
   Masukkan file `.wav` / `.mp3` efek suara ke folder `sfx/` (bisa pakai pack CC0 sendiri atau buat langsung lewat skill `earshot` bawaan).

### D. Jalankan Studio Web App
Klik ganda **`PSS-start.bat`** (atau jalankan `npm install && npm run build:web && npm run studio`).
Script akan otomatis menginstal dependency, mem-build Web UI, menjalankan server lokal di **`http://127.0.0.1:4321`**, dan membuka browser.

---

## 4. Cara Edit Niche dengan Workflow yang Sama

### Langkah 1 — Pilih Blueprint Workflow yang Cocok dengan Niche-mu
Studio ini punya **3 blueprint mesin produksi** yang sudah terbukti jalan end-to-end. Pilih yang paling pas dengan gaya kontenmu:

| Blueprint Bawaan | Format & Durasi | Gaya Visual | Cocok Diubah Menjadi Niche... |
| --- | --- | --- | --- |
| **`daily-psychology`** | Shorts 9:16 • 18–24 dtk (4 Beat + Seamless Loop) | 3–4 klip video AI (Google Flow) / Stock Kurasi + Auto-Caption + Hook Viral + Thumbnail 9:16 | Fakta Sejarah, Sains Harian, Kesehatan, Finansial Mini, Stoicism, Parenting, Tips Karir, Trivia |
| **`solo-builder`** | Shorts 9:16 • 21–24 dtk (Mode B) | 3 dtk Face-Hook masalah nyata + 18–20 dtk Demo HTML interaktif (`scenes/*.html`) + Pinned Comment | Tutorial Excel/Notion/AI, Demo Produk/SaaS, Studi Kasus Bisnis, Tips Produktivitas, Coding |
| **`reel-economy`** | Long-Form 16:9 • 10–16 mnt (Dokumenter) | 70% footage/foto arsip + 30% animasi 2D editorial + Selective Emphasis (tanpa auto-caption) + Screening Room | Dokumenter Sejarah, Biografi Bisnis, Geopolitik, Investigasi Teknologi, True Crime Edukatif |

---

### Langkah 2 — Edit Otak Niche di `.agents/skills/` (Bagian Paling Penting!)
Seluruh kecerdasan workflow AI (riset ide anti-duplikat, aturan jumlah kata, gaya hook, struktur visual, dan template Publish Pack) tersimpan di folder **`.agents/skills/`**:

- Blueprint Shorts AI/Stock → `.agents/skills/daily-psychology-studio/SKILL.md` & `references/`
- Blueprint Shorts Demo HTML → `.agents/skills/shorts-visual-studio/SKILL.md` & `references/`
- Blueprint Long-Form 16:9 → `.agents/skills/reel-economy-studio/SKILL.md` & `references/`

**Cara tercepat mengganti niche (lewat Antigravity):**
Buka folder `PRO-Shorts-Studio` di Antigravity, lalu kirim prompt seperti ini:

> *"Saya mau pakai blueprint `daily-psychology-studio` untuk niche baru saya: **[isi niche, mis. Sejarah Singkat Dunia / Finansial Gen-Z]**, nama channel **[@NamaChannel]**, target audiens **[Indonesia / Global EN]**, gaya bahasa **[santai tapi tajam]**. Tolong sesuaikan `SKILL.md` dan reset daftar episode di `references/episode-catalog.md` sambil mempertahankan seluruh aturan teknis (durasi 18–24 dtk, 4 beat, seamless loop, align.py, finish.mjs, dan Publish Pack)."*

Yang perlu diganti di dalam skill & `references/`:
1. **Nama channel, persona, & audiens target** di `SKILL.md`.
2. **Aturan konten & pilar topik** (contoh hook, larangan topik, gaya narasi, CTA).
3. **Katalog episode (`episode-catalog.md` / `episode-log.md`)** — kosongkan riwayat episode lama agar deteksi anti-duplikat mulai dari episode #1 milikmu.
4. **Template Publish Pack** (hashtag default, format deskripsi, CTA pinned comment, dan jadwal tayang default).

---

### Langkah 3 — (Opsional) Ganti Nama & Label Channel di Tampilan Web App
Ada **2 level kustomisasi UI** — pilih sesuai kenyamanan:

#### Level 1 — Paling Aman untuk `git pull` (Disarankan!)
Biarkan **ID teknis folder** (`daily-psychology`, `solo-builder`, `reel-economy`) tetap sama di balik layar, cukup ubah **tampilan nama, deskripsi, dan jadwal** di 3 file UI:
1. `studio/web/src/components/ChannelLauncher.jsx` → edit `label`, `tagline`, `platforms`, `desc` di objek `CHANNEL_PROFILES`.
2. `studio/web/src/components/ChannelWorkflowGuide.jsx` → edit teks 6 langkah pengingat di `CHANNEL_WORKFLOWS`.
3. `studio/web/src/components/PublishPackPanel.jsx` → edit jadwal tayang default (`hari`, `jam`, `platform`) di `CHANNEL_SCHEDULE_DEFAULTS` + label header di `studio/web/src/App.jsx` (`CHANNEL_META`).

#### Level 2 — Tambah / Ganti ID Channel Baru Sepenuhnya
Jika ingin folder `channels/<niche-baru>/` memakai nama sendiri:
1. Tambahkan ID channel baru di `studio/server.mjs` pada baris:
   ```js
   const CHANNELS = ['solo-builder', 'daily-psychology', 'reel-economy', 'niche-baru'];
   ```
2. Tambahkan profil & metadata dengan ID yang sama di:
   - `studio/web/src/components/ChannelLauncher.jsx` (`CHANNEL_PROFILES`)
   - `studio/web/src/components/ChannelWorkflowGuide.jsx` (`CHANNEL_WORKFLOWS`)
   - `studio/web/src/components/PublishPackPanel.jsx` (`CHANNEL_SCHEDULE_DEFAULTS`)
   - `studio/web/src/App.jsx` (`CHANNEL_META`)

Setelah mengedit file UI apa pun, **wajib rebuild Web UI** lalu restart `PSS-start.bat`:
```powershell
npm run build:web
```

---

## 5. Alur Kerja Harian Produksi Video (Workflow yang Sama)

Begitu setup & niche selesai, alur harianmu persis sama:

1. **Ide & Script (bareng Antigravity):** minta ide anti-duplikat + script sesuai blueprint (`40–50 kata` untuk Shorts, atau per bab untuk Long-Form).
2. **Voice Over & Whisper Align:**
   - Generate VO otomatis lewat `node tools/gen-short-vo.mjs --ep channels/<channel>/<slug> --run` (otomatis trim hening + align Whisper `words.json`), **atau** upload MP3 manual di Panel 1 lalu klik **Align Whisper**.
3. **Visual / Scene:**
   - **Blueprint Shorts AI/Stock:** kurasi 3–4 klip (Google Flow / Stock Picker) → susun di **Beat Assembler** → **Assemble Raw MP4**.
   - **Blueprint Shorts Demo HTML:** buat/edit `scenes/<slug>.html` pakai `_lib v2` → klik **Render HTML** → masukkan B-roll wajah di slot 0–3 dtk.
   - **Blueprint Long-Form:** susun EDL 0% reuse + animasi 2D → review per bab di **Screening Room 16:9** → tulis revisi ke `review-notes.json`.
4. **Finishing di Studio Web App:** atur Hook, Caption (sudah terkalibrasi 1:1 antara Live Preview dan render FFmpeg/libass), BGM, dan pin SFX → klik **Render Final MP4** + **Thumbnail**.
5. **Publish Pack & Jadwal:** buka modal **Publish Pack** → cek grid **Hari | Tanggal | Jam Publish** (bisa klik **Atur Jadwal** & **Copy Jadwal**) → copy Judul, Deskripsi, Hashtag/Pinned Comment → upload!

---

## 6. Cara Tarik Update Engine Terbaru (`git pull`) Tanpa Konflik

Saat ada perbaikan fitur atau engine baru di repo utama:

- **Jika pakai Opsi A (Fork + `upstream`):**
  ```powershell
  git fetch upstream
  git merge upstream/master
  npm install
  npm run build:web
  ```
- **Jika pakai Opsi B (Clone langsung + branch lokal):**
  ```powershell
  git checkout master
  git pull origin master
  git checkout niche/nama-channel-kamu
  git merge master
  npm install
  npm run build:web
  ```
- Setelah itu, tutup jendela `PSS-start.bat` yang lama, jalankan lagi **`PSS-start.bat`**, dan tekan **`F5`** di browser.

> **Tips Anti-Konflik:** Jika terjadi konflik saat merge, biasanya hanya di file label UI (`ChannelLauncher.jsx`, `PublishPackPanel.jsx`) atau `SKILL.md` yang kamu edit. Cukup pertahankan teks niche-mu dan terima perubahan logika/engine dari upstream (atau minta Antigravity menyelesaikannya dengan perintah *"tolong selesaikan merge conflict tanpa menghilangkan konfigurasi niche saya"*).

---

## 7. Checklist Troubleshooting Cepat

- **Tampilan Studio belum berubah setelah `git pull`?** → Jalankan `npm run build:web`, restart `PSS-start.bat`, lalu `Ctrl+F5` di browser.
- **Align Whisper gagal?** → Cek path `python` di `config.json` sudah mengarah ke `.venv\Scripts\python.exe` yang sudah terinstal `faster-whisper`.
- **Render HTML / Thumbnail gagal?** → Pastikan Google Chrome terpasang dan path `chrome` di `config.json` valid.
- **FFmpeg tidak ditemukan?** → Pastikan `tools/ffmpeg.exe` & `tools/ffprobe.exe` sudah ada (tidak ikut ter-download dari Git karena ukuran biner besar).
