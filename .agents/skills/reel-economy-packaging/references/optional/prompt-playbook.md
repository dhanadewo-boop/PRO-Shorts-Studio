# Prompt Playbook — Base Plate 16:9 Tanpa Teks (`ASUMSI KHAS CHANNEL`)

> Diperbarui: **2026-12-16** (`v0.1.0`)
> **Label Seluruh Dokumen:** **`ASUMSI KHAS CHANNEL`** — keputusan gaya dan alur kerja khusus Reel Economy yang belum diuji secara komparatif, dirancang untuk mengurangi risiko teks, font, dan wajah janggal dari image generator.

---

## 1. Pilihan Sumber Base Plate (Lapis 1 — `0% Teks`)

1. **Jalur A — Foto Arsip Nyata (Prioritas untuk tokoh/peristiwa sejarah nyata):**
   * Cari foto domain publik / CC (Library of Congress, National Archives, Wikimedia Commons) beresolusi lebar (`≥ 1280px`).
   * Hindari foto ber-watermark, terlalu buram, atau kerumunan datar tanpa 1 titik fokus jelas.
   * Olah kontras, vignette gelap di sisi kanan, dan warna aksen langsung di HTML/CSS (Lapis 2).
2. **Jalur B — Generate Base Plate via Subagent `image-generator` (Nano Banana):**
   * Gunakan ketika foto arsip yang tajam/spesifik tidak tersedia atau konsep membutuhkan objek/still-life taktil.
   * **Aturan keras jalur B:** Prompt **hanya** meminta gambar dasar `16:9` tanpa teks, tanpa huruf, dan tanpa angka sama sekali. Seluruh teks, lingkaran penanda, dan gradient penyeimbang dikerjakan di HTML/CSS (Lapis 2).

---

## 2. Formula Prompt 5 Blok (`ASUMSI KHAS CHANNEL`)

Gunakan kerangka 5 blok berikut saat memberi brief ke subagent `image-generator`:

```text
[1. MEDIUM FOTOGRAFI / ARSIP FISIK]
Editorial documentary still-life photograph / archival press photograph on 35mm film (natural film grain, tactile paper and surface texture, authentic optical depth of field, natural material and skin imperfections).

[2. SATU TITIK FOKUS DI SISI KIRI (~55%)]
Positioned cleanly in the left half of a 16:9 frame: <deskripsikan 1 subjek tunggal, objek taktil, atau ekspresi wajah manusia yang relevan dengan topik episode>.

[3. RUANG NEGATIF GELAP DI SISI KANAN (~45%)]
The right 45% of the frame fades cleanly into deep dark shadow and empty negative space with minimal background clutter, reserved for separate HTML typography.

[4. PENCAHAYAAN & PALET TERBATAS]
Single-source dramatic overhead tungsten lighting with clear edge separation from the dark background, high tonal contrast, restrained desaturated archival palette with at most one subtle accent color (deep crimson or warm amber).

[5. BATASAN NEGATIF (ZERO-TEXT & ANTI-JANGGAL)]
Strictly NO text, NO letters, NO numbers, NO captions, NO watermarks, NO logos, NO floating stock charts, NO neon glow, NO glossy CGI look, NO overly smooth synthetic skin, NO extra distorted hands or fingers.
```

---

## 3. Hindari Pola Umum Penyebab Visual Janggal (`ASUMSI KHAS CHANNEL`)

* **Jangan memasukkan kata kunci gaya CGI/game** seperti `8k`, `octane render`, `unreal engine`, `hyperrealistic digital art`, atau `glowing neon`, karena cenderung menghasilkan permukaan plastik yang kontras dengan nuansa dokumenter arsip.
* **Jangan menaruh lebih dari 1 subjek utama** atau detail-detail kecil di seluruh bingkai; detail mikro hilang saat thumbnail diperkecil ke `168×94px`.
* **Jangan menyuruh image generator menuliskan judul atau angka** — jika muncul artefak huruf di latar (mis. tulisan melengkung di koran/kertas), lakukan regenerate atau potong/gelapkan di HTML sebelum lanjut.
* **Sisakan ruang aman pojok kanan bawah** agar tidak ada bagian subjek penting yang tertutup badge durasi YouTube (`PRAKTIK UMUM`).

---

## 4. Komposisi Lapis 2 — HTML/CSS + `tools/html-shot.mjs` (`ASUMSI KHAS CHANNEL`)

* Buat kanvas tepat `1280×720` (`overflow: hidden`) dan muat font tebal lokal (`fonts/Anton-Regular.ttf` atau `fonts/Oswald-Bold.ttf`).
* Tambahkan gradient gelap linear di sisi teks (kanan) agar teks putih/merah/kuning memiliki kontras tinggi.
* Batasi teks thumbnail maksimal **3–4 kata** yang melengkapi judul tanpa mengulang kata yang sama (`PRAKTIK UMUM`).
* Render gambar final lewat `tools/html-shot.mjs`:
  ```powershell
  node tools/html-shot.mjs --in "<path-ke-thumb.html>" --out "<path-ke-thumb.png>" --w 1280 --h 720
  ```
  *(Konversi ke JPG `< 2 MB` bila ukuran PNG besar, lalu jalankan `tools/ctr-sim.mjs` untuk pengecekan ukuran kecil.)*
