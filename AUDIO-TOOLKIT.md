# PRO-Shorts-Studio — Studio-Wide Audio & SFX Toolkit

Semua channel di workspace ini (**Daily Psychology**, **Solo Builder**, dan **Reel Economy**) kini berbagi sistem SFX & audio pro lintas channel tanpa mengganggu workflow lama.

---

## Apa yang Sudah Terpasang di Workspace

### 1. Perpustakaan `sfx/` Diperluas (18 → 260+ SFX CC0 Siap Pakai)
`engine/finish.mjs` dan `studio/server.mjs` kini mendukung subfolder otomatis — semua kategori langsung muncul di dropdown Studio UI beserta preview audionya:

| Folder di `sfx/` | Kategori di Studio UI | Isi & Cocok Untuk Channel |
|---|---|---|
| **`sfx/doc-kit/` (27 file ⭐)** | **Doc Kit (Calibrated)** | Palet *Archival Paper, Brass & Mechanical Ledger* multi-take (`paper-turn_1..3`, `folder-close_1..2`, `cabinet-drawer_1..2`, `camera-shutter_1..2`, `stamp-heavy_1..2`, `typewriter-key_1..3`, `mech-tick_1..3`, `card-settle_1..2`, `whoosh-air_1..2`, `riser-tense`, `deep-impact_1..2`, `lock-click`, `cash-chime`) → **Reel Economy** |
| **`sfx/psy-kit/` (16 file ⭐)** | **Psy Kit (Calibrated)** | Palet *Psychological Suspense & Organic Foley* multi-take (`sub-drop_1..2`, `eerie-swish_1..2`, `clock-tick_1..3`, `alert-knock_1..2`, `focus-snap_1..2`, `twist-sting`, `riser-dark`, `pulse-thump_1..2`, `glitch-cut`) → **Daily Psychology** |
| **`sfx/office-kit/` (16 file ⭐)** | **Office Kit (Calibrated)** | Palet *Crisp Real Office & Tactile UI* multi-take (`mouse-click_1..3`, `key-tap_1..3`, `error-slam_1..2`, `card-pop_1..2`, `menu-open_1..2`, `success-chime`, `broll-whoosh_1..2`, `delete-snip`) → **Solo Builder** |
| `sfx/` (root, 18 file) | Transisi & Impact / UI / Status / Psikologi | 18 SFX bawaan asli (100% kompatibel dengan proyek lama) |
| `sfx/cinematic/` (78 file) | **Clipwing Cinematic** | Hit, reveal, konfirmasi, dan transisi sinematik → **Reel Economy** & **Daily Psychology** |
| `sfx/mechanical/` (78 file) | **Clipwing Mechanical** | Klik taktil, tombol mekanis, ketikan, gear → **Reel Economy** & **Solo Builder** |
| `sfx/studio/` (78 file) | **Clipwing Studio UI** | UI click, toast, notification, swipe bersih → **Solo Builder** (demo HTML/dashboard) & **Daily Psychology** |
| `sfx/earshot/` (14 file) | **Earshot Procedural** | `stock-bell`, `sub-boom-deep`, `tension-riser`, `riser-dark`, `vinyl-crackle` (loop), `crowd-murmur` (loop), `cash-register`, `paper-rustle`, `projector-click`, `clock-tick-tense`, `typewriter-fast`, `whoosh-cinematic`, `room-tone` → **Semua Channel** |
| `sfx/archival/` | **Archival & Dokumenter** | Rekaman organik asli CC0 hasil unduhan **Openverse API** (`_openverse-licenses.json` menyimpan bukti lisensi CC0) |

> **Kalibrasi Loudness & Indeks Peak Global (`sfx/_sfx-peaks.json`):** Jalankan `node tools/calibrate-sfx-kit.mjs` kapan pun menambah SFX baru agar seluruh file di `*-kit/` seragam punchy (bebas tenggelam di bawah VO `-15 LUFS`) dan `peakSec`-nya terindeks otomatis untuk *±0.03s Peak Pre-Roll Triple-Sync*.

*(Catatan: 9 pack tambahan Clipwing lainnya — `arcade`, `dreamy`, `glass`, `minimal`, `organic`, `rubber`, `scifi`, `soft`, `zen` — total 936 file CC0 tetap tersedia di `.agents/skills/real-sfx/vendor/node_modules/uisfx/sounds/` dan tinggal dicopy ke `sfx/` kapan pun butuh.)*

---

### 2. Agent Skills Baru di `.agents/skills/`
1. **`real-sfx`** (`.agents/skills/real-sfx/`) — Skill dari **Clipwing** untuk sound-design video secara presisi per frame (mencari momen transisi visual, menaruh SFX asli sambil menjaga VO & BGM, dan menghasilkan track WAV SFX terpisah + skor kritik).
2. **`earshot`** & **`real-sound`** (`.agents/skills/earshot/`, `.agents/skills/real-sound/`) — Skill dari **Leon Lin** agar agent bisa membuat SFX baru sesuai permintaan teks langsung lewat kode di CPU.

---

### 3. Cara Pakai Cepat di Semua Channel

#### A. Bikin SFX baru dalam 3 detik lewat kode (**earshot**, offline di CPU, 100% bebas hak cipta)
```powershell
python -m earshot make "deep cinematic sub bass impact" -o sfx/earshot/my-boom.wav
python -m earshot make "soft notification pop" -o sfx/earshot/my-pop.wav
python -m earshot make "three variations of paper page turn" -o sfx/earshot/page.wav
```

#### B. Unduh rekaman SFX asli CC0 tanpa API key (**Openverse CLI**)
```powershell
node tools/fetch-openverse-sfx.mjs "bell" --save archival/real-brass-bell --trim 3.5
node tools/fetch-openverse-sfx.mjs "crowd" --save archival/real-crowd --trim 8
node tools/fetch-openverse-sfx.mjs "rain" --search-only
```
- Otomatis memfilter **`license=cc0`**, mengonversi ke `44.1kHz stereo WAV` dengan loudness normalization via `tools/ffmpeg.exe`, dan mencatat sumber lisensi di `sfx/_openverse-licenses.json`.

#### C. Pakai di `engine/finish.mjs` (CLI atau Studio Web UI)
Semua SFX di subfolder bisa dipanggil dengan nama subfolder atau nama filenya langsung:
```powershell
--sfx 1.20:earshot/sub-boom-deep:0.60 --sfx 3.50:cinematic/complete:0.45 --sfx 8.10:archival/real-brass-bell:0.50
```
Atau langsung pilih dari dropdown **SFX Cues** di **Studio UI** (`PSS-start.bat`) — sudah dikelompokkan per kategori.
