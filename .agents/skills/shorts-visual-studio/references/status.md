# Status & Snapshot Audit — Shorts Visual Studio

> Diperbarui: **2026-12-29** (Audit Retensi 24–28 Des `V64–V68`, implementasi CTA Gabungan Reuse Opsi 1 + Overlay Mid-Layar + Rotate B-Roll, & temuan CSV 28 Des `V62` 132K / `V63` 35K).
> Penanda status implementasi: ✅ = sudah berjalan sekarang (CLI + Web App lokal `PSS-start.bat`). 🛠 = rencana, belum diimplementasi.

## Snapshot Audit Retensi 24–28 Des 2026 (`29 Des 2026 · 10:14 WIB`)

* **Data Retensi 5 Reel Terakhir (`V64–V68`):**
  * `28 Des` (`V68` Daftar Isi Otomatis): `1.961` views, avg `15,4%` (`4s`), completion `3,29%` (`69` views), 3s hold `358` views, kurva `0s: 100% → 1s: 68% → 2s: 32% → 3s: 21%` (**hilang 36 poin di detik 1→2** akibat `hookSize 52px` + kalimat penjelas teori *"Itu karena..."* di `0–2s`).
  * `27 Des` (`V67` Watermark Terkunci, `30s`): `2.670` views, avg **`23,75%`** (`7s`), completion `5,10%` (`145`), 3s hold `712`, kurva `100% → 68% → 41% → 32%`.
  * `26 Des` (`V66` 1 Halaman Landscape, `31s`): `8.188` views, avg **`23,58%`** (`7s`), completion **`5,31%`** (`437`), 3s hold `2.134`, kurva `100% → 67% → 40% → 30%`.
  * `25 Des` (`V65` Romawi→Angka, `39s` / `38s` FB): `2.376` views, avg `13,44%` (`5s`), completion **`2,08%`** (`58`), 3s hold `493`, kurva `100% → 64% → 34% → 23%` — bukti kuat durasi `≥35–38s` menjatuhkan completion ke `2%`.
  * `24 Des` (`V64` Kunci Kontrak, `37s`): `3.592` views, avg `18,59%` (`6s`), completion `3,98%` (`150`), 3s hold `911`, kurva `100% → 68% → 37% → 29%`.
* **Data CSV Export `28 Des 2026` (Pekan `21–27 Des`):** `V62` Kertas F4 (`Sel 22 Des`, `32s`) tembus **`132.336` views** (`1.679 saves`, `292 shares`, `109 komen`, AVD `9,69s`), `V63` SmartArt (`Rab 23 Des`, `33s`) **`35.122` views** (`322 saves`, `64 komen`, AVD `9,19s`), `V61` Edit PDF (`Sen 21 Des`, `32s`) **`20.884` views** (`161 saves`, AVD `9,62s`); slot **Minggu** tetap terendah (`median 2.025` sepanjang Des).
* **Keputusan Aktif (`v0.6.21`):**
  1. Kunci batas keras durasi total tetap **`30–32 detik`** (patokan retensi `23%+` `V66/V67`) + wajib `hookSize >= 70px` & visual bencana langsung di `0–2s` (nol teori).
  2. Terapkan **CTA Gabungan Reuse Opsi 1** (`cta-reuse-opsi1.mp3` `3,53s` + `cta-reuse-opsi1.words.json` + `cta-reuse-opsi1-overlay.png` di `y 1326–1485` + auto-rotate 9 klip CTA terkurasi di `_broll/cta-rotation.json` + `HP-Framing-Guide-9x16.png`) agar kalimat `"MAU"` + `"Berlangganan"` masuk di `< 5 detik` akhir **tanpa menambah durasi total** dan **tanpa generate VO CTA berulang**.
  3. **Slot Eksperimen *Unexpected MS Word* (`1×/mgg` Minggu `19:00 WIB`):** Diputuskan untuk menyisipkan 1 slot eksperimen per minggu di hari Minggu (median terendah `2.025`), sementara rencana antrean harian `V72–V76` tetap disimpan dan daftar kandidat terverifikasi Word `16.0.20625` dicatat di `episode-log.md` untuk dimatangkan script & visualnya menyusul.

## Snapshot Milestone `5.000+ Followers` & Aktivasi Subscriptions (`23 Des 2026`)

* **First Milestone Tercapai (`5.000+ followers`):** Target awal `5.000 followers` tercapai pada `23 Des 2026`, sehingga fitur **Facebook Subscriptions (Berlangganan)** resmi aktif di profil FB Dhana (tier terendah).
* **Aturan Funnel Subscriptions (`v0.6.16`):**
  * **Pinned Comment** tetap **100% murni CTA komen gratis (`"MAU"`)** agar volume komentar & distribusi non-follower tidak turun.
  * **Ajakan Berlangganan (tanpa menampilkan nominal biaya)** ditempatkan secara halus di bagian akhir **Caption FB** (paragraf ke-3 sebelum hashtag) dan/atau baris PS di **Pesan DM** untuk menawarkan akses **Gudang 1-Pintu Google Drive** (`23` aset `V41–V64` + update harian), **konsultasi ringan alur kerja & sistem kantor** (jembatan menuju ekspansi ke aplikasi kantor lain & jasa/produk sistem), serta prioritas request tutorial.
  * **Custom Stickers (`5` PNG transparan `512×512`):** Tersimpan di `channels/solo-builder/_sticker/` untuk di-upload ke fitur Custom Sticker FB Subscriptions.
* **Target Milestone Berikutnya:** `10.000 followers` & Goal awal **`25 Subscribers`** (hadiah pack eksklusif dokumen kantor), dengan porsi konten tetap **100% Microsoft Word (`7×/mgg`)** dan Prime Time terkunci di **Jumat & Sabtu (`19:00 WIB`)**.
* **Jadwal Produksi Libur & Evaluasi (`24 Des 2026`):** Tambah slot produksi **`V68` (Senin, `28 Des 2026 | 19:00 WIB`)** karena user libur pada tanggal tersebut (melanjutkan **`V67` Minggu, `27 Des 2026`**), dan **evaluasi performa berikutnya dimulai Selasa, `29 Des 2026`**.

## Snapshot Audit CSV `7–21 Des 2026` (`21 Des 2026`)

* **Validasi Standar `v0.6.13`:** Setelah `V54–V56` jatuh (`641–1.739` views), kembali ke klaster dokumen visual kuat + Hook `0–5s` + B-Roll CTA + 5 hashtag baku langsung membalikkan hasil: **`V57`** (Bingkai Surat, `29s`): **`11.238` views** (`+0,6x`, AVD `8,65s` / `29,8%`, `138` saves `1,23%`, `23` shares); **`V59`** (4 Foto Lampiran, `32s`): **`28.421` views** (`+2,2x`, AVD `8,40s` / `26,3%`, `220` saves, `42` shares, `44` komen); **`V58`** (Tabel Pindah Halaman, `32s`): `5.351` views (`-1,2x`, AVD `5,40s`, `63` saves `1,18%`, klik solusi pertama agak lambat di `6,40s` & hasil pertama di `11,84s`).
* **Ekor Panjang Lama:** `V49` (Kop Surat) mencapai **`161.857` views** (`+4,7x`, AVD `10,00s`, `1.720` saves, `290` shares); `V51` (TTD Transparan) naik ke **`56.179` views** (`+1,8x`, AVD `8,47s`, `494` saves).
* **Insiden Minggu 20 Des & Penyesuaian Jadwal:** Karena video terjadwal Minggu belum ter-upload, user mengupload Reel darurat (*6 Shortcut Word*, `30s`, listicle tanpa template/funnel & 8 hashtag campur → `303` views, AVD `4,49s`, `-0,5x`) untuk menjaga *streak* 60 hari. Video Edit PDF (`video-60-word-edit-pdf-langsung`) digeser menjadi **`V61` (`Senin, 21 Des 2026 | 19:00 WIB`)**, dan sistem ditambah **auto-copy output final + thumbnail ke GDrive** (`G:\My Drive\PRO-Shorts-Studio-Exports\`) agar selalu bisa diakses dari HP/device lain.
* **Konfirmasi Audit Prime Time 30 Hari (`21 Nov–20 Des 2026`, `40` Reels; & Era `v0.6` `1–20 Des`, `20` Reels — `21 Des 2026`):**
  * **Minggu (`Min`) TERBUKTI DI LUAR PRIME TIME:** Di 30 hari penuh (`n=7`), **Avg `834`**, **Median `303`**, **AVD `5,77s`** (`0/7` tembus `2.500` views); di era `v0.6` (`n=3`), **Avg `1.571`**, **Median `1.930`**, **AVD `4,73s`** (terendah dari semua hari!).
  * **Peringkat Hari Era `v0.6` (`1–20 Des`, `n=3`/hari kecuali Senin `n=2`):** **Sabtu** (Med `28.421`, Avg `67.577`, AVD `9,51s`) · **Kamis** (Med `11.238`, Avg `63.517`, AVD `8,66s`) · **Jumat** (Med `5.351`, Avg `20.780`, AVD `7,81s`; Word-only Avg `30.765`) · **Senin** (Med/Avg `4.973`, AVD `7,21s`) · **Selasa** (Med `1.739`, Avg `54.700` krn 1 outlier `V49`) · **Rabu** (Med `1.626`, Avg `1.804`, AVD `7,03s`) · **Minggu** (Med `1.930`, Avg `1.571`, AVD `4,73s`).
  * **Keputusan Lock Prime Time (`v0.6.15`):** Kunci **Jumat & Sabtu (`19:00 WIB`)** sebagai **Prime Time Inti** untuk 2 batch terbaik mingguan (didukung **Kamis** sebagai *Pre-Prime/Launching Pad*); **Minggu & Rabu** diturunkan menjadi slot **Non-Prime** (jangan taruh episode terbaik di Minggu/Rabu).

## Keputusan Aktif & Target Milestone (16 Des 2026)

* **Keputusan Koreksi Audit 16 Des 2026 TERKUNCI (`v0.6.12` — Kembali ke Pola Pemenang `V47/V49`):**
  * **Batalkan *Over-Correction* `v0.6.10`:** Kembalikan Hook Agitasi + kalimat pemutus (`"Stop..."`, `0–4,6s`) → Klik Solusi Pertama di Zona Emas **`4,8–5,8s`** (jangan `< 3,5s` seperti `V54/V55` yang menjatuhkan AVD ke `5,5–6,1s`, dan jangan `> 7,0s` seperti `V53`), durasi **`31–32s`**, dan fokus klaster **Dokumen/Surat/Laporan Resmi `3–4 langkah` bernilai Template** (kurangi utility 1-klik kecil).
  * **Pertahankan Pemenang:** Tetap 100% Microsoft Word (`7×/mgg`), `action start 0.15s` khusus gerak konflik visual, B-Roll CTA Akhir (`2,5–3,6s`) + `bonus-card-overlay.png`, 5 hashtag pemenang (`#word #belajarword #tipsword #adminkantor #kerjaadmin`), dan 0% bocor langkah di Caption FB.
* **Keputusan Audit 14 Des 2026 (Masih Aktif):**
  * **Porsi Pilar Reel Malam (`19:00 WIB`):** **100% Microsoft Word (`7/7` Word)** selama momentum Word masih panas (`507K+` views dalam 13 hari Des; 3 hit `100K+` seluruhnya Word). Tahan konten Excel/PPT hingga momentum Word mencapai milestone `5.000+ followers` (setelah `V46` Excel kembali mencatat AVD terendah `4,63s` / completion `2,71%`).
  * **Target Milestone (`Update 23 Des 2026`):** First Milestone **`5.000 followers`** **TERCAPAI** (`23 Des 2026`); Facebook Subscriptions aktif di tier terendah. Target berikutnya: **`10.000 followers`** & **`25 Subscribers`**.
  * **Foto Pagi:** pertahankan ringan setiap pagi untuk menjaga *streak* `58+` hari & pemanasan komentar sebelum Reel jam `19:00 WIB`.
  * **Platform Aktif:** Facebook Reels (`FB Pribadi Dhana`), tetap rutin 1 video per hari (tanpa menurunkan frekuensi produksi). TikTok ditunda sampai user siap.

## Data Benchmark Episode (`V41`–`V55`)

* **Mega-Hit Word `100K+` (semua `32s`, klik solusi `5,1–5,5s`, B-Roll Wajah Dhana di CTA Akhir, `#adminkantor #kerjaadmin`):**
  * `V43` (Word Titik Dua Rapi, 32s): **`173,8K` views** (`3.087` saves `1,78%`, `394` shares, AVD `9,74s` / `30,4%`, dist `+4,6x`).
  * `V47` (Word Tanda Tangan Rapi, 32s): **`170,9K` views** (`3.247` saves `1,90%`, `434` shares, AVD `11,56s` / `36,1%`, completion `11,08%`, dist `+4,1x`).
  * `V49` (Word Kop Surat Anti-Geser, 32s): `116,9K` (14 Des) → **`130,2K` views** (16 Des, `+13,3K`, `1.384` saves `1,06%`, `216` shares, AVD `9,66s` / `30,2%`, dist `+3,8x`, `bonus-card-overlay.png`).
* **Pelajaran Retensi & Audit 16 Des (`V48`, `V50–V55`):**
  * `V51` (Word Foto TTD Transparan, 31s, non-B-Roll): `19,5K` (14 Des) → **`37,6K` views** (16 Des, `+18,1K` dalam 2 hari! AVD `8,23s`, dist `+1,1x`) — bukti kuat *delayed tail* & kekuatan klaster dokumen surat resmi.
  * `V48` (Word Titik Formulir, 32s): **`9,2K`** (AVD `7,30s`, save `1,27%`); `V50` (Halaman Kosong, 31s): `5,5K` (AVD `7,54s`); `V52` (Pas Foto CV, 35s): `3,3K` (AVD `8,48s`, dist `+0,2x`).
  * `V53` (Paste ChatGPT, 32s): `1,87K` (AVD `5,11s`, dist `-1,6x`) — klik solusi terlalu lambat (`9,25s`) + hashtag `#microsoftword #trikword`.
  * `V54` (Tabel Melebar, 28s, 14 Des): **`560` views** (AVD `6,12s`, dist **`-2,3x`**, save `1,43%`) — hook terlalu singkat (`1,7s` → klik `2,6s`), caption bocorkan langkah `AutoFit to Window`, hashtag `#microsoftword #trikword`, tanpa `bonus-card-overlay.png`.
  * `V55` (Spasi Ganda, 28s, 15 Des, umur 16 jam): **`1.412` views** (AVD `5,50s`, dist **`-0,1x`**, save `1,13%`, share **`0,35%`** rekor!) — hashtag & caption sudah bersih sehingga distribusi pulih, namun AVD drop karena hook datar `1,6s` → klik `2,7s` + durasi `28s`.
  * Excel/PPT pembanding: `V41` (`503`), `V42` (`524`), `V44` (`811`), Excel `V46` (`3,2K`, `AVD 4,64s`, dist `-1,2x`), PPT `V45` (`2,48K`, `AVD 4,35s`).
* **Target Performa Pantauan:** AVD `9–11 dtk` (mengejar `8–10+ dtk`), completion `>6%` (`>7–10%`), sinyal awal `save ÷ views > 1%`.

## Status Implementasi Toolchain

| Item | Status |
| :--- | :--- |
| Log episode anti-duplikat & Bank Ide Excel/Word/PPT/PDF (`references/episode-log.md`) | ✅ |
| Folder File Latihan Gratis + Auto-Sync GDrive (`G:\My Drive\File Latihan Admin - Dhana\`) | ✅ |
| Generator VO + Trim Silence + Alignment otomatis (`tools/gen-short-vo.mjs` `--keep-punct`) | ✅ |
| Render clean MP4 CapCut-safe (`render.mjs`), Auto-SFX `.sfx.json`, Finishing (`finish.mjs`) | ✅ |
| Library Full-Screen Office 9:16 (`office-base.css`, `office-core.js`, `office-excel/word/ppt.js`) | ✅ |
| Modul Menu Bertingkat Asli Office + Kursor Cross↔Panah (`scenes/_lib/office/office-menus.js`) | ✅ |
| Auto-Push Publish Pack 1-Tap Copy + Cover `1:1` ke Notion HP (`4295466f-b5d4-8177-9416-e96f710fc994`) | ✅ |
