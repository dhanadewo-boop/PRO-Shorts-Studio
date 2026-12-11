---
name: shorts-visual-studio
description: >-
  Workflow produksi video pendek vertikal (Facebook Reels, 9:16) khusus channel
  Solo Builder (Dhana) v0.6.7: Tutorial Admin Kantor Praktis Word-First (rasio
  5 Word : 2 Pembanding Excel/PPT/PDF) 100% Motion Graphic HTML Full-Screen
  Office 9:16 deterministik (0% kamera HP, 0% OBS), dengan standar Zero-Skip
  Beginner-Proof, Formula Word 24-32 detik (Hook Gerak Gagal + SFX wajib jalan
  0.15-1.00s + Teks Konflik Besar 70-76px + Zoom-Hold + Live Proof + Bilingual
  Cerdas + CTA Padat <=2.5s), 4 Gerbang ACC Hard Stop (GATE 0 -> GATE 1 ->
  GATE 2 -> GATE 3), file latihan/template gratis auto-sync ke GDrive ->
  Lynk.id, dan auto-push Publish Pack (DM dengan Judul di Baris 1) ke Notion HP.
  Gunakan saat user ingin brainstorm, merancang, atau merender video pendek di
  D:\PROYEK\PRO-Shorts-Studio.
---

# Shorts Visual Studio — Living Workflow (`v0.6.8` — Calibrated Audio Mix, Anti-Drop 0–1s & Scale Word-First 5:2)

> **Status:** Aktif `v0.6.8` (10 Des 2026 — **Kalibrasi Mix Audio Pasca-`loudnorm` & Wajib Rekomendasi BGM/SFX:** angka default `sfx/office-kit/` diturunkan ke **`0.18–0.26`** dan `bgmVol` ke **`0.08–0.10`** agar hasil akhir setelah `loudnorm -14 LUFS` tidak terasa berlebihan, serta agent **WAJIB** memberikan blok **Rekomendasi Volume BGM & SFX** sebelum Render Final supaya user tidak perlu menebak loudness sendiri). Tetap menjaga kunci `v0.6.7` (**aksi gerak gagal + SFX WAJIB mulai `0.15–1.00s`**, **teks hook konflik besar `70–76px` di frame `0.00`**, **CTA akhir padat `≤2,5 detik`**), **4 Gerbang ACC Hard Stop**, & **Auto-Sync GDrive → Lynk.id → Notion HP**.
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
* **Tujuan Utama Fase Ini (Pertumbuhan Organik & First Milestone `5.000 Followers` — Update 10 Des 2026):**
  * **Fokus 100% jaring audiens & jaga momentum Word yang sedang meledak — TAHAN promosi/produk berbayar sampai melewati First Milestone `5.000 followers`** *(posisi 9 Des: `4.004 followers`, 415K views 90 hari, Top 3 Word = 406K+ views)*. Mesin pertumbuhan utama adalah **Save, Share ke rekan kantor, dan Komen `"TEMPLATE"`** (bungkus file gratis sebagai template profesional/siap pakai semaksimal mungkin).
  * **Folder File Latihan Gratis Terpusat (`channels/solo-builder/_shared-files/` → Auto-Sync ke `G:\My Drive\File Latihan Admin - Dhana\`):** Setiap episode tutorial **WAJIB** menghasilkan file asli siap praktik (`.xlsx` dengan 3 tab `Latihan | Jawaban | Langkah`, `.docx`, `.pptx`, atau `.pdf`) di `_shared-files/` lalu **otomatis disalin** ke `G:\My Drive\File Latihan Admin - Dhana\` (`config.json` → `paths.soloBuilderSharedDriveDir`, folder tetap **`Restricted`**, **share per-file** dengan izin **`Anyone with the link = Viewer`** → dikonversi ke link Direct Download → dipasang di `lynk.id/dhana_mulya`).
* **Audiens Inti:** **Admin kantoran, staf HR/keuangan/gudang, pemula Excel/Office, mahasiswa/pencari kerja admin, dan staf operasional** — **BUKAN programmer**.
* **Aturan Bahasa "Bilingual Cerdas" & Tanda Baca Script VO Wajib (`v0.6.6`):**
  * User bekerja menggunakan **PC kantor** — **DILARANG** menyebut kata *"laptop"* di script maupun caption (selalu sebut **PC kantor / komputer / Excel / Word**).
  * **Narasi VO & Teks Hook 100% Bahasa Indonesia Sehari-Hari:** Dilarang mengucapkan istilah Inggris teknis kaku di VO/hook (mis. **JANGAN** ucapkan *"Distribute Horizontally"* — ganti dengan *"ratakan tengah dan samakan jaraknya"*).
  * **Nama Tombol Menu Office di Layar Tetap Asli (Inggris) + Penjelasan Indonesia:** Karena mayoritas Office kantor di Indonesia memakai antarmuka Inggris (`Layout → Breaks → Next Page`, `No Border`, `Table`), tampilan menu pada layar tetap memakai nama tombol asli Office sambil dijelaskan maknanya secara natural di VO/label kecil agar pemula tidak tersesat saat praktik.
  * **0 Jargon Developer:** Gunakan bahasa kerja kantor sehari-hari.
  * **Tanda Baca Ramah Intonasi VO:** Beri koma, titik, atau elipsis (`...`) yang alami pada setiap jeda argumen rumus, perpindahan menu, dan CTA (mis. *"komen TEMPLATE, kalau butuh file-nya!"*) agar nada Mahaputra tenang, tidak terburu-buru, dan mudah diikuti pemula.
* **Keunggulan VO Pemandu + Banner Instruksi + Opsi Audio Trending FB:**
  * **VO ElevenLabs (`Mahaputra`) + Auto-SFX Visual TETAP DIPERTAHANKAN** sebagai keunggulan pembeda, dipadukan dengan **Banner Instruksi Langkah** (sehingga tetap 100% jelas meski ditonton *mute* di kantor).
  * **Audio Trending FB Aman Hak Cipta:** Output utama boleh **`NoBGM`** (`VO + Auto-SFX` bersih `-14 LUFS`) agar user bisa menambahkan Audio Trending bawaan FB Reels di volume `6–10%` saat upload (plus opsi cadangan **`WithBGM`** `minimal tech.MP3`).
* **Platform Aktif:** **Facebook Reels (`FB Pribadi Dhana`)** — fokus 100% di 1 platform dulu (TikTok ditunda sampai user siap).
* **Standar Penomoran Folder Episode:** **`channels/solo-builder/video-<NN>-<slug>/`** (melanjutkan `episode-log.md`).
* **Aturan Frekuensi Keras (Anti-Kanibalisasi):** Maksimal **1 video per hari** (rekomendasi sehat: **4–5×/minggu** atau 1×/hari bila kualitas tetap terjaga). **DILARANG KERAS upload 2× dalam 1 hari.**
* **Durasi Target, Formula Word 100K+ & Aturan 1 Reel = 1 Masalah (`v0.6.6` — Audit 7 Des 2026):**
  * **Durasi Sweet Spot:** **`24–32 detik`** *(tervalidasi `V43` 32s = 144K views, AVD 9,6s; `V47` 32s = 104K views, AVD 11,5s, completion 11,08%)*. Target performa pantauan: **AVD `9–11 dtk`**, **completion `>6%`**, sinyal awal **`save ÷ views > 1%`**.
  * **1 Reel = 1 Masalah Surat/Dokumen Spesifik:** Jangan menggabungkan 2 fitur besar sekaligus. Utamakan ≤3 langkah jelas, **namun** bila sebuah trik nyata membutuhkan 4–5 klik di Word, **tetap Zero-Skip (dilarang melompati klik penting)** agar pemula tidak gagal praktik.
  * **Hook `0.00–1.00s` Anti-Drop 37% — 0 Detik Layar Diam (`v0.6.7`):** Buka detik `0.00` dengan dokumen berantakan **full-screen** + **teks konflik/pertanyaan tajam ukuran besar (`hookSize: 70–76`, DILARANG label judul datar seperti *"TITIK-TITIK FORMULIR RAPI"*)** + **aksi gerak gagal nyata + SFX pertama WAJIB mulai di detik `0.15–1.00`** paralel dengan kata pertama VO (dilarang layar diam 2+ detik menunggu kalimat pertama selesai!) sehingga 100% langsung kebaca & menahan scroll meski ditonton *mute*.
  * **Live Proof (`20–26 dtk`) Sebelum CTA:** Wajib tunjukkan bukti hidup (*ketik ulang / edit teks*) bahwa hasilnya tetap rapi & anti-geser sebelum masuk CTA akhir (terbukti menggandakan completion `V47` ke **11,08%**).
  * **CTA 1 Kata Fleksibel, Jujur & Padat (`≤2,5 detik`):** Tidak harus seragam 1 kata — sesuaikan secara jujur dengan isi file (`"TEMPLATE"` bila file siap pakai, `"LATIHAN"` bila file praktik, `"MAU"` bila umum/campuran). **Jaga durasi CTA akhir maksimal `2,0–2,5 detik`** agar tidak terjadi drop tajam di detik 27–30.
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

## Porsi Konten Mingguan & Strategi Prime Time (`v0.6.9` — Update 10 Des 2026: Word Momentum Scale + Prime Time Filter)

> **Strategi Momentum & Slot Weekday vs Prime Time:** Selama momentum Word masih panas (menuju milestone `5.000 followers`), jaga dominasi **Word 85–100%** (maksimal 1×/minggu pembanding Excel/PDF universal di hari Rabu; **DILARANG** membuang slot Prime Time Sabtu–Minggu untuk Excel/PPT atau topik ribet ala skripsi).
> - **Weekday (Senin–Jumat — Utility Harian):** Trik praktis Word/Office harian (mis. Hapus Halaman Kosong, Tanda Tangan Transparan, Nomor Halaman Beda, Daftar Isi Otomatis, Header Tabel, atau maks 1× Excel/PDF universal).
> - **Prime Time (Sabtu–Minggu — Wajib Lulus 4 Filter "Formula 150K+"):**
>   1. **Dosa Kolektif (*"Loh, Selama Ini Aku Salah?!"*):** Masalah yang hampir semua pegawai/mahasiswa/pelamar kerja pernah lakukan secara manual/capek.
>   2. **Visual Kontras 0,3 Detik (*Oddly Satisfying* saat Mute):** Layar awal berantakan bikin gatal → berubah simetris bersih memuaskan.
>   3. **1–3 Klik "Sihir" (Zero Menu Skripsi):** Tanpa *Section Break* atau langkah berlapis rumit yang melelahkan penonton santai akhir pekan.
>   4. **Hadiah Instan CTA `"TEMPLATE"` Profesional:** File `.docx` siap pakai bernilai tinggi (mis. **Template CV Profesional**, Template Surat/Laporan Resmi) yang langsung dipakai hari Senin.

| Pilar | Porsi | Fokus Topik & Jenis File Output (`_shared-files/`) | Fungsi Pertumbuhan |
| :--- | :---: | :--- | :--- |
| **1. Microsoft Word (Surat, Laporan & Dokumen Kantor) ⭐ MESIN VIRAL UTAMA** | **~70%** *(5×/mgg)* | Masalah surat & dokumen universal semua kantor/kampus/instansi: Nomor halaman beda (Cover + Romawi + Angka), Daftar Isi otomatis 1 klik, Kop surat + logo anti-geser (tabel Header + garis ganda), Titik-titik formulir lurus (`Tab Leader`), Bersihkan kotak abu-abu tanda tangan foto, Header tabel otomatis halaman 2 (`Repeat Header Rows`), Hapus halaman kosong membandel. *(Mail Merge / Label tetap di-skip sampai ada keputusan baru.)* Output: **`.docx`**. | **Mesin Utama Reach 100K+, Save Rate >1,6%, Share & Lead Magnet** |
| **2. Pembanding Lintas Aplikasi (PDF, PPT & Excel Universal)** | **~30%** *(2×/mgg)* | Hanya topik yang benar-benar universal & punya *Before→After* kontras tinggi (mis. Print Excel lebar tidak kepotong ke PDF, Tarik tabel PDF ke Excel, Dropdown anti-typo, Rapikan slide/grafik link PPT). Output: **`.pdf` / `.pptx` / `.xlsx`**. | **Positioning *"Bisa Semua Aplikasi Kantor"*, diferensiasi & uji pembanding** |
| **3. `Solo Builder` — Versi Naik Kelas (Opsional/Sisipan)** | **Insidental** | Disisipkan natural bila relevan dengan keluhan audiens (*"Kalau data sudah ribuan & bos minta cek via WA..."*) sebagai pintu authority/jasa UMKM. | **Unfair Advantage & Pintu Jasa UMKM** |

## Standar Visual Full-Screen Office `9:16` (`scenes/_lib/office/`) — Aturan Tetap `v0.6.5`

1. **Sinkronisasi VO-First (Wajib):** Visual dan VO wajib sinkron; seluruh timing klik, buka menu, scroll, dan perpindahan fase **wajib mengikuti timestamp audio VO (`words.json`)**, bukan estimasi manual.
2. **Kejujuran Jumlah Data & Nomor Baris (`generateRows` + `setRowCounter`):** Jumlah data di visual harus sesuai klaim VO (mis. jika VO menyebut *"ratusan baris"*, visual wajib benar-benar merender ratusan baris data fiktif lengkap dengan nomor baris & badge counter di safe zone).
3. **2 Layer Layout (Full-Bleed vs Strict Safe Zone):**
   * **Full-Bleed (`0–1080 × 0–1920`):** Kertas Word, grid tabel Excel, dan data scroll boleh melewati garis *safe zone* Reel.
   * **Strict Safe Zone (`y 250–1520`, `x 70–930`):** Hook overlay, Banner Instruksi Langkah, Caption, Dialog Popup, Highlight/Zoom Target (`targetX = 490` agar aman dari tombol kanan FB Reels), Row Counter, dan Hasil Akhir **wajib** tetap berada di dalam safe zone.
4. **Anti-Drop Detik 3–6 (`addClickZoomHold` — Solusi Penonton Kabur):**
   * **Klik Kritis (khususnya detik 3–6 & tombol menu utama):** zoom besar **`1.8×–2.0×`** + **tahan `0,9–1,0 detik`** + ring klik jelas (`0.78s`).
   * **Klik Sekunder (`OK` / pilih sel berikutnya):** zoom **`1.55×`** + **tahan `0,5–0,6 detik`** agar total durasi tetap padat (`20–26s`, maks keras `≤ 30s`).
   * **0 Kursor Muter/Melintang Jauh:** Kursor muncul dari area logis terdekat dengan gerak singkat & lurus (`0,25–0,35s`).
5. **Kurva Scroll Data Banyak (`OfficeDirector.scrollShowcase`):** Saat memamerkan data banyak, scroll wajib **cepat di tengah, melambat halus di akhir, dan diam total (*freeze*) saat instruksi penting** + tampilkan nomor baris/counter.
6. **Full-Screen Edge-to-Edge Office UI & Menu Bertingkat Asli (`office-menus.js`):** Excel (`#107C41`), Word (`#185ABD`), PowerPoint (`#C43E1C`), PDF (`#DC2626`) dengan Cascading Dropdown Level 1 + Flyout Level 2 + Dialog Popup asli Office + Auto-SFX visual (`<video>.sfx.json`).
7. **Urutan Cerita "Result / Before→After Instan (0–3s) → Langkah Detail Zoom-Hold → Live Proof → CTA Save & Komen":** Hook Overlay teks besar di `project.json` **WAJIB terisi** (dilarang `"hook": ""`) dan perubahan visual *Before → After* wajib terlihat sebelum detik `3.0`.
8. **Tes Universalitas Admin (Filter Shareability):** Pilih hanya masalah yang dialami **semua admin / pegawai kantoran** (mudah di-share seperti `V43` 102 shares), hindari topik terlalu *niche* yang minim potensi share.

## Alur Produksi (`v0.6.5`) — WAJIB 4 GERBANG ACC USER (HARD STOP)

> **ATURAN KERAS KONTROL PENUH DI TANGAN USER:** Agent **DILARANG** menjalankan produksi E2E secara sepihak dari awal sampai akhir tanpa berhenti. Meskipun user berkata *"gas"* atau *"coba e2e"*, agent **WAJIB BERHENTI** di 4 gerbang ACC berikut:
> - **GATE 0 (STOP — Pilih Ide Terlebih Dahulu):** Tampilkan 3 opsi ide universal (lulus Tes Shareability Admin) beserta rencana template gratis data fiktifnya → **tunggu user memilih ide dulu** sebelum menulis script VO! *(Boleh langsung lanjut ke GATE 1 hanya jika user sudah menunjuk 1 ide secara eksplisit.)*
> - **GATE 1 (STOP sebelum VO & sebelum bangun scene):** Tampilkan **Script VO lengkap** (dengan tanda baca jeda) + **Tabel Keyword Visual per Bagian VO** (termasuk skala data & titik Zoom-Hold) + **Tabel Jalur Klik Asli (*Exact Office Click Path*)** + **Peta Banner Instruksi** + Rencana Template/File Latihan Gratis (data fiktif) + Rekomendasi B-Roll. **DILARANG** menjalankan `gen-short-vo.mjs --run` sebelum user membalas ACC!
> - **GATE 2 (STOP sebelum Render MP4 penuh):** Setelah VO selesai & scene HTML dibuat mengikuti timestamp `words.json`, render dan tampilkan **preview keyframe PNG (`--guides`)** yang **WAJIB menyertakan screenshot setiap Dropdown Level 1, Flyout Level 2, Dialog Popup, Zoom-Hold `1.8×–2.0×`, safe zone hasil akhir, dan posisi klik kursor**. **DILARANG** render Clean MP4 / Final MP4 sebelum user menyetujui visualnya (kecuali user eksplisit meminta skip preview).
> - **GATE 3 (STOP sebelum Final Publish Pack & Push Notion HP):** Tunggu user cek video final + kirim link share GDrive & link Lynk.id, baru finalisasi `publish-pack.md` dan push kartu 1-tap Copy ke Notion HP.

### Langkah 1 — Pilih Ide (GATE 0 🛑) → Script VO & Keyword Visual (GATE 1 🛑)
1. Baca `references/episode-log.md` & live-scan `scenes/` dan `channels/solo-builder/`.
2. **GATE 0 (Pilih Ide):** Ajukan 3 kandidat ide yang lulus **Tes Universalitas Admin** (termasuk ide template gratis fiktifnya) → **STOP dan minta user memilih 1 ide** *(skip ke langkah 3 bila user sudah memilih ide secara eksplisit)*.
3. **GATE 1 (Susun Paket Pra-Produksi):** Kirim ke user untuk ACC:
   * Topik & Pilar (prioritas Word 40%)
   * **Rekomendasi B-Roll Personal Branding Dhana (WAJIB ditawarkan di setiap GATE 1):** sampaikan secara eksplisit apakah episode ini lebih cocok pakai B-Roll di **Awal (`0–3s` POV Hook)**, di **Akhir (`CTA` ajakan Save & komen — paling ringan & kuat untuk branding tutorial)**, atau **Tanpa B-Roll**, beserta alasannya.
   * **Script VO 1 paragraf** (cek tanda baca jeda, durasi target `20–26s`, & bebas kata *"laptop"*)
   * **Tabel Keyword Visual per Bagian VO:** pasangan *Segmen VO → Keyword Visual → Klaim Data & Zoom-Hold (`1.8×–2.0×` / `0.9–1.0s`)*
   * **Tabel Jalur Klik Asli (*Exact Office Click Path*)** — pastikan 0% sub-menu terlewati
   * **Peta Banner Instruksi Langkah** & rencana template/file latihan gratis data fiktif di `_shared-files/`
4. **STOP — tunggu ACC user** sebelum mencatat `episode-log.md` dan masuk Langkah 2–3.

### Langkah 2 — Buat File Latihan Asli (`_shared-files/` → Auto-Sync GDrive) + Cover Produk Lynk.id + Draf `publish-pack.md` ✅
*(Langsung dikerjakan sekaligus tepat setelah GATE 1 ACC agar user bisa langsung buat blok Lynk.id secara paralel tanpa tunggu render selesai!)*
1. Generate file latihan asli (`.xlsx` 3-tab `Latihan | Jawaban | Langkah`, `.docx`, `.pptx`, atau `.pdf`) ke:
   * Lokal: **`channels/solo-builder/_shared-files/video-<NN>_<Nama_File>.<ext>`**
   * Auto-Sync Google Drive: otomatis disalin ke **`G:\My Drive\File Latihan Admin - Dhana\`** (`config.json` → `paths.soloBuilderSharedDriveDir`, folder tetap `Restricted`).
2. Generate **Cover Produk Lynk.id (`1080×1080`, rasio `1:1` Square — wajib agar pas 100% di cropper Lynk.id tanpa terpotong!)** ke `channels/solo-builder/_brand/video-<NN>-product-cover.png`.
3. **Langsung buat draf `channels/solo-builder/video-<NN>-<slug>/publish-pack.md`** dengan **heading baku yang dibaca parser Web App Studio (`PublishPackPanel.jsx`)**:
   * `## Jadwal Publish` → `Target Tayang: ...`
   * `## Paket Lynk.id (Siap Copy-Paste)` → `- **Link Produk Lynk.id Final:**`, `- **Link Direct Download GDrive:**`, `- **Cover Produk (\`1080×1080\`):**`, `- **Judul Produk:**`, `- **Deskripsi Produk:**`
   * `## Facebook Reels` → `### Caption Facebook Reels` *(teks langsung tanpa blok ` ```txt `)*
   * `## Pinned Comment (FB Reels — Tanpa Link)`
   * `## Balasan Publik Komentar (FB Reels — Tanpa Link)`
   * `## Pesan DM (Berisi Link Lynk.id — Kirim ke DM Penonton)`
   *(Dengan placeholder `[MENUNGGU LINK SHARE GDRIVE]` & `[MENUNGGU LINK LYNK.ID]` sehingga sejak Langkah 2 seluruh kartu di tab `Publish Pack` Studio langsung terisi lengkap 0% miss!)*

### Langkah 3 — Generate VO ElevenLabs & Forced Alignment (`tools/gen-short-vo.mjs`) ✅
*(Hanya dijalankan setelah GATE 1 di-ACC user!)*
* Jalankan `node tools/gen-short-vo.mjs --ep channels/solo-builder/video-<NN>-<slug> --speed 1.04 --run` → otomatis generate VO `Mahaputra`, potong hening, jalankan `engine/align.py` → `words.json`.
* **GUARD GAGAL API ELEVENLABS (WAJIB STOP):** Jika panggilan ElevenLabs gagal pada akun default channel (`HTTP 402` / kuota habis / error API), agent **DILARANG** pindah ke `--account` lain secara sepihak — **WAJIB STOP dan tanyakan ke user apakah ingin generate VO secara manual** (lalu setelah file MP3 manual ditaruh di `assets/`, cukup jalankan `--trim-only --run` untuk potong hening + alignment `words.json`).

### Langkah 4 — Scene HTML Full-Screen Office + Preview Menu Asli (GATE 2 🛑)
1. Bangun `scenes/<slug>.html` memakai `scenes/_lib/office/` (termasuk `office-menus.js` untuk menu bertingkat asli + pergantian kursor Cross `╋` ↔ Panah `↖`), sinkronkan seluruh aksi & Auto-SFX ke `words.json`. **Standar Global SFX Anti-Monoton, Indeks Delay & Kalibrasi Pasca-`loudnorm` (`sfx/office-kit/` + `sfx/_sfx-peaks.json`, Update 10 Des 2026):** gunakan palet terkalibrasi **`sfx/office-kit/`** (`mouse-click_1..3`, `key-tap_1..3`, `error-slam_1..2` untuk Hook gagal `0.15–1.00s`, `menu-open_1..2`, `card-pop_1..2`, `success-chime` hangat untuk Live Proof berhasil, `broll-whoosh_1..2`, `delete-snip`), wajib **rotasi take `_1/_2/_3` (Zero-Consecutive-Repeat)**, dan kompensasi indeks delay **`syncOffsetSec`** dari `sfx/_sfx-peaks.json` (`sfx.time = targetSec - syncOffsetSec`). **JANGAN pasang volume SFX tinggi (`0.55–0.80`)!** Karena seluruh file `office-kit/` sudah terkalibrasi keras (`-15..-19 dB`) dan `finish.mjs` menjalankan `loudnorm -14 LUFS` di akhir, kunci level kalem seimbang: **`bgmVol: 0.08–0.10` (`8%–10%`, `bgmDuck: true`)** (atau `NoBGM` bila pakai Audio Trending FB `6–10%`) dan **`sfxCues[].vol: 0.18–0.26` (`18%–26%`)** (*klik/ketik/menu/pop* `0.18–0.22`, *hook `error-slam` / hero chime* maks `0.24–0.26`).
2. Render `--preview --guides` di titik-titik kunci (WAJIB termasuk **Dropdown Level 1, Flyout Level 2, Dialog Popup, Zoom-In rumus, dan posisi klik tombol OK**), pastikan `0 QA warnings`, **langsung salin daftar SFX non-nol dari `previews/sfx-cues.json` ke `project.json → sfxCues` pada volume terkalibrasi (`0.18–0.26`) + set `bgmVol: 0.10` (`bgmDuck: true`)**, **dan langsung auto-isi `project.json → thumbnail` (`line1` banner kuning, `line2` putih besar, `line3` banner merah, `badge` mis. `TRIK WORD`, dan `frameTime` detik frame konflik terbaik)** supaya di tab **Thumbnail** Studio tinggal 1 klik Generate tanpa ketik manual.
3. **WAJIB Sertakan Blok "Rekomendasi Volume BGM & SFX" Saat Penyerahan GATE 2 / Sebelum Render Final:** Agent **WAJIB** menuliskan angka rekomendasi audio siap pakai (contoh: `BGM: 10% (atau NoBGM untuk Audio Trending FB 6–10%) · SFX Master: 20–24% · Loudnorm: ON -14 LUFS`) serta mengingatkan bahwa hasil akhir setelah `loudnorm` akan sedikit lebih padat dibanding preview mentah, sehingga user **tidak perlu menebak/menaikkan loudness sendiri** (cukup pakai nilai rekomendasi yang sudah diset di `project.json` atau geser halus via slider Master SFX). Setelah itu **tampilkan preview PNG ke user dan STOP untuk ACC GATE 2** sebelum render MP4 penuh!

### Langkah 5 — Render Clean MP4 + Finishing Final MP4 (`render.mjs` & `finish.mjs`) ✅
*(Hanya dijalankan setelah GATE 2 di-ACC user!)*
1. Render Clean MP4 (`render.mjs`) → otomatis mengekspor `<video>.sfx.json`.
2. Jalankan `engine/finish.mjs` (otomatis memuat `.sfx.json`, `-14 LUFS`) menghasilkan `Final_NoBGM_9x16.mp4` (siap Audio Trending FB `6–10%`) dan/atau `Final_WithBGM_9x16.mp4`.

### Langkah 6 — Link GDrive → Lynk.id (0× Bolak-Balik di Studio) → Publish Pack & Auto-Push Notion HP (GATE 3 🛑)
1. **Di tab `Publish Pack` Web App Studio (`PSS-start.bat`) — 0× Bolak-Balik:**
   * User klik kanan file di `G:\My Drive\File Latihan Admin - Dhana\` → *Share (`Anyone with the link = Viewer`)* → paste link ke kotak **1. GDrive → Auto Direct Download** di tab `Publish Pack` Studio → klik **Copy Direct Link**.
   * User klik 1-tap Copy **Judul Produk**, **Deskripsi Produk**, & upload **Cover `1080×1080`** di kotak **2. Bahan Add Block Lynk.id** → gunakan **Duplicate** dari blok produk sebelumnya di `lynk.id/dhana_mulya` (agar setting *Pay what they want = ON* & *Purchase Button* otomatis terbawa).
   * User paste link produk final `lynk.id/dhana_mulya/...` ke kotak **3.** lalu klik **Simpan ke Publish Pack** (otomatis memperbarui `publish-pack.md` termasuk blok Pesan DM), lalu cukup bilang **`"push notion"`** ke agent! *(User juga tetap boleh mengirim link langsung lewat chat bila mau.)*
3. **Standar Funnel Komentar → DM FB Reels (WAJIB — DILARANG menaruh link `lynk.id` di Pinned Comment maupun Balasan Publik Komentar!):**
   * **Caption FB Reels Singkat (3 Paragraf Pendek — JANGAN bocorkan langkah rumus di caption):**
     * **Baris 1 (WAJIB Hook Pain-Point / Hasil Nyata):** 1 kalimat singkat masalah meja kerja + hasil instan yang langsung terbaca di feed FB (dilarang membuka baris ke-1 dengan *"Ketik MAU/TEMPLATE..."* agar tidak terasa seperti iklan/bot).
     * **Baris 2 (CTA File Latihan):** Ajakan komen kata kunci pemicu — variasikan antar episode antara **`"MAU"`**, **`"LATIHAN"`**, atau **`"TEMPLATE"`** (harus selaras dengan CTA video & Pinned Comment).
     * **Baris 3:** CTA Follow singkat + maksimal 5 hashtag inti.
   * **Pinned Comment FB Reels (TANPA LINK):** Hanya berisi ajakan komen kata kunci pemicu (`"MAU"` / `"LATIHAN"` / `"TEMPLATE"`) supaya file dikirim lewat DM + pancingan request topik.
   * **Balasan Publik Komentar (TANPA LINK):** Saat penonton mulai komen, balas publik secara singkat & natural — misal `"Silakan kak, file sudah saya kirim lewat DM ya! 🙌"` atau `"Paket filenya sudah dikirim ke DM ya kak! 🙌"` (menjaga engagement & aman dari filter spam FB).
   * **Pesan DM (BERISI LINK `lynk.id/dhana_mulya/...` — WAJIB Judul di Baris 1 agar anti-tertukar di clipboard HP/PC!):**
     ```text
     📄 <Judul Singkat File / Video, mis. Template Word — Tanda Tangan Rapi (V47)>

     Halo kak! 👋 Ini ya link file-nya:

     <LINK_LYNK_ID>

     File ini 100% gratis kak, cukup isi angka 0 di kolom harga lalu klik lanjut — kalau diminta isi email, boleh diisi bebas/asal saja ya kak (misal: aku@ganteng.com), link download tetap langsung kebuka kok! 😊

     Kalau dirasa bermanfaat dan berkenan, boleh juga isi seikhlasnya untuk traktir kopi biar makin semangat bikin tutorial gratis lainnya ☕🙏

     Semoga makin bantu kerjaan di PC kantor ya kak! 🙌
     ```
4. Agent simpan link permanen & 4 blok siap salin (Caption, Pinned Comment tanpa link, Balasan Publik tanpa link, Pesan DM berisi link `lynk.id`) ke `channels/solo-builder/video-<NN>-<slug>/publish-pack.md`, **auto-upload & sematkan gambar Cover `1080×1080` (`1:1`) dari `channels/solo-builder/_brand/video-<NN>-product-cover.png` via `notion-create-file-upload`**, lalu tambahkan 1 kartu toggle 1-tap Copy paling atas di halaman Notion HP `4295466f-b5d4-8177-9416-e96f710fc994` (`https://app.notion.com/p/4295466fb5d481779416e96f710fc994`) agar cover `1:1` bisa langsung disimpan ke HP untuk **Post Foto Publik FB** maupun **Lynk.id**!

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
* **v0.6.5 (2026-12-05):** **Anti-Drop Detik 3–6, VO-First Timing, 2-Layer Layout & GATE 0 Pilih Ide:** Audit V43 (9.237 views, **102 shares**) vs V44 Excel (**0 shares**, drop terbesar detik 3–6 karena menu kekecilan & kursor terlalu cepat) menetapkan standar baru: (1) `addClickZoomHold` zoom `1.8×–2.0×` + tahan `0,9–1,0s` untuk klik kritis (`0,5–0,6s` sekunder) + `targetX = 490` aman dari tombol kanan; (2) 2-Layer Layout (*Full-Bleed* data/grid vs *Strict Safe Zone* hook/caption/dialog/highlight/hasil akhir/Row Counter); (3) Kejujuran jumlah data (`generateRows`) + kurva `scrollShowcase` (cepat tengah → lambat akhir → diam saat instruksi) + nomor baris/counter; (4) **GATE 0 Pilih Ide** + **Tabel Keyword Visual per Bagian VO** + **Tes Universalitas Admin** (skip Mail Merge/Label dulu).
* **v0.6.6 (2026-12-07):** **Scale Word-First `5:2`, Formula 100K+, Bilingual Cerdas & DM Judul Baris 1:** Pasca lolos Scale Gate (`V43` **144K views / 2.383 saves** & `V47` **104K views / 1.971 saves / completion 11,08%** vs Excel `383–645` & PPT `1.327`), kunci: (1) porsi mingguan **5 Word : 2 Pembanding** (geser Excel/PPT ke tengah minggu saat momentum Word panas); (2) Formula Word **24–32 dtk** (Hook `0–1s` gerak gagal nyata + Zoom-Hold + **Live Proof** sebelum CTA + pantauan AVD `9–11s`, completion `>6%`, `save/views > 1%`); (3) **Bilingual Cerdas** (VO/hook 100% bahasa Indonesia sederhana, tombol layar Office tetap asli Inggris + penjelasan Indonesia); (4) **CTA 1 kata fleksibel & jujur** (`TEMPLATE` / `LATIHAN` / `MAU`); (5) **Pesan DM wajib Judul di Baris 1** (`📄 ...`) di `publish-pack.md`, `PublishPackPanel.jsx`, dan Notion HP agar anti-tertukar saat balas ratusan DM.
* **v0.6.7 (2026-12-08):** **Aturan Keras Hook `0.00–1.00s` Anti-Drop 37% & CTA Padat (`≤2,5s`) — Audit `V48` (12,5 Jam):** Data `V48` (`2.380 views / 12× tipikal / 91% non-follower / save rate 1,18% / tengah 3s→20s stabil 14–15%`) membuktikan isi tutorial kuat, namun drop `-37%` di `0→1s` karena animasi gagal & SFX baru mulai di `2.45s` + overlay judul datar (`60px`). Mulai `V49`: (1) aksi gerak gagal + SFX pertama WAJIB mulai `0.15–1.00s` (0 detik layar diam); (2) teks hook konflik/pertanyaan besar `70–76px` langsung di frame `0.00` (larang judul label datar); (3) kalimat VO pertama langsung menusuk tanpa jeda kosong + CTA akhir padat maksimal `2,0–2,5 detik`.
* **v0.6.8 (2026-12-10):** **Kalibrasi Mix Audio Pasca-`loudnorm` & Wajib Rekomendasi Volume BGM/SFX:** Hapus angka lama yang terlalu keras (`0.55–0.80` / `0.30–0.42`) setelah audit hasil akhir `V50–V51`; kunci default `project.json` di **`bgmVol: 0.08–0.10` (`bgmDuck: true`)** & **`sfxCues[].vol: 0.18–0.26`** untuk `sfx/office-kit/` terkalibrasi, serta wajibkan agent selalu memberikan **Rekomendasi Volume BGM & SFX** sebelum Render Final agar user tidak perlu menebak loudness sendiri di produk akhir.
