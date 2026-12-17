---
name: reel-economy-packaging
description: >-
  Workflow 4 tahap riset lingkungan Suggested, kontrol survivorship,
  penguncian kemasan sebelum script, dan pencatatan ledger per episode untuk
  Reel Economy di YouTube. Terpisah dari reel-economy-studio dan tidak
  menjanjikan kenaikan CTR.
---

# Reel Economy Packaging (`v0.2.0`)

Workflow 4 tahap untuk memilih topik dan mengunci kemasan (judul + thumbnail) **Reel Economy** berdasarkan peta lingkungan *Suggested*, pembandingan *outlier* dan *kontrol survivorship* di halaman publik, kesesuaian isi 20 detik pertama, serta pencatatan performa per episode.

> **Status Keterhubungan:** Skill ini **berdiri sendiri** dan **terpisah** dari [reel-economy-studio](file:///d:/PROYEK/PRO-Shorts-Studio/.agents/skills/reel-economy-studio/SKILL.md). Jangan menghubungkan atau mengubah aturan/GATE di `reel-economy-studio` tanpa persetujuan eksplisit Mr. Dana.
>
> **Batasan Epistemik (WAJIB):** Lihat [references/evidence-and-limits.md](file:///d:/PROYEK/PRO-Shorts-Studio/.agents/skills/reel-economy-packaging/references/evidence-and-limits.md). Seluruh pola visual/judul hanya berstatus **hipotesis uji**, bukan rumus. Dilarang menyatakan sesuatu sudah pasti berhasil atau menjanjikan CTR/view naik.

---

## Struktur Referensi & Alat

* [references/evidence-and-limits.md](file:///d:/PROYEK/PRO-Shorts-Studio/.agents/skills/reel-economy-packaging/references/evidence-and-limits.md) — Pemisahan **Temuan Terverifikasi** vs **Hipotesis** & aturan penyajian.
* [references/ledger.md](file:///d:/PROYEK/PRO-Shorts-Studio/.agents/skills/reel-economy-packaging/references/ledger.md) — Buku catatan performa (24/48/72 jam & hari ke-7) per episode, tanpa ambang sukses buatan.
* [references/case-ep03.md](file:///d:/PROYEK/PRO-Shorts-Studio/.agents/skills/reel-economy-packaging/references/case-ep03.md) — Kasus aktif pertama: riset fakta primer 1933, kontrol survivorship, dan kemasan usulan Ep. 03.
* [tools/outlier-multiple.mjs](file:///d:/PROYEK/PRO-Shorts-Studio/tools/outlier-multiple.mjs) — Skrip lokal baca-saja (tanpa dependensi/jaringan) untuk menghitung kelipatan `views / median` per channel (`n >= 4`) berdampingan dengan view absolut dan ukuran sampel.
* **Alat Opsional (`references/optional/`):**
  * [ctr-sim.mjs](file:///d:/PROYEK/PRO-Shorts-Studio/.agents/skills/reel-economy-packaging/references/optional/ctr-sim.mjs) — Simulasi tampilan ukuran `168×94px` & `360×202px` (opsional, bukan syarat wajib).
  * [packaging-rubric.md](file:///d:/PROYEK/PRO-Shorts-Studio/.agents/skills/reel-economy-packaging/references/optional/packaging-rubric.md) — Checklist kelayakan visual subjektif lama (opsional).
  * [prompt-playbook.md](file:///d:/PROYEK/PRO-Shorts-Studio/.agents/skills/reel-economy-packaging/references/optional/prompt-playbook.md) — Panduan base plate 5 blok apabila memakai `image-generator` (opsional).

---

## Alur Kerja 4 Tahap & Gerbang Konfirmasi

### Tahap 1 — Peta Lingkungan *Suggested* + **Kontrol Survivorship**
* **Input:** Top 5–10 `"Content suggesting this video"` dari YouTube Studio episode sebelumnya + kata kunci klaster sejarah terkait.
* **Proses:**
  1. Kumpulkan data halaman publik `/watch` & `/videos` (tanpa login, tanpa scraping akun) dan simpan ke JSON lokal `[{channel, title, views, url, publishDate}]`.
  2. Jalankan `node tools/outlier-multiple.mjs --in <data.json>` (minimal `4` video per channel; channel `< 4` video dilaporkan sebagai `thin` dan dilewati).
  3. Catat **outlier (`>= 2,0x`)** bersamaan dengan **view absolut, median channel, dan jumlah sampel `n`** (jangan membaca kelipatan tanpa view absolut, terutama jika median channel hanya ratusan).
  4. **WAJIB KONTROL SURVIVORSHIP:** Cari dan inspeksi **`5–8` video bertopik sama dengan performa rendah (`< 1,0x` median channelnya, `n >= 4`)**. Catat judul dan elemen visual thumbnail mereka untuk menguji apakah pola kandidat benar-benar membedakan atau justru juga muncul di video gagal.
* **Output:** Peta klaster topik, fakta primer terverifikasi untuk kandidat topik, serta daftar pemenang vs kontrol `< 1,0x`.

### Tahap 2 — Kunci Kemasan Sebelum Script + **Kontrol Survivorship** *(Gerbang Konfirmasi a)*
* **Input:** Topik terpilih, 10+ fakta primer + URL sumber otoritatif, dan tabel perbandingan pemenang vs `5–8` video kontrol dari Tahap 1.
* **Proses:**
  1. Susun **judul + konsep thumbnail** (`2–4` kata/token, tanpa mengulang kata dari judul). Bila memakai foto arsip publik, cantumkan URL sumber & lisensinya (`Public domain` / `CC`) tanpa mengunduh/menghasilkan gambar lebih dulu.
  2. Uji konsep terhadap hasil **Kontrol Survivorship** Tahap 1: jika pola yang dipakai (`tokoh nyata + klaim kontrarian + jangkar era`) juga ada pada kontrol `< 1,0x`, catat secara eksplisit bahwa desain tersebut adalah **hipotesis uji**, bukan jaminan distribusi.
  3. Cocokkan seluruh klaim judul & thumbnail dengan fakta primer terverifikasi; tandai angka/klaim yang `tidak terverifikasi` dan hindari memakainya di kemasan.
  4. *(Opsional)* Gunakan `references/optional/ctr-sim.mjs` atau `packaging-rubric.md` jika ingin memeriksa keterbacaan ukuran kecil.
* **GERBANG KONFIRMASI (a) — SEBELUM KEMASAN DIKUNCI:** Serahkan usulan kemasan, peta fakta, dan kontrol survivorship kepada **Mr. Dana**. **Dilarang mengunci kemasan atau menulis script penuh sebelum Mr. Dana memilih dan mengonfirmasi.**

### Tahap 3 — Script Menepati Janji `20` Detik Pertama *(Gerbang Konfirmasi b)*
* **Input:** Kemasan yang sudah dikonfirmasi Mr. Dana di Gerbang (a) + fakta primer terverifikasi.
* **Proses:**
  1. Rancang pembukaan **`00:00–00:20` (20 detik pertama)** agar langsung membuka pertanyaan/janji pada judul dan thumbnail secara faktual (termasuk menyebut syarat/pengecualian kunci bila ada, seperti batas `$100` & pengecualian profesi pada EO 6102).
  2. Setelah video/script selesai, lakukan audit ulang: cocokkan seluruh klaim di **judul + thumbnail final** terhadap **isi video final & fakta primer terverifikasi**.
* **GERBANG KONFIRMASI (b) — SEBELUM LAUNCH:** Serahkan hasil audit kesesuaian klaim judul, thumbnail, dan isi video final kepada **Mr. Dana** untuk konfirmasi akhir sebelum publish/Launch.

### Tahap 4 — Ledger Per Episode
* **Input:** Data YouTube Studio dari Mr. Dana pada **24 jam, 48 jam, 72 jam, dan hari ke-7**.
* **Proses:**
  1. Isi baris episode di [references/ledger.md](file:///d:/PROYEK/PRO-Shorts-Studio/.agents/skills/reel-economy-packaging/references/ledger.md): impresi total per titik cek, porsi Browse/Suggested/Search, CTR per sumber & total, AVD (durasi & `%`), serta Top 5 `"Content suggesting this video"`.
  2. Jangan menetapkan ambang sukses/gagal buatan. Gunakan daftar Top 5 `"Content suggesting this video"` baru sebagai input Tahap 1 episode berikutnya.

---

## Aturan Keras

1. **Hanya halaman publik:** Dilarang login akun, membaca cookie pribadi, atau scraping memakai kredensial user.
2. **Tandai `tidak terverifikasi` bila ragu:** Jangan pernah mengarang angka view, median, tanggal, atau fakta sejarah dari ingatan.
3. **Pola = Hipotesis Uji:** Pola judul/thumbnail dari observasi video lain tidak boleh ditulis sebagai rumus pasti.
4. **Dilarang memakai kata terlarang atau janji hasil:** Tidak ada klaim kepastian maupun janji kenaikan CTR atau views.
