---
name: shorts-visual-studio
description: >-
  Workflow produksi video pendek vertikal (Facebook Reels, 9:16) khusus channel
  Solo Builder (Dhana) v0.6.3: Tutorial Admin Kantor Praktis (Excel, Word,
  PowerPoint/PPT, & PDF) 100% Motion Graphic HTML Full-Screen Office 9:16
  deterministik (0% kamera HP, 0% OBS), dengan standar Zero-Skip Beginner-Proof
  (tampilan menu dropdown & flyout asli Office, 3 Gerbang ACC Hard Stop), VO
  pemandu + Banner Instruksi Langkah + Auto-SFX Visual, file latihan asli gratis
  auto-sync ke GDrive (share per-file -> Lynk.id), dan auto-push Publish Pack
  ke Notion HP. Gunakan saat user ingin brainstorm, merancang, atau merender
  video pendek di D:\PROYEK\PRO-Shorts-Studio.
---

# Shorts Visual Studio — Living Workflow (`v0.6.4` — Word-First Rebalance, Zero-Skip Beginner-Proof & Ketat ≤26 Detik)

> **Status:** Aktif `v0.6.4` (4 Des 2026 — Rebalance Pilar **Microsoft Word 40%** setelah `V43` Word tembus **8.569 views** vs Excel `~200 views`). **Fokus 100% berbagi ilmu admin kantoran tradisional (Word, PDF, PPT, Excel) di Facebook Reels** dengan standar **Zero-Skip Beginner-Proof**: setiap langkah menu (Ribbon → Dropdown Level 1 → Flyout Level 2 → Dialog → OK) **wajib tampil utuh mirip aplikasi Office asli** agar pemula tidak bingung saat praktik. Seluruh produksi dijaga oleh **3 Gerbang ACC (Hard Stop)** dengan kendali penuh di tangan user, plus **Auto-Sync GDrive (`G:\My Drive\File Latihan Admin - Dhana\`) → Lynk.id → Notion HP**. Evaluasi **Senin, 14 Des 2026**.
> **Penanda status:** ✅ = sudah berjalan sekarang (CLI + Web App lokal `PSS-start.bat`). 🛠 = rencana, belum diimplementasi.

## Aturan Dokumen Hidup

1. **Pembagian file (stabil vs sering berubah):**
   * `SKILL.md` (ini): arah channel `v0.6.2`, 4 Pilar Aplikasi Kantor, standar Zero-Skip & Akurasi Menu Office Asli, 3 Gerbang ACC, dan sistem file latihan gratis.
   * `references/production-spec.md`: angka, path, token warna Light Mode Office, dan perintah CLI.
   * `references/series-<nama>.md`: arsip aturan khusus seri lama (mis. PRO-System).
   * `references/episode-log.md`: log episode tayang + pola performa CSV + bank ide tutorial **Excel, Word, PPT, & PDF** anti-duplikat.
2. **Satu fakta, satu tempat.** Angka (safe zone, warna, path, data dummy) hanya ditulis di spec.
3. **Git dari hari pertama.** Satu commit per perubahan, tag versi skill bila ada perubahan aturan besar.
4. **Aturan yang tidak berlaku lagi dihapus** dari badan dokumen, bukan ditumpuk.

## Posisi, Audiens & Prinsip Inti (`v0.6.2`)

* **Identitas & Positioning Channel (Pola Tangga 90/10 — Word-First):** **Dhana · Admin 14 Tahun & Solo Builder** — *"Bantu kerjaan admin kantor makin satset: mulai dari trik praktis Word, PDF, PPT & Excel sampai bangun sistem otomasi sendiri."*
  * **90% — Tutorial Admin Lintas Aplikasi Prioritas Word (`Word 40% · PDF & Word-PDF 20% · PPT 15% · Excel 15%`):** Mesin *reach, Save, Share, & Trust* lewat solusi masalah meja kerja nyata + file latihan gratis di `lynk.id/dhana_mulya`.
  * **10% (disisipkan natural) — `Solo Builder` (*Versi Naik Kelas / Behind the Scenes*):** Pembeda utama (*unfair advantage*) & pintu authority/jasa UMKM — menunjukkan bahwa Dhana bukan sekadar guru rumus, tapi admin 14 tahun yang beneran membangun sistem otomasi sendiri (`PRO-System` / Bot WA) untuk skala kerja yang sudah tak cukup ditangani manual.
* **Tujuan Utama Fase Ini (Pertumbuhan Organik & Trust):**
  * **Fokus berbagi ilmu, bukan hard-sell.** Mesin pertumbuhan utama adalah **Save, Share ke rekan kantor, dan Komen `"MAU"`**.
  * **Folder File Latihan Gratis Terpusat (`channels/solo-builder/_shared-files/` → Auto-Sync ke `G:\My Drive\File Latihan Admin - Dhana\`):** Setiap episode tutorial **WAJIB** menghasilkan file asli siap praktik (`.xlsx` dengan 3 tab `Latihan | Jawaban | Langkah`, `.docx`, `.pptx`, atau `.pdf`) di `_shared-files/` lalu **otomatis disalin** ke `G:\My Drive\File Latihan Admin - Dhana\` (`config.json` → `paths.soloBuilderSharedDriveDir`, folder tetap **`Restricted`**, **share per-file** dengan izin **`Anyone with the link = Viewer`** → dikonversi ke link Direct Download → dipasang di `lynk.id/dhana_mulya`).
* **Audiens Inti:** **Admin kantoran, staf HR/keuangan/gudang, pemula Excel/Office, mahasiswa/pencari kerja admin, dan staf operasional** — **BUKAN programmer**.
* **Aturan Bahasa & Tanda Baca Script VO Wajib:**
  * User bekerja menggunakan **PC kantor** — **DILARANG** menyebut kata *"laptop"* di script maupun caption (selalu sebut **PC kantor / komputer / Excel / Word**).
  * **0 Jargon Developer:** Gunakan bahasa kerja kantor sehari-hari.
  * **Tanda Baca Ramah Intonasi VO:** Beri koma, titik, atau elipsis (`...`) yang alami pada setiap jeda argumen rumus, perpindahan menu, dan CTA (mis. *"komen MAU, kalau butuh file latihannya!"*) agar nada Mahaputra tenang, tidak terburu-buru, dan mudah diikuti pemula.
* **Keunggulan VO Pemandu + Banner Instruksi + Opsi Audio Trending FB:**
  * **VO ElevenLabs (`Mahaputra`) + Auto-SFX Visual TETAP DIPERTAHANKAN** sebagai keunggulan pembeda, dipadukan dengan **Banner Instruksi Langkah** (sehingga tetap 100% jelas meski ditonton *mute* di kantor).
  * **Audio Trending FB Aman Hak Cipta:** Output utama boleh **`NoBGM`** (`VO + Auto-SFX` bersih `-14 LUFS`) agar user bisa menambahkan Audio Trending bawaan FB Reels di volume `6–10%` saat upload (plus opsi cadangan **`WithBGM`** `minimal tech.MP3`).
* **Platform Aktif:** **Facebook Reels (`FB Pribadi Dhana`)** — fokus 100% di 1 platform dulu (TikTok ditunda sampai user siap).
* **Standar Penomoran Folder Episode:** **`channels/solo-builder/video-<NN>-<slug>/`** (melanjutkan `episode-log.md`).
* **Aturan Frekuensi Keras (Anti-Kanibalisasi):** Maksimal **1 video per hari** (rekomendasi sehat: **4–5×/minggu** atau 1×/hari bila kualitas tetap terjaga). **DILARANG KERAS upload 2× dalam 1 hari.**
* **Durasi Target & Aturan 1 Reel = 1 Trik (Audit V42 — 3 Des 2026):** **WAJIB 20–26 detik** (batas keras **≤ 30 detik**). **1 Reel = 1 Trik / 1 Fitur Inti** — dilarang menggabungkan 2 fitur sekaligus (mis. `=IF` + `Conditional Formatting`) dalam 1 video; pecah jadi 2 episode terpisah agar tetap *Zero-Skip Beginner-Proof* tanpa membunuh retensi. *(Data V42: AVD 5,94s rekor tertinggi channel, tapi durasi 40s menjatuhkan retensi ke 14,9%.)*
* **0% Beban Footage (100% Motion Graphic HTML):** Tidak perlu kamera HP dan tidak perlu OBS (B-Roll `0–3s` bersifat opsional sesuai keinginan user per episode).
* **Data Privasi:** 100% data dummy merujuk ke **`PT. ONE PIECE INDONESIA`** (`production-spec.md` §3.5) atau nama/angka fiktif umum.

## Aturan Keras "Zero-Skip & Akurasi Menu Office Asli" (`v0.6.2`)

1. **0% Langkah Terlewati (*Beginner-Proof Rule*):**
   * Setiap aksi menu **WAJIB** ditunjukkan dan dijelaskan berurutan penuh dari **Tab Ribbon → Tombol → Dropdown Level 1 → Flyout Sub-Menu Level 2 → Dialog Popup → Tombol OK**.
   * *Contoh Wajib:* **`Home → Conditional Formatting → Highlight Cells Rules → Equal To... → ketik RESTOCK! → klik OK`**.
   * **DILARANG** melompati sub-menu (mis. langsung memunculkan dialog `Equal To` tanpa menampilkan Dropdown `Conditional Formatting` & Flyout `Highlight Cells Rules`), dan **DILARANG** mengganti jalur menu visual dengan shortcut 5 tombol rumit (seperti `Alt + H + L + H + E`) yang membingungkan pemula.
2. **Tampilan Menu Library (`scenes/_lib/office/`) Wajib Mirip Aplikasi Asli:**
   * Setiap menu Dropdown Level 1 & Flyout Level 2 di `scenes/_lib/office/office-menus.js` wajib memuat daftar item, urutan, ikon, dan garis pemisah asli Microsoft Office (mis. `Highlight Cells Rules ▸`, `Top/Bottom Rules ▸`, `Data Bars ▸`, `Color Scales ▸`, `Icon Sets ▸`, `New Rule...`, `Clear Rules ▸`, `Manage Rules...`) agar layar terasa 100% familier saat penonton membuka PC kantornya.
   * **Bentuk Kursor Akurat:** Gunakan kursor **Cross (`╋`)** saat berada di dalam sel/grid Excel, dan ubah otomatis menjadi kursor **Panah (`↖`)** saat mengarah ke Ribbon, Dropdown Menu, Flyout, atau Dialog Popup.
   * **Akurasi Target Klik:** Koordinat klik kursor + lingkaran kuning wajib tepat di tengah tombol/menu target (terverifikasi visual di preview GATE 2 — dilarang meleset ke tombol sebelah seperti `Cancel`).

## 4+1 Pilar Konten (`v0.6.4` — Rebalance Word-First Pasca Bukti V43 `8.569 views`)

| Pilar | Porsi | Fokus Topik & Jenis File Output (`_shared-files/`) | Fungsi Pertumbuhan |
| :--- | :---: | :--- | :--- |
| **1. Microsoft Word (Surat, Laporan & Dokumen Kantor) ⭐ PILAR UTAMA** | **40%** *(2–3×/mgg)* | Titik dua (`:`) lurus pakai Ruler Tab Stop, Bersihkan kotak abu-abu tanda tangan foto (`Set Transparent Color`), Titik-titik formulir lurus (`Tab Leader`), Header tabel otomatis halaman 2 (`Repeat Header Rows`), Garis ganda kop surat, Mail Merge 100 surat dari Excel, Daftar Isi otomatis, Nomor halaman beda (Romawi + Angka). Output: **`.docx`**. | **Mesin Utama Reach, Save & Share (Blue Ocean di FB Reels — audiens luas: admin, HRD, guru, PNS, mahasiswa)** |
| **2. PDF & Word-to-PDF (Kerjaan Arsip & Dokumen Resmi)** | **20%** | Ambil tabel dari PDF masuk Excel (`Data → Get Data → From PDF`), Save Word/Excel ke PDF rapi tanpa format geser + proteksi password, Print Excel lebar biar tidak terpotong ke PDF, Gabung/rapikan lampiran PDF kantor. Output: **`.pdf` / `.docx` / `.xlsx`**. | **Masalah harian lintas aplikasi semua karyawan (persaingan tipis)** |
| **3. Microsoft PowerPoint / PPT (Laporan ke Bos/Meeting)** | **15%** | Ratakan kotak slide rapi 2 klik (`Arrange → Align`), Grafik Excel nyambung otomatis ke PPT (`Paste Link`), Transisi Morph profesional, Rapikan foto/ikon slide instan. Output: **`.pptx`**. | **Diferensiasi & Efek "Wah, Keren!"** |
| **4. Microsoft Excel (Khusus Trik Unik / Jarang Dibahas)** | **15%** | *Selektif (hindari topik Excel dasar yang sudah Red Ocean):* fokus hanya trik spesifik yang jarang dibahas & punya visual *Before→After* instan (Dropdown anti-typo, Hapus baris kosong, Print pas 1 halaman, Cek data ganda 2 laporan, Jadwal shift otomatis). Output: **`.xlsx` (3 tab: `Latihan \| Jawaban \| Langkah`)**. | **Pelengkap & pemicu komen `"MAU"` / `"LATIHAN"`** |
| **5. `Solo Builder` — Versi Naik Kelas / *Behind the Scenes*** | **10%** | Disisipkan natural sebagai kelanjutan tutorial (*"Kalau data sudah ribuan & bos minta cek via WA, ini versi sistem otomatis yang aku bangun sendiri..."*) + storytelling jujur admin non-IT bangun alat kerja. | **Pembeda Utama (*Unfair Advantage*), Trust & Pintu Jasa UMKM** |

## Standar Visual Full-Screen Office `9:16` (`scenes/_lib/office/`)

1. **Full-Screen Edge-to-Edge Office UI:** Excel (`#107C41`, tab `Latihan | Jawaban | Langkah`), Word (`#185ABD`, Ruler Tab Stop & kertas A4), PowerPoint (`#C43E1C`, Slide Strip & Smart Guides), PDF (`#DC2626`).
2. **Menu Bertingkat Asli (`office-menus.js`):** Cascading Dropdown Level 1 + Flyout Level 2 + Dialog Popup asli Office.
3. **Auto-Zoom + Auto-SFX Visual (`office-core.js`):** Kamera zoom halus ke sel/menu yang aktif, Banner Instruksi Langkah diam di zona aman bawah, dan seluruh aksi visual (klik, ketukan ketik, Enter, drag, buka menu, sukses) otomatis terekspor ke `<video>.sfx.json` oleh `render.mjs` dan otomatis dimuat oleh `finish.mjs`.
4. **Urutan Cerita "Result / Before→After Instan (0–3s) → Langkah Detail Tanpa Lompat → Live Proof → CTA Save & Komen MAU":** Hook Overlay teks besar di `project.json` **WAJIB terisi** (dilarang `"hook": ""`) dan perubahan visual *Before → After* wajib sudah terlihat sebelum detik `3.0`.

## Alur Produksi (`v0.6.2`) — WAJIB 3 GERBANG ACC USER (HARD STOP)

> **ATURAN KERAS KONTROL PENUH DI TANGAN USER:** Agent **DILARANG** menjalankan produksi E2E secara sepihak dari awal sampai akhir tanpa berhenti. Meskipun user berkata *"gas"* atau *"coba e2e"*, agent **WAJIB BERHENTI** di 3 gerbang ACC berikut:
> - **GATE 1 (STOP sebelum VO & sebelum bangun scene):** Tampilkan Topik + **Tabel Jalur Klik Asli (*Exact Office Click Path*)** + **Script VO lengkap** (dengan tanda baca jeda) + **Peta Banner Instruksi** + Rencana File Latihan. **DILARANG** menjalankan `gen-short-vo.mjs --run` (memakai kredit ElevenLabs) sebelum user membalas ACC!
> - **GATE 2 (STOP sebelum Render MP4 penuh):** Setelah VO selesai & scene HTML dibuat, render dan tampilkan **preview keyframe PNG** yang **WAJIB menyertakan screenshot setiap Dropdown Level 1, Flyout Level 2, Dialog Popup, Zoom-In rumus, dan posisi klik kursor**. **DILARANG** render Clean MP4 / Final MP4 sebelum user menyetujui visualnya (kecuali user eksplisit meminta skip preview).
> - **GATE 3 (STOP sebelum Final Publish Pack & Push Notion HP):** Tunggu user cek video final + kirim link share GDrive & link Lynk.id, baru finalisasi `publish-pack.md` dan push kartu 1-tap Copy ke Notion HP.

### Langkah 1 — Ide, Anti-Duplikat & Gerbang ACC #1 (GATE 1 🛑)
1. Baca `references/episode-log.md` & live-scan `scenes/` dan `channels/solo-builder/`.
2. Susun dan kirim ke user untuk ACC:
   * Topik & Pilar (Excel/Word/PPT/PDF)
   * **Rekomendasi B-Roll Personal Branding Dhana (WAJIB ditawarkan di setiap GATE 1):** sampaikan secara eksplisit apakah episode ini lebih cocok pakai B-Roll di **Awal (`0–3s` POV Hook)**, di **Akhir (`CTA` ajakan Save & komen `"MAU"` — paling ringan & kuat untuk branding tutorial)**, atau **Tanpa B-Roll**, beserta alasannya agar audiens selalu mengenal wajah/sosok Dhana.
   * **Tabel Jalur Klik Asli (*Exact Office Click Path*)** — pastikan 0% sub-menu terlewati
   * **Script VO 1 paragraf** (cek tanda baca jeda & bebas kata *"laptop"*)
   * **Peta Banner Instruksi Langkah** & rencana file latihan `_shared-files/`
3. **STOP — tunggu ACC user** sebelum mencatat `episode-log.md` dan masuk Langkah 2–3.

### Langkah 2 — Buat File Latihan Asli (`_shared-files/` → Auto-Sync GDrive) + Cover Produk Lynk.id + Draf `publish-pack.md` ✅
*(Langsung dikerjakan sekaligus tepat setelah GATE 1 ACC agar user bisa langsung buat blok Lynk.id secara paralel tanpa tunggu render selesai!)*
1. Generate file latihan asli (`.xlsx` 3-tab `Latihan | Jawaban | Langkah`, `.docx`, `.pptx`, atau `.pdf`) ke:
   * Lokal: **`channels/solo-builder/_shared-files/video-<NN>_<Nama_File>.<ext>`**
   * Auto-Sync Google Drive: otomatis disalin ke **`G:\My Drive\File Latihan Admin - Dhana\`** (`config.json` → `paths.soloBuilderSharedDriveDir`, folder tetap `Restricted`).
2. Generate **Cover Produk Lynk.id (`1280×720`)** ke `channels/solo-builder/_brand/video-<NN>-product-cover.png`.
3. **Langsung buat draf `channels/solo-builder/video-<NN>-<slug>/publish-pack.md`** berisi **Judul Produk, Deskripsi Produk, Path Cover, Caption FB, Pinned Comment (tanpa link), Balasan Publik, & template Pesan DM** (dengan placeholder `[MENUNGGU LINK SHARE GDRIVE]` & `[MENUNGGU LINK LYNK.ID]`) sehingga **sejak Langkah 2** kartu **Paket GDrive & Lynk.id (0× Bolak-Balik)** di tab `Publish Pack` Studio sudah langsung terisi dan bisa dikerjakan user sambil menunggu VO/render!

### Langkah 3 — Generate VO ElevenLabs & Forced Alignment (`tools/gen-short-vo.mjs`) ✅
*(Hanya dijalankan setelah GATE 1 di-ACC user!)*
* Jalankan `node tools/gen-short-vo.mjs --ep channels/solo-builder/video-<NN>-<slug> --speed 1.04 --run` → otomatis generate VO `Mahaputra`, potong hening, jalankan `engine/align.py` → `words.json`.
* **GUARD GAGAL API ELEVENLABS (WAJIB STOP):** Jika panggilan ElevenLabs gagal pada akun default channel (`HTTP 402` / kuota habis / error API), agent **DILARANG** pindah ke `--account` lain secara sepihak — **WAJIB STOP dan tanyakan ke user apakah ingin generate VO secara manual** (lalu setelah file MP3 manual ditaruh di `assets/`, cukup jalankan `--trim-only --run` untuk potong hening + alignment `words.json`).

### Langkah 4 — Scene HTML Full-Screen Office + Preview Menu Asli (GATE 2 🛑)
1. Bangun `scenes/<slug>.html` memakai `scenes/_lib/office/` (termasuk `office-menus.js` untuk menu bertingkat asli + pergantian kursor Cross `╋` ↔ Panah `↖`), sinkronkan seluruh aksi & Auto-SFX ke `words.json`.
2. Render `--preview --guides` di titik-titik kunci (WAJIB termasuk **Dropdown Level 1, Flyout Level 2, Dialog Popup, Zoom-In rumus, dan posisi klik tombol OK**), pastikan `0 QA warnings`, lalu **tampilkan preview PNG ke user dan STOP untuk ACC GATE 2** sebelum render MP4 penuh!

### Langkah 5 — Render Clean MP4 + Finishing Final MP4 (`render.mjs` & `finish.mjs`) ✅
*(Hanya dijalankan setelah GATE 2 di-ACC user!)*
1. Render Clean MP4 (`render.mjs`) → otomatis mengekspor `<video>.sfx.json`.
2. Jalankan `engine/finish.mjs` (otomatis memuat `.sfx.json`, `-14 LUFS`) menghasilkan `Final_NoBGM_9x16.mp4` (siap Audio Trending FB `6–10%`) dan/atau `Final_WithBGM_9x16.mp4`.

### Langkah 6 — Link GDrive → Lynk.id (0× Bolak-Balik di Studio) → Publish Pack & Auto-Push Notion HP (GATE 3 🛑)
1. **Di tab `Publish Pack` Web App Studio (`PSS-start.bat`) — 0× Bolak-Balik:**
   * User klik kanan file di `G:\My Drive\File Latihan Admin - Dhana\` → *Share (`Anyone with the link = Viewer`)* → paste link ke kotak **1. GDrive → Auto Direct Download** di tab `Publish Pack` Studio → klik **Copy Direct Link**.
   * User klik 1-tap Copy **Judul Produk**, **Deskripsi Produk**, & **Cover** di kotak **2. Bahan Add Block Lynk.id** → buat produk gratis di `lynk.id/dhana_mulya`.
   * User paste link produk final `lynk.id/dhana_mulya/...` ke kotak **3.** lalu klik **Simpan ke Publish Pack** (otomatis memperbarui `publish-pack.md` termasuk blok Pesan DM), lalu cukup bilang **`"push notion"`** ke agent! *(User juga tetap boleh mengirim link langsung lewat chat bila mau.)*
3. **Standar Funnel Komentar → DM FB Reels (WAJIB — DILARANG menaruh link `lynk.id` di Pinned Comment maupun Balasan Publik Komentar!):**
   * **Caption FB Reels Singkat (3 Paragraf Pendek — JANGAN bocorkan langkah rumus di caption):**
     * **Baris 1 (WAJIB Hook Pain-Point / Hasil Nyata):** 1 kalimat singkat masalah meja kerja + hasil instan yang langsung terbaca di feed FB (dilarang membuka baris ke-1 dengan *"Ketik MAU/TEMPLATE..."* agar tidak terasa seperti iklan/bot).
     * **Baris 2 (CTA File Latihan):** Ajakan komen kata kunci pemicu — variasikan antar episode antara **`"MAU"`**, **`"LATIHAN"`**, atau **`"TEMPLATE"`** (harus selaras dengan CTA video & Pinned Comment).
     * **Baris 3:** CTA Follow singkat + maksimal 5 hashtag inti.
   * **Pinned Comment FB Reels (TANPA LINK):** Hanya berisi ajakan komen kata kunci pemicu (`"MAU"` / `"LATIHAN"` / `"TEMPLATE"`) supaya file dikirim lewat DM + pancingan request topik.
   * **Balasan Publik Komentar (TANPA LINK):** Saat penonton mulai komen, balas publik secara singkat & natural — misal `"Silakan kak, file sudah saya kirim lewat DM ya! 🙌"` atau `"Paket filenya sudah dikirim ke DM ya kak! 🙌"` (menjaga engagement & aman dari filter spam FB).
   * **Pesan DM (BERISI LINK `lynk.id/dhana_mulya/...` — Template Seragam Semua Episode, hanya link yang berbeda):**
     ```text
     Halo kak! 👋 Ini ya link file latihan & template-nya:

     <LINK_LYNK_ID>

     File ini 100% gratis kak, cukup isi angka 0 di kolom harga untuk langsung download.

     Kalau dirasa bermanfaat dan berkenan, boleh juga isi seikhlasnya untuk traktir kopi biar makin semangat bikin tutorial gratis lainnya ☕🙏

     Semoga makin bantu kerjaan di PC kantor ya kak! 🙌
     ```
4. Agent simpan link permanen & 4 blok siap salin (Caption, Pinned Comment tanpa link, Balasan Publik tanpa link, Pesan DM berisi link `lynk.id`) ke `channels/solo-builder/video-<NN>-<slug>/publish-pack.md` **dan otomatis menambahkan 1 kartu toggle 1-tap Copy paling atas** di halaman Notion HP `4295466f-b5d4-8177-9416-e96f710fc994` (`https://app.notion.com/p/4295466fb5d481779416e96f710fc994`).

## Status Implementasi

| Item | Status |
| :--- | :--- |
| Log episode anti-duplikat & Bank Ide Excel/Word/PPT/PDF (`references/episode-log.md`) | ✅ |
| Folder File Latihan Gratis + Auto-Sync GDrive (`G:\My Drive\File Latihan Admin - Dhana\`) | ✅ |
| Generator VO + Trim Silence + Alignment otomatis (`tools/gen-short-vo.mjs`) | ✅ |
| Render clean MP4 CapCut-safe (`render.mjs`), Auto-SFX `.sfx.json`, Finishing (`finish.mjs`) | ✅ |
| Library Full-Screen Office 9:16 (`office-base.css`, `office-core.js`, `office-excel/word/ppt.js`) | ✅ |
| Modul Menu Bertingkat Asli Office + Kursor Cross↔Panah (`scenes/_lib/office/office-menus.js`) | ✅ |
| Auto-Push Publish Pack 1-Tap Copy ke Notion HP (`4295466f-b5d4-8177-9416-e96f710fc994`) | ✅ |

## Evolution Log

* **v0.1–v0.5 (2026-11-19 – 2026-11-30):** Workflow awal HTML deterministik dark-mode, Mode B B-roll, anti-duplikat, alignment & finishing lokal.
* **v0.6–v0.6.1 (2026-12-01):** Pivot ke Tutorial Admin Kantor Tradisional (Excel, Word, PPT, PDF) di Facebook Reels, Full-Screen Office `9:16`, Auto-SFX Visual, Auto-Sync GDrive → Lynk.id → Notion HP.
* **v0.6.2 (2026-12-01):** **Standar Zero-Skip Beginner-Proof & 3 Gerbang ACC Hard Stop:** melarang keras melompati sub-menu Office atau mengeksekusi VO/render tanpa ACC user; mewajibkan **Tabel Jalur Klik Asli** di GATE 1, **screenshot preview setiap dropdown/flyout/dialog** di GATE 2, pergantian kursor Cross `╋` ↔ Panah `↖` akurat, modul menu bertingkat asli `office-menus.js`, serta opsi `NoBGM` untuk Audio Trending FB `6–10%`.
* **v0.6.3 (2026-12-03):** **Audit Retensi V42 (40s → 14,9% retensi meski AVD 5,94s rekor tertinggi):** kunci keras **1 Reel = 1 Trik / 1 Fitur Inti** di durasi **20–26 detik** (maks keras **≤ 30 detik**, pecah topik 2 fitur jadi 2 episode), wajibkan **Hook Overlay teks besar + Before→After di 0–3s** (larang `"hook": ""`), serta balik urutan Caption FB agar **Baris 1 = Hook Pain-Point/Hasil** dan **Baris 2 = CTA komen `"MAU"`/`"TEMPLATE"`**.
* **v0.6.4 (2026-12-04):** **Rebalance Pilar Word-First:** Data tayang `V43` Microsoft Word (`Titik Dua Rapi`) meledak hingga **8.569 views** dibanding Excel `V41` (215) & `V42` (202) karena Excel sudah Red Ocean di FB Reels. Porsi pilar resmi diubah menjadi **Word 40% (2–3×/minggu) · PDF & Word-PDF 20% · PPT 15% · Excel 15% (khusus trik jarang dibahas) · Solo Builder 10%**.
