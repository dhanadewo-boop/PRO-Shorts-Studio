---
name: shorts-visual-studio
description: >-
  Workflow produksi video pendek vertikal (Shorts/Reels/TikTok, 9:16) untuk
  memamerkan "apa yang bisa saya bangun": ide, script, VO, analisis audio,
  render visual motion-graphics deterministik dari HTML, caption per kata,
  backsound, serta paket publikasi. Gunakan saat user ingin brainstorm, merancang,
  atau merender video pendek di D:\PROYEK\PRO-Shorts-Studio.
---

# Shorts Visual Studio — Living Workflow (`v0.3`)

> **Status:** Aktif v0.3 (20 Nov 2026). Mengganti v0.2.
> **Penanda status:** ✅ = sudah berjalan sekarang (CLI + Web App lokal `PSS-start.bat`). 🛠 = rencana, belum diimplementasi. Jangan memperlakukan item 🛠 seolah sudah ada.

## Aturan Dokumen Hidup

1. **Pembagian file (stabil vs sering berubah):**
   * `SKILL.md` (ini): alur kerja dan aturan. Jarang berubah.
   * `references/production-spec.md`: angka, path, token, perintah. Sering berubah.
   * `references/series-<nama>.md`: aturan khusus satu seri (mis. PRO-System).
   * `references/episode-log.md`: log episode yang sudah dibuat + bank pilar ide (gerbang anti-duplikat).
2. **Satu fakta, satu tempat.** Angka (safe zone, warna, path, data dummy) hanya ditulis di spec. File lain merujuk, tidak menyalin.
3. **Git dari hari pertama.** Satu commit per perubahan, tag versi skill (`skill-v0.2`).
4. **Perubahan aturan** menaikkan versi dan mendapat satu baris di Evolution Log. **Perubahan angka teknis** cukup di-commit.
5. **Aturan yang tidak berlaku lagi dihapus** dari badan dokumen, bukan ditumpuk.

## Posisi & Preferensi Inti

* **Tujuan:** konten pendek ber-retensi tinggi untuk monetisasi cepat, sekaligus memamerkan **"apa yang bisa saya bangun"** (brand solo-builder, tenang dan percaya diri, *show don't tell*).
* **Lingkup:** tidak terbatas pada PRO-System. **Ide video harus muncul dulu**, baru script. Aturan khusus PRO-System ada di `references/series-pro-system.md`.
* **Durasi (preset):**
  * `short` **20–25 detik** (default, demi menjaga retensi).
  * `medium` 25–30 detik.
  * `long` hingga 2 menit (rencana, setelah format pendek stabil).
  * Durasi akhir video = durasi VO + jeda (lihat Langkah 5), bukan angka yang diketik manual.
* **Output:**
  * **Clean** (tanpa caption/hook/musik) selalu dibuat sebagai cadangan.
  * **Final** (caption per kata + backsound + fade out) ditambahkan bertahap. Selama fitur final belum ada (🛠), caption/musik tetap dikerjakan di CapCut.
* **Data privasi:** 100% data dummy merujuk ke **`PT. ONE PIECE INDONESIA`** (daftar perusahaan, pelanggan, staff, area, dan barang standar ada di `references/production-spec.md` §3.5). Tidak boleh ada data internal asli di scene.
* **Prinsip produksi:** **KISS**. Proses produksi harus singkat. Satu preset gaya, sisanya lewat setting.

## Setting Per Video

Ditetapkan di awal tiap video (nilai default tebal):

| Setting | Pilihan |
| :--- | :--- |
| `duration_preset` | **short**, medium, long |
| `face_mode` | **A (faceless)**, B, C, D, E (lihat Langkah 3) |
| `caption_position` | **top**, **bottom** (wajib tersedia); opsional: upper-mid, lower-mid |
| `caption_opacity` | angka 0–100%, default ditentukan saat uji |
| `caption_style` | default: 3–4 kata tampil, kata aktif di-highlight (satu preset dulu) |
| `backsound` | **none**, atau path file yang di-upload user |
| `output` | clean, final (clean selalu ikut dibuat) |

## Alur Produksi

### Langkah 1 — Ide (Gerbang Anti-Duplikat & Bank Pilar ✅)
1. **WAJIB cek anti-duplikat sebelum mengusulkan ide:**
   * Baca `references/episode-log.md` (daftar episode selesai + 4 Pilar Ide).
   * Lakukan **live-scan** ke `scenes/`, `output/`, dan `channels/solo-builder/` agar tidak mengulang topik/sudut pandang yang sudah pernah dirender.
2. Jika user datang tanpa ide spesifik, tawarkan **3–5 opsi ide segar** dari rotasi 4 pilar di `references/episode-log.md` (Tooling Kreator, Sistem Bisnis, Bot & Otomatisasi, Behind-the-Scene Engineering).
3. Tentukan topik, sudut pandang, hook, dan preset durasi. Fokuskan pada kemampuan yang ingin dipamerkan (*show don't tell*), bukan tutorial kering.
4. Setelah ide disetujui/selesai, **catat 1 baris baru di `references/episode-log.md`**.

### Langkah 2 — Script + Keyword Visual
1. Tulis script dengan **target jumlah kata**, bukan target detik. Berdasarkan uji nyata ElevenLabs (Part 1–4), kalibrasi tempo bahasa Indonesia adalah **~2,1–2,3 kata/detik**: untuk preset `short` (20–23 detik di kecepatan `1.0x`), targetkan **45–50 kata** dalam **1 paragraf padat tanpa baris kosong** (baris kosong menambah jeda napas ~0,5–0,7 detik di ElevenLabs).
2. Buat **Keyword Visual** (lihat bagian khusus di bawah) untuk tiap beat.
3. Script dan Keyword Visual diberikan ke user **sebelum** VO dibuat.

### Langkah 3 — Opsi Face-Cam
Default **Mode A (faceless)**. Tidak ditanyakan tiap video. Tambahkan face-cam hanya bila hook dinilai kurang. Pemicu: **penilaian manual**, dibandingkan dengan **metrik performa** (mis. retensi 3 detik pertama video sebelumnya).
* **A:** faceless penuh.
* **B:** face hook (2–3 detik) di awal.
* **C:** face CTA (2–4 detik) di akhir.
* **D:** hook + CTA (sandwich).
* **E:** PiP, satu sudut dikosongkan untuk bubble wajah.
Untuk B/C/D, durasi render menyesuaikan dan agent memberi kalimat ucap segmen on-camera.

### Langkah 4 — VO
1. User membuat VO (mis. ElevenLabs) dari script dan meng-upload file audio.
2. Agent mengukur durasi aslinya. Bila terlalu panjang: **pangkas script dan generate ulang**. Speed-up dibatasi sekitar 5–8% agar tetap natural.
3. Bila hanya satu kalimat yang berubah, generate kalimat itu saja lalu sambung, supaya titik beat lain tidak bergeser.

### Langkah 5 — Analisis Audio 🛠
1. Agent menganalisis file VO yang di-upload. Karena teks script sudah dipegang agent, gunakan **forced alignment** (mencocokkan script ke audio), bukan transkripsi bebas. Hasilnya akurat untuk istilah seperti "AdminPRO".
2. Keluaran: `words.json` berisi `[{kata, mulai, selesai}]`.
3. Dari `words.json` ditetapkan: **titik beat visual**, durasi video (= durasi VO + jeda awal ~0,5 s dan jeda akhir ~0,5–1 s), serta data caption per kata.
4. Sampai tahap ini terotomasi, titik beat ditandai manual dari hasil dengar / deteksi jeda FFmpeg (`silencedetect`).

### Langkah 6 — Visual: Build, QA, Render
Angka dan perintah ada di `references/production-spec.md`.
1. Buat scene deterministik `scenes/<nama>.html` yang mengekspos `window.renderFrame(t)`.
2. **Keyword Visual dipakai sebagai instruksi.** Bila ada, visual mengikuti. Bila tidak ada, agent bebas memutuskan.
3. Hormati safe zone dan hero zone di spec.
4. **Gerbang QA visual wajib:** render preview keyframe dulu, periksa PNG, perbaiki clipping, ruang kosong, misalignment, offset kursor. Baru render penuh. (🛠 `--guides` untuk overlay safe zone di preview.)
5. Render clean MP4, lalu verifikasi stream lewat FFmpeg (H.264 `yuv420p`, resolusi, durasi).
6. 🛠 Render final: tambahkan caption per kata dan backsound sesuai setting.

### Langkah 7 — Paket Pengiriman Pasca-Render (otomatis)
Karena script dan VO sudah dikirim lebih awal, paket pasca-render **WAJIB disimpan ke `channels/solo-builder/<slug>/publish-pack.md`** (agar otomatis muncul di tab Publish Pack Web App Studio) sekaligus diringkas di chat, berisi:
1. Link file MP4 + spesifikasi (resolusi, fps, durasi, ukuran).
2. Scene Timing Guide (tabel per detik, selaras beat VO dan titik face-cam bila ada).
3. Publishing copy: Facebook/Instagram Reels (caption hook-first + hashtag), YouTube Shorts (opsi judul < 65 karakter, deskripsi SEO, hashtag), TikTok, dan pinned comment (sesuai platform yang diminta user).

## Keyword Visual (format)

Instruksi apa yang harus tampil/di-highlight di tiap beat. Diberikan **sebelum render**. Kolom waktu diisi dari `words.json` setelah VO dianalisis.

| Beat | Frasa VO | Tampilkan | Highlight | Catatan |
| :--- | :--- | :--- | :--- | :--- |
| 1 | (kutipan frasa) | mis. daftar invoice | mis. kolom status | mis. kursor klik tombol simpan |

Aturan:
* Satu baris per beat (sekitar 3–5 detik).
* Tulis konkret: elemen UI apa, data dummy apa, apa yang disorot.
* Bila kosong, agent merancang sendiri dan mencatat keputusannya di timing guide.

## Caption Per Kata (wajib) 🛠

* Sumber waktu: `words.json` dari Langkah 5.
* **Posisi:** top dan bottom wajib tersedia. Posisi di antara (upper-mid, lower-mid) opsional.
* **Opacity** dapat diatur agar caption yang menimpa area visual tetap terbaca tanpa menutup konten.
* **Selalu di dalam safe zone** (lihat spec): tidak tertutup UI platform.
* **Caption hook besar:** ditunda, dikembangkan nanti.

## Backsound (wajib sebagai opsi) 🛠

* Setting `backsound`: **upload file** atau **tanpa backsound**.
* **Fade out otomatis** di akhir (usulan awal 1,5–2 detik, diuji dengan telinga).
* Volume musik cukup rendah agar VO tetap jelas (ducking otomatis opsional).
* **Lisensi adalah tanggung jawab user.** Gunakan hanya track yang aman untuk monetisasi.

## Status Implementasi

| Item | Status |
| :--- | :--- |
| Log episode anti-duplikat & Bank Pilar Ide (`references/episode-log.md`) | ✅ |
| Render clean MP4 CapCut-safe (`render.mjs`), preview keyframe + `--guides`, verifikasi FFmpeg | ✅ |
| Analisis audio / forced alignment lokal → `words.json` (`engine/align.py`, mendukung `.mp3` & video jadi `.mp4`) | ✅ |
| Caption per kata (30 font lokal, ukuran, glow/clean) + Hook + mix backsound + fade out + Mode Video Jadi (`engine/finish.mjs`) | ✅ |
| Library bersama `scenes/_lib/` (`tokens.css`, `engine.js`, `dummy-data.js`), `config.json` terpusat | ✅ |
| Web App studio lokal (`PSS-start.bat` → `http://127.0.0.1:4321`, shared workspace `channels/solo-builder/<slug>/`) | ✅ |
| Beat sebagai data (`[{id, start, end}]`) + timing guide otomatis + cek `window.__targets` otomatis di CLI | 🛠 |

## Evolution Log

* **v0.1 (2026-11-19):** skill awal setelah Part 1.
* **v0.2 (2026-11-20):** urutan produksi VO-dulu; kalibrasi tempo ElevenLabs nyata (`2,1–2,3 kata/detik`); standar data dummy `PT. ONE PIECE INDONESIA`; standar encode CapCut-safe; setting per video; keyword visual; caption per kata dan backsound sebagai fitur wajib (rencana); preset durasi; lingkup diperluas ke "apa yang bisa saya bangun"; pemisahan SKILL / spec / series; safe zone distandarkan; git + tag `skill-v0.2`.
* **v0.3 (2026-11-20):** ditambah Gerbang Anti-Duplikat & Bank Pilar Ide (`references/episode-log.md`), sinkronisasi status selesai untuk `engine/align.py`, `engine/finish.mjs` (30 font lokal + Mode Video Jadi), `render.mjs` CapCut-safe + `--guides`, `scenes/_lib/`, `config.json`, dan Web App Studio lokal (`PSS-start.bat`).

## Keputusan Terbuka

* Gaya caption final (satu preset dulu, bisa berubah setelah uji).
* Nilai default opacity caption, panjang fade out, level volume musik.
* Backsound: user mencari track sendiri.
* Caption hook besar.
* Format video `medium` dan `long`.
* Promosi skill ke global setelah workflow stabil.
