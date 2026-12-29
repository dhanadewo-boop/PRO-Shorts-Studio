---
name: shorts-visual-studio
description: >-
  Gunakan untuk memproduksi Reels tutorial admin kantor (fokus Microsoft Word)
  channel Solo Builder di Facebook Reels dengan motion graphic 9:16. Bukan
  untuk video psikologi YouTube Shorts (daily-psychology-studio) atau
  dokumenter ekonomi 16:9 YouTube (reel-economy-studio).
---

# Shorts Visual Studio (`v0.6.23`)

Workflow produksi Reels tutorial admin kantor (9:16, Full-Screen Office HTML) untuk **Solo Builder (`Dhana`)** di Facebook Reels.
Lihat metrik, target milestone, dan keputusan gate aktif di `references/status.md`; riwayat versi di `references/changelog.md`; angka teknis, template, dan CLI di `references/production-spec.md`.

## Aturan Dokumen & Pembaruan

1. Angka teknis (durasi, timing hook/klik, koordinat safe zone, warna, level audio, template DM/caption, CLI) hanya ditulis di `references/production-spec.md`.
2. Snapshot audit & keputusan bertenggat waktu dicatat bertanggal di `references/status.md`.
3. Perubahan aturan mengikuti `../UPDATE-PROTOCOL.md`.

## Aturan Inti

1. **4 Gerbang ACC Hard Stop (WAJIB):** Dilarang menjalankan produksi E2E sepihak meski user berkata *"gas"*; berhenti di `GATE 0`, `GATE 1`, `GATE 2`, dan `GATE 3`.
2. **Zero-Skip & Akurasi Menu Office Asli (WAJIB):** Tunjukkan jalur penuh dari Tab Ribbon → Tombol → Dropdown Level 1 → Flyout Level 2 → Dialog Popup → OK (`office-menus.js`), tanpa melompati sub-menu atau menggantinya dengan shortcut 5 tombol rumit, dan pakai kursor Cross (`╋`) di sel vs Panah (`↖`) di menu agar pemula tidak tersesat. Jika episode menampilkan atau menyebut shortcut keyboard (terutama kombinasi tombol fungsi `F1–F12`), wajib menyertakan variasi `Fn` (mis. `Shift + F3` atau `Fn + Shift + F3`) sebagai pengaman bagi pengguna keyboard yang mengunci tombol fungsi ke tombol media, tanpa menyebut kata *"laptop"* di VO maupun hook.
3. **Bilingual Cerdas & Hemat Kredit (DILARANG istilah kaku / kata "laptop"):** Narasi VO & hook memakai bahasa Indonesia sehari-hari tanpa menyebut *"laptop"* (selalu PC kantor/komputer), sementara tombol menu di layar tetap berbahasa Inggris Office asli dengan penjelasan maknanya; hindari elipsis `...` agar kredit ElevenLabs hemat dan `--keep-punct` rapi.
4. **Hook Konflik 0–2s, Overlay STOP, Zona Emas Klik Pertama & CTA Reuse:** Buka frame `0.00` dengan objek masalah **di-zoom ketat (`0%` halaman mini jauh atau ruang kosong `>50%`)**, teks konflik besar (`hookSize` default terkunci di `_channel-defaults.json`), dan gerak gagal nyata + **minimal `2–3 SFX` di `0.15–1.90s`** tanpa kalimat penjelas teori di `0–2s`; saat momen *STOP / SALAH* wajib gunakan komponen bawaan `dir.setStopOverlay` (`#wn-stop-overlay` silang transparan agar teks salah tetap terbaca) + **`office-kit/wrong-alert`** (dilarang membuat badge solid custom), serta **`office-kit/correct-ding`** / `success-chime` untuk hasil benar (`production-spec.md` §5 & `ATURAN-NATIVE.md`); tuntaskan agitasi konflik + 1 kalimat pemutus pendek (*"Stop..."*) sebelum klik solusi pertama masuk di zona emas (`production-spec.md` §5.5); tutup solusi dengan Live Proof (*ketik ulang/edit*) dan CTA reuse akhir (`cta-reuse-opsi1.mp3` + rotasi B-Roll wajah Dhana + `cta-reuse-opsi1-overlay.png` + `bonus-card-overlay.png`, `0%` B-Roll di awal, tanpa melebihi total durasi target), serta **DILARANG** membocorkan langkah solusi di Caption FB. Tombol **Simpan** di Studio hanya menyimpan nilai episode berjalan (tidak menimpa `_channel-defaults.json`).
5. **100% Data Dummy & File Latihan Gratis:** Seluruh data visual wajib fiktif (`PT. ONE PIECE INDONESIA`, `production-spec.md` §3.5), dan setiap episode menghasilkan file latihan asli di `_shared-files/` (`.xlsx` 3 tab untuk Excel atau `.docx` untuk Word) yang tersinkron ke Google Drive.
6. **Guard API ElevenLabs & Funnel Tanpa Link Publik (WAJIB):** Jika `tools/gen-short-vo.mjs` gagal pada akun default (`HTTP 402`/kuota habis), berhenti dan tanyakan user — **DILARANG** pindah ke `--account` lain sepihak. **DILARANG** menaruh link `lynk.id` di Pinned Comment maupun Balasan Publik; kirim link hanya lewat Pesan DM dengan judul file di Baris 1 (`production-spec.md` §5.5).
7. **VO-First, Pace Guard, 2-Layer Layout & Frekuensi Upload:** Sinkronkan seluruh klik/animasi/SFX ke `words.json`, pastikan pace bicara VO memenuhi batas minimal (`production-spec.md` §5.5 & `tools/gen-short-vo.mjs` `[PACE]` guard) sebelum menyusun scene, patuhi pemisahan Full-Bleed vs Strict Safe Zone + Zoom-Hold (`production-spec.md` §2), dan batasi upload maksimal 1 video per hari untuk mencegah kanibalisasi.
8. **Acuan Visual Word Native (`V66+`):** Setiap produksi video Word wajib membaca `channels/solo-builder/_brand/ATURAN-NATIVE.md` (cek Daftar Komponen Lolos, aturan safe zone saat aksi `x 70–930, y 250–1660` tanpa celah atas, larangan overview terlalu kecil & segmen statis > `1,5s`, dan acuan Word asli) sebelum menyusun scene.

## Alur Produksi

### Langkah 1 — Pilih Ide (`GATE 0`) → Paket Pra-Produksi (`GATE 1`)
* Baca `references/episode-log.md` dan *live-scan* `scenes/` serta `channels/solo-builder/`.
* **GATE 0:** Ajukan 3 kandidat ide 100% Microsoft Word (lulus Tes Universalitas Admin, prioritaskan klaster Dokumen/Surat/Laporan Resmi 3–4 langkah dengan kontras visual tinggi + hadiah Template siap pakai, non-Mail Merge/Label, hindari utility 1-klik kecil) + rencana file `.docx` fiktifnya → tunggu user memilih 1 ide (lewati ke GATE 1 jika user sudah menunjuk ide).
* **GATE 1:** Susun paket teks lengkap sesuai format serah-terima di bawah, cek kesesuaian durasi & target (`production-spec.md` §5.5), lalu berhenti untuk ACC sebelum mencatat `episode-log.md`.

### Langkah 2 — File Latihan, Cover Terpadu & Draf `publish-pack.md`
* Baca `references/production-spec.md` §1 & §5.5 saat menjalankan Langkah 2 (dikerjakan segera setelah GATE 1 ACC agar user bisa menyiapkan blok Lynk.id secara paralel).
* Buat file latihan asli di `_shared-files/` (auto-sync ke Google Drive) + **1 file Cover Terpadu (Cover Produk Lynk.id = Cover Reels FB)** ke `channels/solo-builder/_brand/` menggunakan subagent **`image-generator`** (Nano Banana, gaya visual Word biru cerah ber-glow & kartu miring 3D; fallback HTML `tools/html-shot.mjs` hanya bila server `image-generator` gagal/503) mengikuti kerangka tetap & aturan teks di `production-spec.md` §5.6.
* Tulis draf `publish-pack.md` mengikuti heading baku parser `PublishPackPanel.jsx` dengan placeholder `[MENUNGGU LINK SHARE GDRIVE]` & `[MENUNGGU LINK LYNK.ID]`.

### Langkah 3 — Generate VO Body, Gabung CTA Reuse & Forced Alignment
* Tulis `script.txt` **khusus isi Body (Hook + Solusi + Live Proof, tanpa kalimat CTA)** jika memakai CTA reuse (`channels/solo-builder/_brand/cta-reuse-opsi1.mp3`), lalu jalankan `tools/gen-short-vo.mjs` (atau `--trim-only --run` untuk MP3 manual). Skrip otomatis menyambungkan `cta-reuse-opsi1.mp3`, menggabungkan `words.json`, merotasi B-Roll di `_broll/clips/`, dan menyisipkan `cta-reuse-opsi1-overlay.png` (`production-spec.md` §5.5 & §6).

### Langkah 4 — Scene HTML Full-Screen Office & Preview (`GATE 2`)
* Baca `references/production-spec.md` §2–§6 saat menyusun Langkah 4.
* Bangun `scenes/<slug>.html` dengan `scenes/_lib/office/`, sinkron ke `words.json`, wajib gunakan `dir.setStopOverlay` + `office-kit/wrong-alert` untuk momen *STOP/SALAH* dan `office-kit/correct-ding` / `success-chime` untuk hasil benar, pakai palet `sfx/office-kit/` (rotasi take, sync `sfx/_sfx-peaks.json`) dan volume terkalibrasi (`production-spec.md` §5).
* Render `--preview --guides` mencakup Dropdown Level 1, Flyout Level 2, Dialog Popup, Zoom-Hold, dan posisi klik tombol OK (`0 QA warnings`).
* Salin SFX non-nol ke `project.json → sfxCues`, auto-isi `project.json → thumbnail`, sertakan blok **Rekomendasi Volume BGM & SFX**, lalu tampilkan preview PNG ke user dan berhenti untuk ACC GATE 2.

### Langkah 5 — Render Clean MP4 & Finishing Final
* Setelah GATE 2 ACC, render Clean MP4 (`render.mjs`) dan jalankan `engine/finish.mjs` untuk menghasilkan `Final_NoBGM_9x16.mp4` dan/atau `Final_WithBGM_9x16.mp4`, lalu salin Cover Terpadu `_brand/video-<NN>-product-cover.png` menjadi `thumbnail_9x16.png` agar otomatis tersalin bersama MP4 final + `publish-pack.md` ke folder GDrive `paths.finalExportsDriveDir` via `engine/export-sync.mjs`.

### Langkah 6 — GDrive → Lynk.id → Publish Pack & Notion HP (`GATE 3`)
* Baca `references/production-spec.md` §5.5 untuk template Caption, Pinned Comment, Balasan Publik, Pesan DM, dan target Notion HP.
* **1.** User membagikan file GDrive (`Anyone with the link = Viewer`), mengonversi Direct Link & men-duplicate blok produk di tab `Publish Pack` Studio (`PSS-start.bat`), lalu memasukkan link final `lynk.id/dhana_mulya/...` (atau mengirimnya di chat).
* **2.** Finalisasi 4 blok copy-paste (`Caption`, `Pinned Comment`, `Balasan Publik`, `Pesan DM` dengan judul di Baris 1) ke `publish-pack.md` sesuai standar Funnel Komentar → DM tanpa link publik.
* **3.** Auto-upload Cover Terpadu via `notion-create-file-upload` dan push 1 kartu toggle 1-tap Copy paling atas ke halaman Notion HP (`production-spec.md` §5.5).

## Gerbang Produksi

| Gerbang | Fokus | Bisa di Chat? | Butuh Agent? |
| :--- | :--- | :--- | :--- |
| **GATE 0** | Pilih 1 dari 3 ide Word universal | Parsial (cek log manual) | Ya (*live-scan* `scenes/` & `channels/solo-builder/`) |
| **GATE 1** | ACC Script VO, Keyword Visual, Jalur Klik, Banner, B-Roll & Rencana File | **Ya** (susun paket teks lengkap) | Untuk tulis file `.docx`, Cover Terpadu, & draf `publish-pack.md` |
| **GATE 2** | ACC Preview PNG (`--guides`), `sfxCues`, `thumbnail`, & Rekomendasi Mix | Tidak | **Ya** (VO, `render.mjs --preview --guides`, audit visual) |
| **GATE 3** | Final `publish-pack.md` (link GDrive/Lynk.id) & Push Notion HP | Parsial (susun teks DM/caption) | Ya (upload Cover Terpadu & push Notion HP) |

### Format Serah-Terima GATE 1

```text
Skill: shorts-visual-studio v0.6.23
## Topik, Pilar & Rencana File Latihan Gratis
## Rekomendasi B-Roll CTA Akhir
## Script VO 1 Paragraf
## Tabel Keyword Visual per Bagian VO
## Tabel Jalur Klik Asli (Exact Office Click Path)
## Peta Banner Instruksi
## Checklist GATE 1 (Ya/Tidak)
```

Checklist wajib di akhir GATE 1 (diturunkan dari aturan di atas):
- Topik 100% Microsoft Word (1 masalah spesifik, universal semua admin, klaster Dokumen/Surat/Laporan Resmi 3–4 langkah bernilai Template, bukan utility 1-klik kecil, non-Mail Merge/Label)? (`Ya/Tidak`)
- Data contoh 100% dummy (`PT. ONE PIECE INDONESIA`) + ada rencana file latihan/template `.docx` siap pakai? (`Ya/Tidak`)
- Hook pembuka memakai objek masalah zoom ketat (0% halaman mini/ruang kosong >50% di `0–2s`) + teks konflik `hookSize >= 70` + gerak gagal & minimal `2–3 SFX` di `0.15–1.90s` (`production-spec.md` §5.5)? (`Ya/Tidak`)
- Narasi hook menuntaskan agitasi konflik + 1 kalimat pemutus pendek (*"Stop..."*) sehingga klik solusi pertama masuk di zona emas (tidak terlalu cepat & tidak terlambat, `production-spec.md` §5.5) + Caption FB 0% bocorkan langkah? (`Ya/Tidak`)
- Nama tombol menu layar persis bahasa Inggris Office asli & 0% sub-menu dilewati (Ribbon → Dropdown → Flyout → Dialog → OK)? (`Ya/Tidak`)
- Bahasa VO 100% Indonesia sehari-hari (0 istilah teknis kaku, 0 kata *"laptop"*, 0 jargon developer, tanpa `...` hemat kredit)? (`Ya/Tidak`)
- Ada Live Proof sebelum CTA + B-Roll wajah Dhana di CTA akhir (0% B-Roll di `0–3s`) + `bonus-card-overlay.png` + CTA pendek `"MAU"`/`"CEK"`? (`Ya/Tidak`)

## Aturan Lingkungan

Jika tidak ada akses shell/folder/Notion, kerjakan sampai gerbang terakhir yang bisa dijalankan, serahkan sebagai teks siap-tempel, lalu berhenti.
