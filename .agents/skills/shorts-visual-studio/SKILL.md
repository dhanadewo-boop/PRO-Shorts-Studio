---
name: shorts-visual-studio
description: >-
  Workflow produksi video pendek vertikal (FB Reels & TikTok, 9:16) khusus
  channel Solo Builder (Dhana) v0.6.1: Tutorial Admin Kantor Praktis (Excel,
  Word, PowerPoint/PPT, & PDF) 100% Motion Graphic HTML Full-Screen Office 9:16
  deterministik (0% kamera HP, 0% OBS), memakai VO pemandu + Banner Instruksi
  Langkah, struktur Result-First -> Langkah Cepat -> Bukti Live, serta file
  latihan/output asli gratis di channels/solo-builder/_shared-files/ untuk
  memicu Save, Share, & komen "MAU". Gunakan saat user ingin brainstorm,
  merancang, atau merender video pendek di D:\PROYEK\PRO-Shorts-Studio.
---

# Shorts Visual Studio — Living Workflow (`v0.6.1` — Tutorial Admin Kantor: Excel, Word, PPT, PDF + Gratis File Latihan)

> **Status:** Aktif `v0.6.1` (1 Des 2026). **Arah baru murni berbagi ilmu admin kantoran tradisional (Excel, Word, PPT, PDF)** untuk memicu **Save, Share, & Komen `"MAU"`** secara organik (tidak perlu memaksa jualan template di fase ini). Mulai `video-42`, tampilan naik kelas ke **Full-Screen Office `9:16` edge-to-edge** (adopsi formula viral: Ribbon lengkap, Kursor Cross + Zoom-In, Result First, Banner Instruksi Langkah) dengan **tetap mempertahankan keunggulan VO pemandu** + **file latihan asli gratis** di `channels/solo-builder/_shared-files/`. Evaluasi **Senin, 14 Des 2026**.
> **Penanda status:** ✅ = sudah berjalan sekarang (CLI + Web App lokal `PSS-start.bat`). 🛠 = rencana, belum diimplementasi.

## Aturan Dokumen Hidup

1. **Pembagian file (stabil vs sering berubah):**
   * `SKILL.md` (ini): arah channel `v0.6.1`, 4 Pilar Aplikasi Kantor, standar Full-Screen Office `9:16`, aturan VO + Banner Instruksi, dan sistem file latihan gratis.
   * `references/production-spec.md`: angka, path, token warna Light Mode Office, dan perintah CLI.
   * `references/series-<nama>.md`: arsip aturan khusus seri lama (mis. PRO-System).
   * `references/episode-log.md`: log episode tayang + pola performa CSV + bank ide tutorial **Excel, Word, PPT, & PDF** anti-duplikat.
2. **Satu fakta, satu tempat.** Angka (safe zone, warna, path, data dummy) hanya ditulis di spec.
3. **Git dari hari pertama.** Satu commit per perubahan, tag versi skill bila ada perubahan aturan besar.
4. **Aturan yang tidak berlaku lagi dihapus** dari badan dokumen, bukan ditumpuk.

## Posisi, Audiens & Prinsip Inti (`v0.6.1`)

* **Identitas Channel:** **Tutorial Kerja Admin Kantor Praktis (Excel, Word, PowerPoint, PDF)** — berbagi pengalaman nyata 14 tahun admin kantoran agar rekan admin lain yang masih manual bisa kerja jauh lebih cepat dan anti-lembur.
* **Tujuan Utama Fase Ini (Pertumbuhan Organik & Trust):**
  * **Fokus berbagi ilmu, bukan hard-sell.** Mesin pertumbuhan utama adalah **Save, Share ke rekan kantor, dan Komen `"MAU"`**.
  * **Folder File Latihan Gratis Terpusat (`channels/solo-builder/_shared-files/` → Auto-Sync ke `G:\My Drive\File Latihan Admin - Dhana\`):** Setiap episode tutorial **WAJIB** menghasilkan file asli siap praktik (`.xlsx` dengan 3 tab `Latihan | Jawaban | Langkah`, `.docx`, `.pptx`, atau `.pdf`) di `_shared-files/` lalu **otomatis disalin** ke `G:\My Drive\File Latihan Admin - Dhana\` (`config.json` → `paths.soloBuilderSharedDriveDir`, folder tetap **`Restricted`**, **share per-file** dengan izin **`Anyone with the link = Viewer`**). Penonton yang komen `"MAU"` hanya diberi link file yang relevan dengan episode tersebut.
* **Audiens Inti:** **Admin kantoran, staf HR/keuangan/gudang, mahasiswa/pencari kerja admin, dan staf operasional** — **BUKAN programmer**.
* **Aturan Bahasa Wajib:**
  * User bekerja menggunakan **PC kantor** — **DILARANG** menyebut kata *"laptop"* di script maupun caption (selalu sebut **PC kantor / komputer / Excel / Word**).
  * **0 Jargon Developer:** Gunakan bahasa kerja kantor sehari-hari (*rapikan tabel, pisah nama, jadwal shift, kop surat, daftar isi otomatis, gabung PDF, slide presentasi*).
* **Keunggulan VO Pemandu + Banner Instruksi:**
  * **VO ElevenLabs (`Mahaputra`) TETAP DIPERTAHANKAN** sebagai keunggulan pembeda (audiens FB Reels kantoran usia 25–45 tahun lebih nyaman dipandu suara tenang + membangun brand `Dhana`).
  * Dipadukan dengan **Banner Instruksi Langkah** di dalam scene HTML (kotak kontras tinggi dengan kata kunci sel/tombol kuning), sehingga video tetap **100% jelas bahkan bila ditonton dalam mode *mute* di kantor**!
  * *(Opsional A/B test: sesekali boleh menguji 1 episode musik-only untuk membandingkan AVD & Save secara objektif.)*
* **Platform Aktif:** **Facebook Reels (`FB Pribadi Dhana`)** — fokus 100% di 1 platform dulu (TikTok ditunda sampai user siap membuka/mengurus akunnya).
* **Standar Penomoran Folder Episode:** **`channels/solo-builder/video-<NN>-<slug>/`** (melanjutkan `episode-log.md`).
* **Aturan Frekuensi Keras (Anti-Kanibalisasi):** Maksimal **1 video per hari** (rekomendasi sehat: **4–5×/minggu** atau 1×/hari bila kualitas tetap terjaga). **DILARANG KERAS upload 2× dalam 1 hari.**
* **Durasi Target:** **21–32 detik** (21–25s untuk trik cepat 1 shortcut; 26–32s untuk tutorial *mini-template* seperti Jadwal Shift / Stok Warna Otomatis yang memicu Replay & Save).
* **0% Beban Footage (100% Motion Graphic HTML):** Tidak perlu kamera HP, tidak perlu OBS, tidak perlu B-roll wajah.
* **Data Privasi:** 100% data dummy merujuk ke **`PT. ONE PIECE INDONESIA`** (`production-spec.md` §3.5) atau nama/angka fiktif umum.

## 4 Pilar Aplikasi Kantor (`v0.6.1`)

| Pilar | Porsi | Fokus Topik & Jenis File Output (`_shared-files/`) | Fungsi Pertumbuhan |
| :--- | :---: | :--- | :--- |
| **1. Microsoft Excel (Trik Cepat & Mini-Template)** | 50% | Pisah data (`Ctrl+E`), Jadwal Shift Otomatis warna-warni (`INDEX+MOD`), Stok/Jatuh Tempo otomatis merah (Conditional Formatting), Cek data ganda, Kas harian saldo otomatis, Dropdown anti-typo, `XLOOKUP`/`SUMIFS`. Output: **`.xlsx` (3 tab: `Latihan \| Jawaban \| Langkah`)**. | **Mesin Utama Save, Replay & Komen `"MAU"`** |
| **2. Microsoft Word (Surat, Laporan & Dokumen Kantor)** | 20% | Mail Merge cetak 100 surat/sertifikat dari Excel 1 klik, Daftar Isi otomatis tanpa titik-titik manual, Titik dua (`:`) lurus rapi pakai Tab Stop, Nomor halaman beda (Romawi + Angka), Header tabel berulang di halaman baru. Output: **`.docx`**. | **High Share ke sesama admin & mahasiswa** |
| **3. PDF (Kerjaan Arsip & Dokumen Resmi)** | 15% | Rapikan tabel PDF berantakan masuk Excel tanpa ketik ulang, Kompres/gabung/pisah PDF rapi, Scan/tanda tangan bersih di dokumen PDF, Print banyak halaman Excel biar tidak terpotong ke PDF. Output: **`.pdf` / `.xlsx`**. | **Masalah harian semua karyawan kantor** |
| **4. Microsoft PowerPoint / PPT (Laporan ke Bos/Meeting)** | 15% | Bikin slide laporan bulanan rapi 10 detik, Grafik Excel nyambung otomatis ke PPT (update Excel → PPT ikut berubah), Ratakan objek/ikon rapi 1 klik (Align), Transisi Morph profesional untuk laporan bos. Output: **`.pptx`**. | **Diferensiasi & Efek "Wah, Keren!"** |

### Rotasi Mingguan
* **Sabtu & Minggu (Slot Emas — efek views hingga 5–6×):** Cadangkan **Mini-Template Visual Warna-Warni** (*Jadwal Shift Otomatis*, *Stok Menipis Otomatis Merah*, *Mail Merge 100 Surat*, atau *Grafik Excel → PPT Otomatis*).
* **Hari Kerja (Senin–Jumat, 19:00 WIB):** Rotasi **Excel → Word → PDF → Excel → PPT** agar feed selalu terasa segar dan tidak pernah monoton!

## Standar Visual Full-Screen Office `9:16` (Mulai `video-42` — Adopsi Formula Viral)

**DILARANG** memakai template *dark-mode kartu fitur* lama. Gunakan tampilan **Full-Screen Office Light Mode `1080×1920`** yang terasa seperti aplikasi kerja asli versi HD:

1. **Full-Screen Edge-to-Edge Office UI:**
   * **Excel (`#107C41`):** Ribbon Home asli, Formula Bar (`fx`), grid 20–30 baris, Status Bar, serta **3 Tab Sheet di bawah: `Latihan | Jawaban | Langkah`** (pemicu natural penonton minta file latihan!).
   * **Word (`#185ABD`):** Ribbon Word biru asli, Ruler (penggaris atas untuk Tab Stop), lembar kertas putih A4 tajam.
   * **PowerPoint (`#C43E1C`):** Ribbon PPT oranye-merah asli, thumbnail slide, kanvas presentasi bersih.
   * **PDF (`#DC2626`):** Toolbar viewer PDF / dialog Print-to-PDF bersih.
2. **Kursor Asli + Lingkaran Klik Kuning + Zoom-In Dinamis:**
   * Tampilkan kursor cross Excel (`╋`) atau pointer klik dengan **lingkaran highlight kuning** saat mengklik sel/menu, serta **zoom-in halus** ke sel/rumus yang sedang diketik, lalu zoom-out saat seluruh tabel berubah!
3. **Urutan Visual "Result First → Langkah Cepat → Live Proof":**
   * **Detik `0.0–4.0s` (Hook + Hasil Jadi Dulu):** Langsung perlihatkan hasil akhirnya bekerja otomatis (mis. ganti 1 tanggal → seluruh jadwal warna-warni berubah) + kalimat hook/masalah admin.
   * **Detik `4.0–22.0s` (Langkah Demi Langkah Cepat):** Tunjukkan aksi klik/ketik rumus/menu yang jelas + **Banner Instruksi Langkah** (kotak navy/hijau tua + border kuning + teks sel/tombol warna kuning) agar mudah dibaca & di-pause.
   * **Detik `22.0–28.0s` (Bukti Live + Ajakan Gratis File Latihan):** Tes ubah 1 data → semua otomatis berubah + ajakan *"Save buat kerjaan besok, komen 'MAU' kalau butuh file latihannya!"*

## Alur Produksi (`v0.6.1`)

### Langkah 1 — Ide & Cek Anti-Duplikat ✅
1. Baca `references/episode-log.md` (daftar episode tayang + Bank Ide Excel/Word/PPT/PDF) & live-scan folder `scenes/` dan `channels/solo-builder/`.
2. Pilih 1 topik dari 4 Pilar (rotasi aplikasi agar variatif) dan catat baris baru `video-<NN>-<slug>` di `episode-log.md`.

### Langkah 2 — Buat File Latihan Asli (`_shared-files/` → Auto-Sync GDrive) + Cover Produk Lynk.id ✅
* Sebelum atau bersamaan dengan pembuatan scene HTML, generate:
  1. **File latihan/template asli** (`.xlsx` 3-tab `Latihan | Jawaban | Langkah`, `.docx`, `.pptx`, atau `.pdf`) ke:
     * Lokal: **`channels/solo-builder/_shared-files/video-<NN>_<Nama_File>.<ext>`**
     * Auto-Sync Google Drive: otomatis disalin ke **`G:\My Drive\File Latihan Admin - Dhana\`** (`config.json` → `paths.soloBuilderSharedDriveDir`).
  2. **Cover Produk Lynk.id (`1280×720`, 16:9)** ke `channels/solo-builder/_brand/video-<NN>-product-cover.png` agar siap upload 1 klik ke Lynk.id.
* Pastikan 100% memakai data dummy (`PT. ONE PIECE INDONESIA`) dan sudah diuji kebenaran rumusnya.
* **Alur Link GDrive → Direct Download → Lynk.id:** Karena folder Drive tetap `Restricted` (share per-file), user cukup klik kanan file di `G:\My Drive\File Latihan Admin - Dhana\` → *Share with Google Drive* → `Anyone with the link = Viewer` → Copy link & kirim ke agent → agent otomatis mengonversi ke link **Direct Download (`https://drive.google.com/uc?export=download&id=<ID>`)** dan menyimpannya di `publish-pack.md`. Setelah user publish blok produk di `lynk.id/dhana_mulya` dan kirim link Lynk.id-nya, agent langsung menyimpannya permanen ke `publish-pack.md` (termasuk masuk otomatis ke `## Pinned Comment (FB Reels)`).

### Langkah 3 — Script VO (50–68 Kata) + Peta Banner Instruksi
1. Tulis script **1 paragraf padat** (50–68 kata → `21–30 detik`) yang membimbing langkah demi langkah secara natural (0 kata *"laptop"*, 0 jargon developer).
2. Siapkan tabel **Banner Instruksi Langkah** (1 banner singkat per aksi, dengan kata kunci sel/tombol kuning) yang akan tampil di dalam scene HTML.
3. Kirim ke user untuk ACC sebelum generate VO.

### Langkah 4 — Generate VO ElevenLabs & Forced Alignment (`tools/gen-short-vo.mjs`) ✅
* Jalankan `node tools/gen-short-vo.mjs --ep channels/solo-builder/video-<NN>-<slug> --speed 1.03 --run` → otomatis generate VO `Mahaputra`, potong hening awal/akhir, jalankan `engine/align.py` → `words.json`, dan tautkan ke `project.json`.

### Langkah 5 — Scene HTML Full-Screen Office, QA, Render & Finishing ✅
1. Bangun scene deterministik `scenes/<slug>.html` (`window.renderFrame(t)`) menggunakan tampilan **Full-Screen Office `9:16`**, sinkronkan timing animasi & Banner Instruksi ke `words.json`.
2. **Gerbang QA Visual Wajib:** Render preview `--guides`, cek 0 overlap safe-zone/right-UI, baru render Clean MP4 (`render.mjs`).
3. Jalankan `engine/finish.mjs` (VO + SFX ketik/klik/sukses presisi + BGM auto-ducking `-14 LUFS`).
   * *Catatan Caption:* Jika scene HTML sudah menampilkan **Banner Instruksi Langkah** besar di zona bawah, matikan subtitle redundant (`--words` opsional / kosong) agar tidak menumpuk teks di layar — atau gunakan Caption Pill `single` hanya pada episode tanpa Banner Instruksi.

### Langkah 6 — Paket Publikasi FB Reels, Lynk.id & Auto-Push Notion HP (`publish-pack.md`) ✅
Simpan ke `channels/solo-builder/video-<NN>-<slug>/publish-pack.md` dengan heading standar Studio:
1. `## Jadwal Publish` & `## Ringkasan Output` (termasuk path file latihan & cover Lynk.id).
2. `## Paket Lynk.id (Siap Copy-Paste)`: berisi **Cover PNG**, **Judul Produk**, **Deskripsi Produk**, **Link Direct Download GDrive** (`uc?export=download&id=...`), dan **Link Produk Lynk.id Final** (`https://lynk.id/dhana_mulya/...`) yang tersimpan permanen setelah user upload.
3. `## Facebook Reels` → `### Caption Facebook Reels`: hook 1 baris masalah kantor + rangkuman langkah singkat + pemicu Save & Share + hashtag admin/Excel/Word/PPT/PDF.
4. `## Pinned Comment (FB Reels)`: **teks murni siap 1-klik copy** yang sudah memuat link produk Lynk.id spesifik episode tersebut untuk memicu komen `"MAU"` & menampung request tutorial berikutnya.
5. **Auto-Push ke Notion HP (`Publish Pack & Link Lynk.id — Dhana`):** Setelah link Lynk.id final diterima dari user, agent **otomatis menambahkan 1 toggle kartu terbaru di paling atas** halaman Notion `4295466f-b5d4-8177-9416-e96f710fc994` (`https://app.notion.com/p/4295466fb5d481779416e96f710fc994`) berisi **Link Lynk.id**, **Pinned Comment**, dan **Balasan Cepat "MAU"** dalam *code block* agar bisa **1-tap Copy dari aplikasi Notion HP** jam 19:01 WIB!

## Status Implementasi

| Item | Status |
| :--- | :--- |
| Log episode anti-duplikat & Bank Ide Excel/Word/PPT/PDF (`references/episode-log.md`) | ✅ |
| Folder File Latihan Gratis Terpusat (`channels/solo-builder/_shared-files/`) | ✅ |
| Generator VO + Trim Silence + Alignment otomatis (`tools/gen-short-vo.mjs`) | ✅ |
| Render clean MP4 CapCut-safe (`render.mjs`), preview `--guides`, Finishing (`engine/finish.mjs`) | ✅ |
| Shared Template Full-Screen Office 9:16 + Auto-SFX Visual (`scenes/_lib/office/`, `render.mjs`, `finish.mjs`) | ✅ *(Excel, Word, & PowerPoint siap; PDF menyusul saat episode perdana)* |
| Auto-Sync GDrive (`G:\My Drive\File Latihan Admin - Dhana\`) + Auto-Push Publish Pack ke Notion HP (`4295466f-b5d4-8177-9416-e96f710fc994`) | ✅ |

## Evolution Log

* **v0.1–v0.3 (2026-11-19 – 2026-11-20):** Workflow awal motion-graphics HTML deterministik, tempo VO ElevenLabs, data dummy `PT. ONE PIECE INDONESIA`, anti-duplikat `episode-log.md`, `align.py`, `finish.mjs`, dan Web App Studio lokal.
* **v0.4–v0.5 (2026-11-23 – 2026-11-30):** Eksperimen Mode B (3s B-roll) + pamer sistem 1 klik + penomoran `video-<NN>-<slug>` + aturan 1×/hari.
* **v0.6 (2026-12-01):** Pivot ke Tutorial Admin Praktis (100% Motion Graphic HTML Light-Mode, 0% kamera/OBS) — pilot perdana `video-41-excel-pisah-data-ctrl-e`.
* **v0.6.1 (2026-12-01):** **Perluasan ke 4 Aplikasi Kantor Tradisional (Excel, Word, PPT, PDF) + Adopsi Formula Viral Referensi:** tambahkan folder terpusat `channels/solo-builder/_shared-files/` untuk file latihan asli gratis (pemicu komen `"MAU"` tanpa hard-sell); upgrade standar visual mulai `video-42` ke **Full-Screen Office `9:16`** (Ribbon asli, Kursor Cross + Zoom-In, tab `Latihan | Jawaban | Langkah`, Result-First, Banner Instruksi Langkah) dengan **tetap mempertahankan keunggulan VO pemandu (`Mahaputra`)**.
