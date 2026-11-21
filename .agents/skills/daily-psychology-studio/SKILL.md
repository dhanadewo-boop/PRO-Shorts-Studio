---
name: daily-psychology-studio
description: >-
  Workflow produksi video pendek vertikal 9:16 khusus channel Daily Psychology
  (durasi 25-35 detik): ide & fenomena psikologi anti-duplikat, script 5 beat &
  keyword MPT/Pexels, prompt klip Google Flow terkunci 6 detik, finishing default
  di MPT + CapCut (Auto-Caption dari aplikasi) dengan opsi finishing otomatis
  lokal (engine/align.py + engine/finish.mjs), Thumbnail 9:16, serta paket
  publikasi YouTube Shorts & Facebook Reels. Gunakan saat user ingin membuat,
  merevisi, atau menyelesaikan video Daily Psychology di
  D:\PROYEK\PRO-Shorts-Studio.
---

# Daily Psychology Studio — Living Workflow (`v0.6`)

> **Status:** Aktif v0.6 (21 Nov 2026). Workflow produksi khusus channel **Daily Psychology** — default finishing **MPT + CapCut (Auto-Caption dari aplikasi)**; engine otomatis lokal (`engine/align.py`, `engine/finish.mjs`, `PSS-start.bat`) tersedia sebagai jalur opsional.
> **Penanda status:** ✅ = sudah berjalan penuh di `engine/` & `studio/`. 🛠 = rencana pengembangan lanjutan.

## Aturan Dokumen Hidup

1. **Pembagian file (stabil vs teknis):**
   * `SKILL.md` (ini): alur kerja, struktur narasi, dan standar kualitas. Jarang berubah.
   * `references/psychology-spec.md`: path toolchain, angka posisi/warna, preset MPT, template prompt thumbnail 9:16, template deskripsi YT+FB, dan perintah CLI. Sering diperbarui.
   * `references/episode-catalog.md`: daftar seluruh episode & fenomena psikologi yang sudah pernah dibuat (gerbang anti-duplikat).
2. **Satu fakta, satu tempat.** Angka teknis (koordinat `y`, warna hex/ASS, path folder, flag CLI) hanya ditulis di `references/psychology-spec.md`. File ini merujuk, tidak menyalin.
3. **Git dari hari pertama.** Perubahan aturan menaikkan versi di Evolution Log; perubahan angka/template/katalog cukup di-commit.
4. **Terpisah dari `shorts-visual-studio`.** Skill ini khusus video edukasi psikologi berbasis footage nyata (MPT/Pexels + Google Flow) dengan durasi 25–35 detik; skill `shorts-visual-studio` khusus video motion-graphics HTML ("apa yang bisa saya bangun"). Keduanya berbagi engine finishing (`engine/`) dan Web App lokal (`PSS-start.bat` → `http://127.0.0.1:4321`, shared workspace `channels/<channel>/<slug>/`).

## Identitas Channel & Prinsip Inti

* **Niche & Gaya:** Psikologi sehari-hari dalam bahasa Indonesia yang **relatable, hangat, tenang, dan ilmiah ringan**. Setiap video berangkat dari kebiasaan kecil yang pernah dialami semua orang, lalu menjelaskan 1 nama fenomena psikologi nyata di baliknya.
* **Durasi Target:** **25–35 detik** (ideal **28–33 detik**). Durasi final selalu mengikuti panjang VO aktual + jeda akhir singkat (detail kalibrasi kata di spec §2).
* **Alur Finishing Utama (Preferensi User):** **MPT + CapCut (Auto-Caption dari aplikasi)**. Agent berfokus penuh pada pra-produksi (ide anti-duplikat, script 5 beat 55–72 kata, keyword Pexels anti-nyasar, prompt Google Flow 6 dtk) dan pasca-produksi (Thumbnail 9:16 + Paket Publikasi YT Shorts & FB Reels). Finishing video (susun klip MPT + Google Flow, Hook 2–3 dtk, Auto-Caption, dan BGM) dikerjakan user di **CapCut** agar tipografi/animasi auto-caption aplikasi lebih fleksibel.
* **Jalur Opsional 0% CapCut:** `engine/align.py` dan `engine/finish.mjs` tetap tersedia dan siap dijalankan **hanya bila user meminta** finishing otomatis via studio lokal.
* **Paket Akhir Lengkap:** Setiap episode tuntas menghasilkan **MP4 final 9:16**, **Thumbnail 9:16**, dan **Paket Deskripsi YouTube Shorts + Facebook Reels** (`publish-pack.md`).

## Setting Per Episode

Ditetapkan di awal tiap episode (nilai default **tebal**, detail teknis di `references/psychology-spec.md` §3–§4):

| Setting | Pilihan / Default |
| :--- | :--- |
| `finishing_mode` | **`mpt-capcut`** (default: MPT + CapCut + Auto-Caption aplikasi) \| `auto-engine` (opsional `align.py` + `finish.mjs`) |
| `duration_target` | **25–35 detik** (target script **55–72 kata**) |
| `hook_dur` | **2.5–3.0 detik** di awal video |
| `hook_y` | **250** (zona atas aman, center-aligned) |
| `cap_mode` | **`single`** (1 kata aktif kuning menyala, signature channel) \| `group` (3 kata) |
| `cap_pos` | **`lower-mid`** (`y=1330`) \| opsional: `top`, `upper-mid`, `bottom` |
| `cap_opacity` | **100** (0–100%) |
| `bgm` | **file MP3/WAV bebas klaim** (volume default `0.14`, fade out `2.0s`) \| `none` |
| `replace_clips` | **opsional** — 0 sampai beberapa klip Google Flow via `--replace start-end=clip.mp4` |
| `thumbnail_9x16` | **wajib** (PNG 9:16 sesuai Visual DNA Daily Psychology atau prompt siap generate) |
| `platforms` | **YouTube Shorts + Facebook Reels** (wajib keduanya) |

## Alur Produksi (Default: MPT + CapCut + Auto-Caption Aplikasi)

### Langkah 1 — Ide & Fenomena Psikologi (Gerbang Anti-Duplikat Wajib ✅)
1. **WAJIB cek anti-duplikat sebelum mengusulkan ide:**
   * Baca `references/episode-catalog.md`.
   * Lakukan **live-scan** nama folder di `config.json → paths.mptTasksDir` (`MoneyPrinterTurbo\storage\tasks\`) **dan** `channels/daily-psychology/` untuk memastikan episode terbaru yang dibuat manual di MPT ikut terdeteksi.
   * **Dilarang mengusulkan topik maupun fenomena psikologi inti yang sudah pernah dibuat** (meski judul sebelumnya berbahasa Inggris dan ide baru berbahasa Indonesia), kecuali user secara eksplisit meminta *Part 2* atau *remake*.
2. Pilih 1 **momen sehari-hari yang sangat relatable** yang belum ada di katalog (mis. lupa alasan masuk kamar saat lewat pintu, merasa waktu liburan cepat habis saat pulang, dll.).
3. Padankan dengan **1 istilah psikologi ilmiah yang akurat** (mis. *Doorway Effect*, *Return Trip Effect*, *Baader-Meinhof Phenomenon*). Jangan mengarang istilah palsu.
4. Tentukan **Teks Hook 2–3 detik awal** (maksimal ~4–7 kata, berupa pertanyaan pemicu rasa penasaran, mis. `Kenapa Kita Menunda Membalas Pesan?`).
5. Setelah ide disetujui/selesai, **catat 1 baris baru di `references/episode-catalog.md`**.

### Langkah 2 — Script, Keyword MPT & Prompt Google Flow
Berikan seluruh paket pra-produksi ini ke user **sebelum** VO dan MPT dibuat:
1. **Script 5 Beat (55–72 kata):**
   * **Beat 1 — Hook Relatable (0–4 dtk):** Pertanyaan "Pernah nggak..." / "Pernah..." yang langsung kena ke pengalaman penonton.
   * **Beat 2 — Eskalasi Emosi/Situasi (4–10 dtk):** Detail kecil yang bikin penonton merasa *"wah, gue banget"*.
   * **Beat 3 — Nama Fenomena (10–15 dtk):** Perkenalkan istilah psikologi (boleh ditandai `*Istilah*` untuk penekanan baca VO; `align.py` otomatis membersihkan tanda `*`).
   * **Beat 4 — Cara Kerja Otak (15–25 dtk):** Penjelasan singkat, jernih, tanpa jargon berat.
   * **Beat 5 — Refleksi + CTA Ringan (25–33 dtk):** Kalimat penutup reflektif + ajakan subscribe/follow singkat.
   * *Catatan tempo:* Baris kosong antar paragraf di ElevenLabs memberi jeda napas ~0,5–0,7 detik. Itu memang bagus untuk ritme tenang Daily Psychology, tetapi jaga total kata di **55–72 kata** agar durasi VO tidak lewat 35 detik (lihat kalibrasi di spec §2).
2. **Keyword Pexels untuk MPT (6–8 frasa bahasa Inggris):**
   * **Format Wajib Pemisah Koma:** Selalu tulis dalam **1 baris dipisahkan koma (`, `)** (contoh: `keyword satu, keyword dua, keyword tiga`), **bukan** daftar per baris (*newline*), karena kolom `video_terms` di MPT hanya mem-parsing pemisah koma — format per baris membuat MPT gagal menghasilkan video.
   * Wajib spesifik menggambarkan aksi manusia/objek yang relevan dengan tiap beat.
   * **Aturan Anti-Footage-Nyasar:** Jangan masukkan keyword generik yang berdiri sendiri seperti `"vertical 9:16"`, `"cinematic natural lighting"`, atau `"realistic everyday lifestyle"` ke `video_terms` MPT karena Pexels sering menarik footage acak yang tidak nyambung (mis. sunset pantai atau ice skating).
3. **Opsional Prompt Klip Google Flow (1–3 klip, minimal 6 detik):**
   * Buat prompt video 9:16 untuk adegan kunci yang sulit didapat di Pexels (mis. visualisasi jaringan otak menyala, close-up layar chat menggantung, ekspresi spesifik).
   * **Aturan Durasi Minimal 6 Detik (Wajib):** Google Flow menghasilkan klip minimal **6 detik**. Setiap prompt wajib mencantumkan durasi `6-second continuous single-take` dan pembagian alur aksi per fase waktu (`0-2s`, `2-4s`, `4-6s`) agar visual tetap terkunci dan tidak melenceng/berubah adegan di tengah klip (detail format di `references/psychology-spec.md` §4). Sertakan rencana rentang detik penempatan (`--replace`).
4. **Siapkan `publish-pack.md` Sekaligus di Folder Episode (Wajib — Zero Alt+Tab):**
   * Segera setelah ide disetujui (bersamaan dengan script), langsung tulis `channels/daily-psychology/video-<NN>-<slug>/publish-pack.md` berisi 3 Opsi Judul YT Shorts (<65 karakter), Deskripsi YT Shorts bernilai tambah (tidak mengulang script), Caption FB Reels, dan Pinned Comment sesuai spec §6.
   * File ini langsung terbaca oleh tab **Publish Pack** di Web App Studio (`PSS-start.bat`) sehingga begitu render selesai, user cukup 1-klik Copy tanpa perlu bolak-balik Alt+Tab ke chat. (Ringkasan teknis file di bagian atas `publish-pack.md` boleh diperbarui setelah render final selesai.)

### Langkah 3 — Produksi & Finishing di MPT + CapCut (Default ✅)
1. User membuat **VO audio** di ElevenLabs (preset suara di spec §2) dan merender footage dasar di **MoneyPrinterTurbo (MPT)** (`combined-1.mp4`) menggunakan keyword dari Langkah 2 (+ klip **Google Flow 6 detik** bila dipakai).
2. User melakukan **finishing di CapCut**: mengganti klip yang kurang cocok dengan Google Flow, menambahkan Hook 2–3 detik awal, **Auto-Caption langsung dari aplikasi CapCut**, dan BGM + fade-out.
3. Setelah video jadi, lanjut langsung ke **Langkah 7 (Thumbnail 9:16 & Paket Publikasi)**. *(Langkah 4–6 di bawah dilewati secara default dan hanya dijalankan bila user meminta mode `auto-engine` 0% CapCut.)*

### Langkah 4 — [Opsional `auto-engine`] Forced Alignment Lokal (`engine/align.py`) ✅
1. Jalankan `engine/align.py` menggunakan Python `.venv` lokal dan model `models/faster-whisper-base` (perintah di spec §7).
2. Wajib sertakan `--script` (arahkan langsung ke `script.json` dari MPT atau file `.txt` script) agar istilah bahasa Inggris (seperti *Avoidance Behavior*, *Implicit Memory*) dan kata sehari-hari Indonesia (`nggak`, `cuma`) terselaraskan akurat tanpa typo transkripsi bebas.
3. Keluaran: `channels/daily-psychology/video-<NN>-<slug>/words.json`.
4. **Cek cepat pasca-align:**
   * Pastikan `audio_duration` berada di rentang **25–35 detik**. Bila >36 detik, laporkan ke user apakah ingin lanjut atau pangkas 1 kalimat VO.
   * Periksa `words.json` terutama pada istilah psikologi dan 3 detik awal. Jika ada 1–2 kata meleset, koreksi langsung di `words.json` tanpa perlu ulang transkripsi.

### Langkah 5 — [Opsional `auto-engine`] Finishing 0% CapCut (`engine/finish.mjs`) ✅
Jalankan `engine/finish.mjs` (perintah di spec §7) untuk menggabungkan semua layer dalam 1 kali render:
1. Video dasar MPT (`--video`) otomatis disesuaikan ke panjang VO + `--pad-end 0.4` (stretch halus bila selisih ≤18%, loop bila lebih panjang).
2. Splice klip Google Flow (`--replace start-end=clip.mp4`) untuk menimpa segmen Pexels yang kurang relevan (bisa lebih dari satu flag `--replace`).
3. Bakar **Teks Hook 2–3 detik awal** (`--hook`, `--hook-dur`, `--hook-y 250`) dengan glow halus + fade in/out.
4. Bakar **Auto-Caption per kata kuning menyala** (`--cap-mode single`, `--cap-pos lower-mid`) dari `words.json`.
5. Mix VO + BGM (`--bgm`, `--bgm-vol 0.14`, `--fade-out 2.0`).
6. Output standar siap upload di `channels/daily-psychology/video-<NN>-<slug>/output/Video<NN>_Final_WithBGM_9x16.mp4` (plus file `.ass` untuk audit/revisi cepat).

### Langkah 6 — [Opsional `auto-engine`] Gerbang QA Visual Wajib ✅
Jangan nyatakan selesai sebelum memeriksa output secara visual:
1. Ekstrak minimal **3 frame PNG** ke `channels/daily-psychology/video-<NN>-<slug>/previews/` menggunakan FFmpeg (perintah di spec §7):
   * `t ≈ 1.3s` — verifikasi **Hook 2–3 dtk** + **Caption awal** + klip pembuka.
   * `t ≈ momen istilah psikologi` — verifikasi ejaan & keterbacaan istilah utama (mis. `Avoidance`).
   * `t ≈ titik --replace` (atau paruh akhir `t ≈ 24–28s`) — verifikasi transisi klip Google Flow & tidak ada footage Pexels nyasar.
2. Buka dan periksa PNG tersebut:
   * Hook tidak terpotong tepi atau menabrak subjek utama.
   * Caption kuning menyala kontras, tidak keluar safe zone, dan ejaan akurat.
   * Footage relevan dengan narasi. Bila ditemukan klip Pexels nyasar pada rentang detik tertentu, langsung catat rentangnya dan tawarkan penggantian via `--replace` (klip Google Flow atau klip lokal lain).
3. Verifikasi stream MP4 akhir via FFmpeg (H.264 Main L4.1, `1080×1920`, `30 fps`, `yuv420p`, audio AAC stereo `44100 Hz`, durasi sesuai target).

### Langkah 7 — Thumbnail 9:16 & Paket Publikasi (YT Shorts + FB Reels) ✅
Setiap episode wajib menghasilkan dua keluaran publikasi berikut di folder episode:
1. **Thumbnail 9:16 (`thumbnail_9x16.png`):**
   * Rancang mengikuti **Visual DNA Daily Psychology** di spec §5 (foto subjek relatable + headline brush-stroke kuning/putih/koral di kiri atas + ilustrasi otak/psikologi bercahaya di bawah + callout pill nama fenomena dengan panah).
   * Generate langsung menggunakan subagent `image-generator` (rasio 9:16) atau sertakan prompt siap pakai di `publish-pack.md` bila user ingin membuat sendiri. Periksa hasil PNG untuk memastikan tidak ada typo teks bahasa Indonesia.
2. **Paket Deskripsi YouTube Shorts & Facebook Reels (`publish-pack.md`):**
   * Gunakan struktur di spec §6:
     * **YouTube Shorts:** 3 opsi judul SEO (<65 karakter), deskripsi singkat + insight psikologi + pertanyaan pemicu komentar + hashtag relevan.
     * **Facebook Reels:** caption hook-first, 2–3 paragraf pendek mobile-friendly, CTA komentar/share, hashtag FB Reels.
     * **Pinned Comment:** 1 pertanyaan ringan untuk memancing diskusi di kedua platform.
     * **Ringkasan Teknis File:** path MP4 final, durasi, resolusi, ukuran file, dan daftar klip `--replace` yang dipakai.

## Panduan Revisi Cepat (Tanpa Ulang Dari Nol)

* **Ada footage Pexels nyasar di detik X–Y:** Siapkan klip pengganti (Google Flow / stok lokal), jalankan ulang `finish.mjs` saja dengan tambahan `--replace X-Y=path\klip.mp4` (tidak perlu ulang `align.py`).
* **Hook terlalu tinggi/rendah atau ingin ubah durasi tampil:** Ubah `--hook-y` atau `--hook-dur`, jalankan ulang `finish.mjs`.
* **BGM terlalu keras/pelan:** Sesuaikan `--bgm-vol` (rentang aman `0.10–0.18`), jalankan ulang `finish.mjs`.
* **Typo 1 kata di caption:** Edit field `"word"` di `words.json`, lalu jalankan ulang `finish.mjs`.

## Status Implementasi

| Item | Status |
| :--- | :--- |
| Katalog episode anti-duplikat (`references/episode-catalog.md`) + live-scan MPT | ✅ |
| Forced alignment lokal `faster-whisper-base` + sinkronisasi `script.json` (`engine/align.py`, mendukung audio `.mp3` maupun video jadi `.mp4`) | ✅ |
| Finishing 0% CapCut: Hook 2–3 dtk, Auto-Caption (30 font lokal, ukuran, glow/clean), BGM + fade out, Mode Video Jadi (`engine/finish.mjs`) | ✅ |
| Penggantian segmen footage MPT dengan klip Google Flow (`--replace`) | ✅ |
| QA visual keyframe via FFmpeg + verifikasi stream | ✅ |
| Generator Thumbnail 9:16 Bahasa Indonesia via Chrome CDP (`engine/thumbnail.mjs`) + paket publikasi (`publish-pack.md`) | ✅ |
| Web App Studio lokal (`PSS-start.bat` → `http://127.0.0.1:4321`, shared workspace `channels/daily-psychology/<slug>/`, Wavesurfer region drag) | ✅ |
| Pemindaian otomatis semua segmen 3 detik MPT untuk mendeteksi klip Pexels nyasar (contact sheet QA) | 🛠 |
| Normalisasi loudness audio otomatis (`loudnorm`) & auto-ducking BGM saat VO bicara | 🛠 |
| Memindahkan binary FFmpeg ke `PRO-Shorts-Studio\tools\` agar sepenuhnya mandiri dari `.venv` MPT | 🛠 |

## Evolution Log

* **v0.1 (2026-11-20):** Pembuatan Skill 2 terpisah `daily-psychology-studio` setelah `engine/align.py` dan `engine/finish.mjs` terbukti sukses merender Video 40 (0% CapCut), dilengkapi standar durasi 25–35 dtk, kompatibilitas input MPT + Google Flow, QA visual, Visual DNA Thumbnail 9:16, serta paket publikasi YouTube Shorts + Facebook Reels.
* **v0.2 (2026-11-20):** Ditambahkan Gerbang Anti-Duplikat Wajib (`references/episode-catalog.md` berisi 40 episode MPT + live-scan folder), generator Thumbnail 9:16 lokal (`engine/thumbnail.mjs`), dukungan Mode Video Jadi (`--use-video-audio`), 30 font lokal mandiri di `fonts/`, serta integrasi Web App Studio lokal (`PSS-start.bat`).
* **v0.3 (2026-11-20):** Ditambahkan aturan wajib prompt Google Flow minimal **6 detik** dengan struktur `single continuous shot` + pembagian fase waktu (`0-2s`, `2-4s`, `4-6s`) agar hasil generasi tidak melenceng/berubah adegan.
* **v0.4 (2026-11-20):** Menetapkan **MPT + CapCut + Auto-Caption dari aplikasi** sebagai alur finishing default untuk episode Daily Psychology selanjutnya; jalur otomatis `engine/align.py` + `engine/finish.mjs` dipindahkan menjadi mode opsional (`auto-engine`).
* **v0.5 (2026-11-21):** Menambahkan aturan wajib format **pemisah koma (`, `) satu baris** untuk keyword Pexels (`video_terms`) MPT agar tidak gagal generate video saat di-copy-paste.
* **v0.6 (2026-11-21):** Menetapkan pembuatan `publish-pack.md` otomatis sejak Langkah 2 (bersamaan script) agar langsung terbaca & siap 1-klik Copy di tab **Publish Pack** Web App Studio tanpa Alt+Tab.

