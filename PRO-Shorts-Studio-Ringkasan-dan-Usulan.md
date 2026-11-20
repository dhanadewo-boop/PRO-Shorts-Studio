# PRO-Shorts-Studio — Ringkasan Konteks & Usulan Perbaikan

> Dibuat: 19 November 2026
> Sumber: `SKILL.md` (shorts-visual-studio v0.1) dan `production-spec.md`
> Tujuan: dokumen pegangan untuk mempelajari ulang proyek tanpa kehilangan konteks.
> Penanda: **[FILE]** = isi dari file asli. **[USULAN]** = tambahan saran, belum diterapkan.

---

## 1. Gambaran Singkat

PRO-Shorts-Studio adalah workflow produksi video vertikal (Shorts/Reels/TikTok, 9:16, 20–25 detik) yang merender motion-graphics UI secara deterministik dari HTML/CSS/SVG menjadi MP4. Tujuannya: konten ber-view tinggi untuk monetisasi cepat, sekaligus memamerkan "apa yang bisa saya bangun" (brand solo-builder, tenang dan percaya diri, *show don't tell*).

Pipeline teknis: **HTML scene → Headless Chrome (CDP WebSocket, Node.js v24) → frame ke FFmpeg lewat `image2pipe` → MP4 H.264**.

---

## 2. Ringkasan SKILL.md (v0.1 — Sementara) **[FILE]**

### 2.1 Posisi & preferensi inti
- **Durasi:** 20–25 detik maksimal.
- **Lingkup seri PRO-System:** AdminPRO, RekapPRO, PantauPRO/Desktop. **GudangPRO dikecualikan** kecuali diminta eksplisit.
- **Output visual:** selalu *clean visual only*, `1080×1920`, default 30 fps, H.264 MP4. **Tanpa hook caption/subtitle** yang di-bake, karena teks dan VO ditambahkan sendiri di CapCut.
- **Audio:** tanpa SFX. User memasang VO sendiri + BGM CapCut bernama **"Minimal Tech"**.
- **Privasi data:** wajib **100% data dummy** (nama customer, kode area, nominal, nomor invoice fiktif). Tidak boleh ada data internal asli.
- **Living document:** setiap kali preferensi berubah (audio, face-cam, pacing, caption, tooling), update SKILL.md dan catat di Evolution Log.

### 2.2 Alur 4 langkah
1. **Ide & narasi.** Mulai dari ide/episode berikutnya, konfirmasi durasi 20–25 detik, pecah jadi beat visual sekitar 3–5 detik yang menonjolkan kemampuan engineering (bukan tutorial kering).
2. **Cek opsi Face Hook/CTA (selalu ditawarkan).**
   - **Mode A:** Full faceless, 20–25 detik.
   - **Mode B:** Face Hook di awal (2–3 detik) + visual 18–21 detik.
   - **Mode C:** Face CTA di akhir (2–4 detik) + visual 18–21 detik.
   - **Mode D:** Sandwich, hook 2–3 detik + visual inti 15–18 detik + CTA 2–3 detik.
   - **Mode E:** PiP face overlay, visual penuh dengan satu sudut dikosongkan untuk bubble wajah di CapCut.
   - Untuk Mode B/C/D, durasi render disesuaikan dan agent memberi kalimat ucap untuk segmen on-camera.
3. **Build scene, QA, render.**
   - Buat `scenes/<nama>.html` yang mengekspos `window.renderFrame(t)`.
   - Safe zone: `top ≥ 250px`, `bottom ≤ 1520px`, `left/right ≥ 60px`.
   - **Gerbang QA visual wajib:** jalankan preview keyframe dulu, periksa PNG di `output/previews/`, perbaiki clipping, ruang kosong, misalignment, offset kursor, baru render penuh.
   - Render final, lalu verifikasi lewat FFmpeg: H.264 `yuv420p`, `1080×1920`, durasi sesuai.
4. **Paket pengiriman otomatis pasca-render (4 item, tanpa menunggu diminta):**
   1. Link file MP4 + spesifikasi (resolusi, fps, durasi, ukuran file).
   2. Scene Timing Guide (tabel per detik selaras beat VO dan titik potong Face Hook/CTA).
   3. Voiceover script yang bisa dicopy (plain text sesuai durasi + versi bertimestamp; cue kamera terpisah bila ada Face Hook/CTA).
   4. Publishing copy: YouTube Shorts (opsi judul, deskripsi SEO, hashtag), Instagram Reels & TikTok (caption hook-first + hashtag), dan pinned comment.

### 2.3 Evolution Log & rencana **[FILE]**
- **v0.1 (2026-11-19):** skill dibuat setelah Part 1 (`Part1_AdminPRO_Clean_9x16.mp4`).
- **Milestone berikutnya:**
  - Web App studio lokal (scrubbing timeline, kontrol render, preview sinkron VO).
  - Part 2 (RekapPRO), Part 3 (PantauPRO WA Bot), Part 4 (Desktop + klimaks 4 platform).
  - Promosikan skill ke global `~/.gemini/config/skills/` setelah workflow stabil.

---

## 3. Ringkasan production-spec.md **[FILE]**

### 3.1 Path toolchain lokal
| Item | Path |
| :--- | :--- |
| Studio root | `D:\PROYEK\PRO-Shorts-Studio\` |
| Renderer | `...\render.mjs` |
| Scenes | `...\scenes\` |
| Output | `...\output\` |
| Preview keyframe | `...\output\previews\` |
| Chrome | `C:\Program Files\Google\Chrome\Application\chrome.exe` |
| FFmpeg | `D:\PROYEK\MoneyPrinterTurbo-Test\MoneyPrinterTurbo\.venv\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe` |

### 3.2 Kanvas & safe zone (1080×1920)
- **Background:** gradient radial obsidian `#070b14 → #0e1729`, grid halus 54px, orb aurora aksen yang bergerak pelan.
- **Top safe zone `y 0–250`:** dibiarkan tenang untuk hook title CapCut dan top bar platform.
- **Hero zone `y 270–1510`, `x 70–1010` (lebar 940px):** semua kartu UI, dashboard, chart, animasi utama.
- **Bottom safe zone `y 1520–1920`:** gelap dan bersih untuk subtitle CapCut dan deskripsi platform.
- **Face PiP (Mode E):** kosongkan `x 680–1010, y 1220–1520` (atau pojok pilihan user) dari teks/angka penting.

### 3.3 Token identitas visual (turunan UI Polish Design System v2.0)
| Modul | Aksen utama | Glow/border | Surface gelap |
| :--- | :--- | :--- | :--- |
| AdminPRO (Part 1) | Cobalt `#2563EB` / `#3B82F6` | `rgba(59,130,246,0.28)` | `#0d1117` / `#161b22` / `#1c2230` |
| RekapPRO (Part 2) | Emerald `#1B8A4C` / `#22C55E` | `rgba(34,197,94,0.28)` | sama |
| PantauPRO (Part 3 & 4) | Amber `#D4620A` / `#F59E0B` (+ WA Green `#25D366` untuk UI chat) | `rgba(245,158,11,0.28)` | sama |

- **Warna status:** Paid/Matched `#4ade80`, Warning/Partial `#fbbf24`, Stop/Mismatch/Error `#f87171` (`#ef4444`).
- **Tipografi:** Inter (fallback Segoe UI) untuk UI; JetBrains Mono (fallback Consolas) untuk angka, mata uang, ID, kode, log, dengan `font-variant-numeric: tabular-nums`.

### 3.4 Aturan animasi deterministik
- Tiap scene wajib mengekspos `window.renderFrame(t)` dengan `t` = detik (float) dari `0.0` sampai `duration`.
- **Dilarang** CSS `@keyframes` atau `requestAnimationFrame` untuk gerak yang direkam. Semua transform, counter, clip-path, stroke SVG, koordinat kursor, dan opacity dihitung matematis dari `t`.
- Koordinat klik kursor selalu diverifikasi visual di preview agar jatuh tepat di tengah tombol/input.

### 3.5 Perintah CLI
- **Preview keyframe:**
  `node "d:\PROYEK\PRO-Shorts-Studio\render.mjs" --scene "<path scene>" --preview --preview-times 1.0,4.5,9.0,14.5,20.0`
- **Render MP4 penuh:**
  `node "...\render.mjs" --scene "<path scene>" --fps 30 --duration 23.0 --out "...\output\Part2_RekapPRO_Clean_9x16.mp4"`
- **Verifikasi stream:**
  `& "<ffmpeg.exe>" -i "<file.mp4>" 2>&1 | Select-String "Duration|Stream"`

---

## 4. Inkonsistensi & Celah yang Ditemukan **[USULAN]**

| # | Temuan | Saran |
| :--- | :--- | :--- |
| 1 | Margin kiri/kanan: SKILL.md `≥ 60px`, spec hero `x 70–1010` (margin 70px). | Seragamkan satu angka; bedakan label "safe zone" dan "hero zone". |
| 2 | Atas/bawah: SKILL `250/1520` vs hero spec `270/1510`. | Tulis keduanya dengan label jelas: safe zone (`250/1520`) dan hero zone (`270/1510`). |
| 3 | Tombol platform di sisi kanan (like/komentar/share) belum dipertimbangkan. Biasanya menutup sekitar 120–140px di kanan mulai sekitar `y≈1000`; angka pasti beda per platform. | Cek dengan overlay. Untuk teks/angka penting di bawah `y≈1000`, batasi `x ≤ ~930`. |
| 4 | Path FFmpeg menumpang di `.venv` proyek MoneyPrinterTurbo, rapuh bila proyek itu dipindah/dihapus. | Salin binary ke `PRO-Shorts-Studio\tools\` atau pindahkan semua path ke `config.json`. |
| 5 | SKILL.md merujuk `./references/production-spec.md`. | Pastikan file spec benar-benar ada di folder `references/`. |
| 6 | Step 2 (tanya Mode A–E) selalu ditanyakan, memperlambat. | Simpan default per seri (mis. Mode A); tanya hanya jika user tidak menyebut mode, cukup satu baris. |

---

## 5. Usulan Perbaikan Teknis **[USULAN]**

### 5.1 Satu sumber kebenaran untuk timing
Definisikan beat sebagai data di tiap scene, misalnya `[{id, start, end}]`. Dari data itu `render.mjs` dapat menghasilkan otomatis:
- tabel Scene Timing Guide untuk Step 4,
- waktu preview (awal, tengah, akhir tiap beat), menggantikan angka manual `1.0,4.5,9.0,...`.

Hasilnya tabel timing tidak pernah berbeda dari video.

### 5.2 Library bersama `scenes/_lib/`
- `tokens.css`: warna, font, dan token dari spec §3.
- `engine.js`: easing, lerp, clamp, counter angka, typewriter, jalur kursor, helper `seq()`.
- `dummy-data.js`: data dummy terpusat.

Tanpa ini, Part 2–4 akan menyalin kode Part 1 dan perlahan tidak konsisten.

### 5.3 Determinisme yang lebih ketat (tambahan untuk spec §4)
- Larang `Math.random()` dan `Date.now()`; pakai PRNG ber-seed.
- Tanam font lewat `@font-face` lokal dan tunggu `document.fonts.ready` sebelum frame pertama (agar Inter tidak jatuh ke Segoe UI di frame awal).
- Buat orb aurora periodik supaya akhir video nyambung ke awal (loop-friendly, berpotensi menaikkan watch time).

### 5.4 Mengatasi banding pada gradient gelap
Gradient `#070b14 → #0e1729` hampir pasti menghasilkan banding setelah H.264 8-bit dan kompresi ulang platform.
- Tambahkan grain/dither halus yang deterministik.
- Encode dengan: `-crf 16-18 -preset slow -pix_fmt yuv420p -movflags +faststart`.

### 5.5 QA otomatis (melengkapi QA visual)
- Flag `--guides`: gambar overlay safe zone di PNG preview.
- Scene mengekspos `window.__targets = {btnSave: rect, ...}`; renderer memeriksa kursor saat klik berada di dalam target (toleransi sekitar 6px). Ini menggantikan inspeksi mata untuk "kursor dead-center".
- Lint safe zone: elemen bertanda `.hero` yang keluar zona memunculkan peringatan.

### 5.6 Wrapper perintah
Bungkus CLI panjang jadi `npm run preview -- part2` dan `npm run render -- part2`, dengan semua path di `config.json`.

---

## 6. Usulan Perbaikan Alur Kerja **[USULAN]**

- **Verifikasi privasi dummy data:** skrip kecil yang memindai scene terhadap blocklist nama/angka asli (file lokal, tidak di-commit) sebelum render. Aturan "100% dummy" jadi terverifikasi, bukan hanya niat.
- **Kalibrasi VO:** patokan kasar sekitar 2,3–2,8 kata/detik untuk bahasa Indonesia, jadi video 23 detik sekitar 55–65 kata. Ini perkiraan; sesuaikan dengan hasil VO aslimu.
- **Hook di 1 detik pertama:** wajibkan gerakan/perubahan visual jelas sebelum detik 1. Frame terakhir meninggalkan "pintu" ke Part berikutnya, selaras dengan pinned comment di Step 4.
- **Hook & CTA di paket Step 4:** sebutkan siapa yang membangun dan apa yang bisa ditawarkan. Bila nanti dipakai untuk Page jasa, tambahkan satu baris CTA tetap per platform.

---

## 7. Urutan Eksekusi yang Disarankan **[USULAN]**

1. Buat `_lib/` (tokens, engine, dummy-data) dan refactor Part 1 ke sana.
2. Tambahkan `--guides`, `__targets`, dan font-ready ke `render.mjs`.
3. Seragamkan angka safe zone di kedua file, naikkan SKILL ke **v0.2**, catat di Evolution Log.
4. Produksi **Part 2 (RekapPRO)** dengan toolchain baru.
5. Lanjut Part 3 (PantauPRO WA Bot) dan Part 4 (Desktop + klimaks 4 platform).
6. Setelah stabil, promosikan skill ke global dan pertimbangkan Web App studio.

---

## 8. Status & Keputusan Terbuka

- **Status saat ini:** Part 1 (AdminPRO) sudah dirender. Belum ada usulan di dokumen ini yang diterapkan ke file asli.
- **Belum diputuskan:**
  - Apakah semua usulan §5–§6 diambil, atau hanya sebagian.
  - Angka safe zone final (satu angka untuk margin kiri/kanan, atas/bawah).
  - Mode face-cam default untuk seri PRO-System.
  - Apakah revisi lengkap SKILL.md v0.2 dan production-spec.md dibuat lebih dulu, atau rancangan `engine.js` dan perubahan `render.mjs` dulu.
