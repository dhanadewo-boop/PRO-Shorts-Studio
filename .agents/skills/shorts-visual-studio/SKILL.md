---
name: shorts-visual-studio
description: >-
  Workflow produksi video pendek vertikal (FB Reels & TikTok, 9:16) khusus
  channel Solo Builder (Dhana): default Mode B (3 detik face-hook
  masalah admin tanpa jargon + 18-20 detik demo HTML deterministik), distribusi
  FB Pribadi + TikTok, rotasi mingguan berbasis data CSV, serta Pinned Comment
  pemicu share & side income (Jasa Setup UMKM & cek minat Produk Digital).
  Gunakan saat user ingin brainstorm, merancang, atau merender video pendek di
  D:\PROYEK\PRO-Shorts-Studio.
---

# Shorts Visual Studio — Living Workflow (`v0.5` — 1×/Hari Keras, Upgrade B-Roll & Slot Emas Weekend)

> **Status:** Aktif v0.5 (30 Nov 2026). Diperbarui pasca-audit laporan November (`reports/2026-11/`): views <23 Nov tembus 2,3K–6,0K pada durasi 21–24 dtk & slot Sabtu/Minggu, tetapi anjlok ke avg 251 pasca-23 Nov akibat **upload 2× dalam 1 hari (27 Nov)** & **B-Roll 0–3 dtk melemah** (AVD jatuh 6,7s → 3,7–4,5s). Evaluasi **Senin, 7 Des 2026** · Kill Gate **14 Des 2026**.
> **Penanda status:** ✅ = sudah berjalan sekarang (CLI + Web App lokal `PSS-start.bat`). 🛠 = rencana, belum diimplementasi.

## Aturan Dokumen Hidup

1. **Pembagian file (stabil vs sering berubah):**
   * `SKILL.md` (ini): alur kerja, formula 3+18 Face-Hook, rotasi mingguan, dan aturan monetisasi.
   * `references/production-spec.md`: angka, path, token, perintah.
   * `references/series-<nama>.md`: aturan khusus satu seri (mis. PRO-System).
   * `references/episode-log.md`: log episode sudah tayang + pola performa CSV + bank pilar ide (gerbang anti-duplikat).
2. **Satu fakta, satu tempat.** Angka (safe zone, warna, path, data dummy) hanya ditulis di spec.
3. **Git dari hari pertama.** Satu commit per perubahan, tag versi skill bila ada perubahan aturan besar.
4. **Aturan yang tidak berlaku lagi dihapus** dari badan dokumen, bukan ditumpuk.

## Posisi, Audiens & Tujuan Inti (`v0.4`)

* **Tujuan Utama:** Menghasilkan **side income nyata** (bukan sekadar menunggu AdSense) melalui 2 jalur:
  1. **Jalur Jasa Setup / Custom Mini-System UMKM & Kantor** (dipancing halus lewat Pinned Comment & DM pada video demo solusi Pilar A/B).
  2. **Jalur Produk Digital (Template / Panduan Admin Non-IT Bangun Sistem Pakai AI)** (divalidasi minatnya lewat Pinned Comment pada video storytelling Pilar D).
* **Audiens Inti (Bukti CSV):** **Admin kantoran, staff gudang/logistik, dan pemilik UMKM/bos** — **BUKAN programmer**.
* **Aturan Bahasa Wajib (PC Kantor & "Di Sistem Ini"):**
  * User bekerja menggunakan **PC kantor** — **DILARANG** menyebut kata *"laptop"* di script, caption, maupun panduan B-roll (selalu sebut **PC kantor / layar komputer / monitor**).
  * **DILARANG** memakai frasa *"di alat ini"* / *"alat ini"* di script — selalu gunakan **`"di sistem ini"`** / **`"sistem ini"`** agar terdengar lebih profesional dan meyakinkan bagi pemilik usaha.
* **Aturan Keras 0 Jargon di 5 Detik Pertama:** **DILARANG** membuka video atau caption dengan istilah developer (`ekosistem, otak analitik, PM2, CPU/RAM, Electron, database SQL, webdev, software engineering`). Selalu mulai dari **rasa sakit admin/bos** (foto ketimbun WA, lembur cari selisih, bos minta data pas di jalan, ttd basah macet).
* **Platform Aktif:** **Facebook Pribadi (`Dhana`) + TikTok (`Dhana | Solo Builder`)** — 1 file MP4 bersih (tanpa watermark) di-upload ke keduanya.
* **Standar Penomoran Folder Episode:** Wajib memakai format **`channels/solo-builder/video-<NN>-<slug>/`** (melanjutkan nomor urut terakhir di `references/episode-log.md`, sejajar dengan penomoran Daily Psychology agar mudah disortir kronologis).
* **Aturan Frekuensi Keras (Anti-Kanibalisasi):** Maksimal **1 video per hari** (tetap sanggup tayang setiap hari 1×/hari). **DILARANG KERAS upload 2× dalam 1 hari** (terbukti di 27 Nov merusak distribusi kedua video sekaligus).
* **Durasi Target:** **21–28 detik** (sweet spot data: seluruh video 2,3K–6,0K berdurasi **21–24 dtk**; jangan diperpanjang ke 35–45 dtk karena seluruh video 37–46 dtk di data Nov hanya dapat 112–250 views).
* **Upgrade B-Roll 0–3 Detik (Wajib Sebelum Produksi):** Tidak harus close-up wajah jika pencahayaan ruangan bikin wajah terlihat kusam — prioritaskan **POV tangan + HP/tumpukan nota di meja PC kantor** atau *over-the-shoulder* menghadap monitor PC yang terang, tajam, dan langsung menggambarkan *pain point* video agar AVD kembali naik dari 3,7–4,5 dtk → **>6–8 dtk**.
* **Rotasi Mingguan (Maksimalkan Slot Emas Sabtu–Minggu — Efek 6× Lipat):**
  * **Sabtu & Minggu (2 Video Jagoan / Mesin 3K–6K Views):** WAJIB cadangkan topik terkuat dengan *efek wow visual / masalah lapangan nyata* (**Pilar A & B**: foto surat jalan, Bot WA cek database, Approval Bos via WA, atau **seri Part 1–3**). Tetap **1× per hari**!
  * **Senin, Selasa, Kamis, Jumat (4 Video Masalah Spesifik 21–26s):** 1 video = 1 masalah kantor yang menyebalkan → 1 perintah/klik → 1 hasil instan (hindari topik Excel/slip gaji yang terasa terlalu datar tanpa konflik visual).
  * **Rabu (1 Video Storytelling Personal — Dominan Wajah):** Cerita otentik *lulusan SMA, 14 tahun admin Excel, belajar bangun alat sendiri pakai AI* (mesin *trust* konversi jasa/produk).
* **Jadwal Evaluasi & Kill Gate:** Evaluasi mingguan **Senin, 7 Des 2026** · Kill Gate final **14 Des 2026** (kembali tembus >3K–6K views dan/atau muncul DM/komen serius tanya jasa/produk).
* **Pemicu Share (Wajib):** Karena data CSV 33 Reels masih `0 shares`, tutup video atau caption dengan 1 kalimat ringan pemicu kirim ke rekan/atasan (mis. *"Kirim ke admin atau bosmu yang masih cek manual tiap sore."*).
* **Data privasi:** 100% data dummy merujuk ke **`PT. ONE PIECE INDONESIA`** (`references/production-spec.md` §3.5). Tidak boleh ada data internal asli di scene.

## Setting Per Video (`v0.4`)

Ditetapkan di awal tiap video (nilai default **tebal**):

| Setting | Pilihan |
| :--- | :--- |
| `duration_preset` | **short (20–24s)**, medium (25–35s untuk storytelling Rabu), long |
| `face_mode` | **B (3 detik face-hook di awal)**, A (faceless), C (face CTA akhir), D (sandwich), E (PiP) |
| `caption_position` | **bottom** / **lower-mid** (wajib aman dari UI FB & TikTok) |
| `caption_opacity` | **100%** (glow kuning / kontras tinggi) |
| `caption_style` | default: `single` (1 kata aktif) atau `group` (3 kata, kata aktif highlight) |
| `backsound` | **file minimal tech / bebas klaim** (`bgmVol: 0.12–0.16`, fade out `1.5–2.0s`) \| `none` |
| `platforms` | **FB Pribadi + TikTok** (wajib keduanya, tanpa watermark) |
| `monetization_cta` | **Jasa Setup (video demo Pilar A/B)** \| **Cek Minat Produk Digital (video storytelling Rabu)** |

## Alur Produksi (`v0.4`)

### Langkah 1 — Ide (Gerbang Anti-Duplikat & Bank Pilar ✅)
1. **WAJIB cek anti-duplikat sebelum mengusulkan ide:**
   * Baca `references/episode-log.md` (daftar episode selesai + 4 Pilar Ide + data CSV).
   * Lakukan **live-scan** ke `scenes/`, `output/`, dan `channels/solo-builder/`.
2. Tentukan **slot hari tayang** (Sabtu–Minggu = Pilar A/B terkuat; Rabu = Storytelling Pilar D; hari kerja lain = 1 masalah admin tajam).
3. Pastikan **1 video = 1 masalah kantor spesifik**, 0 jargon programmer di 5 detik pertama.
4. Setelah ide disetujui, **catat 1 baris baru di `references/episode-log.md`**.

### Langkah 2 — Script ("3+18 Face-Hook Sandwich") + Keyword Visual
1. Tulis script **45–52 kata** dalam **1 paragraf padat tanpa baris kosong** (VO di-generate **1 kali penuh** di ElevenLabs dari detik `0.00` sampai selesai — tidak perlu rekam audio mic terpisah):
   * **Beat 1 — Hook Masalah Admin (0–3 dtk, ~8–12 kata):** Kalimat *pain point* admin/bos yang langsung bikin berhenti scroll (contoh: *"Paling pusing kalau bukti transfer dari sales ketimbun ribuan chat grup WA, kan?"*). Visualnya diisi **B-roll wajah audioless Dhana** di meja kerja.
   * **Beat 2–5 — Demo HTML (3–21 dtk, ~35–42 kata):** Tunjukkan 1 tombol/perintah → hasil instan → tutup dengan 1 kalimat pemicu **share** (*"Kirim ke admin atau bosmu yang masih cek manual."*).
2. Buat tabel **Keyword Visual** — pastikan **seluruh aksi UI HTML penting baru dimulai di detik `3.0s`** (detik `0.0–3.0s` dikosongkan khusus untuk slot B-roll wajah agar **0% footage HTML hilang**).
3. Kirim script + panduan ekspresi B-roll 3 detik + Keyword Visual ke user sebelum VO dibuat.

### Langkah 3 — B-Roll Wajah Audioless 3 Detik (Default Mode B ✅)
* **Lokasi Bank B-Roll Bersama:** `D:\PROYEK\PRO-Shorts-Studio\channels\solo-builder\_broll\` (otomatis dibuat & terbaca di Inspector Web App Studio → **B-Roll Wajah (Slot 0–3s)**).
* User merekam klip HP vertikal `9:16` **audioless** berdurasi **3–4 detik** dan menyimpannya ke folder `_broll\` (bisa upload langsung lewat tombol **`Tambah`** atau copy-paste lewat tombol **`Folder`** di Inspector): mis. *pusing lihat HP, ketik Excel, geleng kepala lihat tumpukan kertas, senyum santai tutup laptop*.
* Di Web App Studio (`4321`), klik **`+ 0–3s`** → pilih klip dari dropdown `[B-Roll]` → klik **Render Final** (`--replace 0-3=...`), otomatis tersambung mulus dengan VO ElevenLabs + demo HTML mulai `3.0s` + Caption + BGM dalam 1 klik.
* *Fallback Mode A (faceless):* hanya dipakai bila sedang tidak memakai klip B-roll, tapi hook 2 detik pertama tetap wajib 100% bahasa masalah admin.

### Langkah 4 — VO & Forced Alignment (`engine/align.py`) ✅
1. User membuat VO penuh (ElevenLabs) dari script 1 paragraf.
2. Jalankan `engine/align.py` dengan `--script` → keluaran `words.json`.
3. Kalibrasi durasi total agar tetap di **20–24 detik** (potong hening awal `0.00s`) dan catat titik tepat berakhirnya kalimat Beat 1 (`~2.8–3.2s`) sebagai batas awal animasi UI HTML.

### Langkah 5 — Visual HTML: Build, QA, Render (`render.mjs`) ✅
1. Buat scene deterministik `scenes/<nama>.html` (`window.renderFrame(t)`), 100% data dummy `PT. ONE PIECE INDONESIA`. **Wajib:** jangan menaruh informasi/animasi UI penting di detik `0.0 – 3.0s` (cadangkan area waktu itu untuk Slot Replace B-roll wajah audioless).
2. **Gerbang QA visual wajib:** render preview keyframe dengan `--guides` dulu, periksa PNG (clipping, alignment, kursor, kolom kanan `x ≤ 930`), baru render penuh CapCut-safe MP4.
3. Finishing di Web App Studio (`4321`) atau `engine/finish.mjs`: masukkan B-roll wajah audioless ke **Replace `0.0–3.0s`**, caption per kata, hook teks atas, dan BGM.

### Langkah 6 — Paket Publikasi Multi-Platform & Monetisasi (`publish-pack.md`) ✅
**WAJIB disimpan ke `channels/solo-builder/video-<NN>-<slug>/publish-pack.md`** menggunakan heading standar yang identik dengan Daily Psychology agar **100% terbaca otomatis sebagai kartu 1-klik Copy** di modal **Publish Pack** Web App Studio:
1. `## Ringkasan Output`: file MP4, durasi, resolusi, platform, data dummy.
2. `## Facebook Reels` → `### Caption Facebook Reels`: hook 1 baris bahasa admin + 3 poin hasil + pemicu share + hashtag **masalah admin/UMKM** (JANGAN pakai `#webdev` / `#softwareengineering`!).
3. `## TikTok` → `### Caption TikTok`: super ringkas (2 kalimat + hashtag admin/UMKM/Bot WA/Excel).
4. `## Pinned Comment (FB Reels & TikTok)`: **teks murni siap 1-klik copy tanpa catatan meta/blockquote!**
   * *Untuk Video Demo (Pilar A/B):* Buka pintu **Jasa Setup UMKM/Kantor** (halus, bukan hard-sell): mis. *"Kantor atau usahamu masih rekap & simpan foto nota manual di grup WA? Komen 'MAU' atau DM aja kalau mau tanya alurnya atau dibantu bikinin versi kantormu 👇"*
   * *Untuk Video Storytelling Rabu (Pilar D):* Validasi **Produk Digital**: mis. *"Buat admin non-IT yang pengen belajar mulai bangun alat kerja sendiri pakai AI dari nol, komen 'MAU' — kalau banyak aku buatkan panduan lengkapnya 👇"*

## Status Implementasi

| Item | Status |
| :--- | :--- |
| Log episode anti-duplikat, data CSV & Bank Pilar Ide (`references/episode-log.md`) | ✅ |
| Formula `v0.4`: Mode B (3 dtk face-hook), 0 jargon, rotasi mingguan, FB + TikTok, Pinned Comment monetisasi | ✅ |
| Render clean MP4 CapCut-safe (`render.mjs`), preview keyframe + `--guides`, verifikasi FFmpeg | ✅ |
| Analisis audio / forced alignment lokal (`engine/align.py`) & Finishing (`engine/finish.mjs`) | ✅ |
| Library bersama `scenes/_lib/` (`tokens.css`, `engine.js`, `dummy-data.js`), `config.json` terpusat | ✅ |
| Web App studio lokal (`PSS-start.bat` → `http://127.0.0.1:4321`, termasuk Stock Picker terintegrasi) | ✅ |

## Evolution Log

* **v0.1–v0.3 (2026-11-19 – 2026-11-20):** Workflow awal motion-graphics HTML deterministik, tempo VO ElevenLabs, data dummy `PT. ONE PIECE INDONESIA`, anti-duplikat `episode-log.md`, `align.py`, `finish.mjs`, dan Web App Studio lokal.
* **v0.4 (2026-11-23):** **Rombakan strategis berbasis audit CSV FB Reels (21 Okt – 22 Nov 2026) untuk percepatan side income:** ubah default `face_mode` dari `A` → **`B` (3 detik face-hook di awal)**; larang jargon programmer di 5 detik pertama & hashtag; tetapkan distribusi **FB Pribadi + TikTok**; susun **rotasi mingguan** (Sabtu–Minggu topik terkuat Pilar A/B, Rabu storytelling Pilar D); wajibkan pemicu **share** & **Pinned Comment monetisasi** (Jasa Setup UMKM di video demo + cek minat Produk Digital di video Rabu).
* **v0.4.1 (2026-11-23):** Klarifikasi Mode B untuk alur **B-roll wajah audioless + VO ElevenLabs 1 kali penuh**: detik `0.0–3.0s` pada scene HTML sengaja dicadangkan untuk Slot Replace B-roll wajah di Web App Studio (`--replace 0-3=...`), dan animasi UI HTML penting dimulai di `3.0s` agar 0% footage hilang & 0 kredit VO terbuang.
* **v0.4.2 (2026-11-26):** Standarkan penomoran folder episode Solo Builder menjadi **`video-<NN>-<slug>`** (melanjutkan nomor urut `episode-log.md` mulai `video-32`) dan selaraskan seluruh identitas channel menjadi **`Solo Builder`**.
