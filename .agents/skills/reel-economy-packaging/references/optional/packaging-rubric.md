# Packaging Principles, Rubrik 5 Skor & Log Eksperimen — `youtube-ctr-packaging`

> Diperbarui: **2026-12-16** (`v0.1.0`)
> **Catatan Sistem Label:** Setiap aturan di dokumen ini menggunakan tepat dua label:
> * **`PRAKTIK UMUM`** — prinsip packaging yang lazim dipakai kreator dan sejalan dengan panduan resmi YouTube / praktik industri.
> * **`ASUMSI KHAS CHANNEL`** — keputusan gaya atau alur kerja khusus Reel Economy yang belum diuji.

---

## 1. Daftar Prinsip & Spesifikasi Packaging

| # | Aturan / Prinsip | Label | Rincian & Catatan |
| :--- | :--- | :---: | :--- |
| 1 | **Satu titik fokus utama** | **`PRAKTIK UMUM`** | Setiap thumbnail memusatkan perhatian pada satu subjek/objek utama agar pesan visual langsung tertangkap sekilas tanpa latar ramai. |
| 2 | **Teks maksimal 3–4 kata, tebal & kontras tinggi** | **`PRAKTIK UMUM`** | Gunakan teks singkat (maksimal 3–4 kata), huruf tebal, dan kontras kuat terhadap latar. *(Catatan: aturan praktis kreator, bukan aturan resmi YouTube.)* |
| 3 | **Terbaca di ukuran `168×94px` dan `360×202px`** | **`PRAKTIK UMUM`** | Subjek utama dan teks harus tetap dapat dibaca jelas pada ukuran kecil (*Suggested* `168×94px` dan *Home/Mobile* `360×202px`). *(Catatan: aturan praktis kreator, bukan aturan resmi YouTube.)* |
| 4 | **Wajah / emosi manusia bila relevan** | **`PRAKTIK UMUM`** | Tampilkan wajah atau ekspresi manusia ketika selaras dengan cerita/topik episode untuk membantu menangkap perhatian secara natural. |
| 5 | **Judul & thumbnail saling melengkapi** | **`PRAKTIK UMUM`** | Bangun *curiosity gap* yang jujur: thumbnail memicu rasa ingin tahu visual, judul memberi konteks spesifik tanpa mengulang kata yang sama dari thumbnail. |
| 6 | **Zona badge durasi kanan bawah bebas elemen penting** | **`PRAKTIK UMUM`** | Jaga pojok kanan bawah thumbnail (perkiraan ~15% kanan × ~16% bawah) bebas dari teks atau detail kunci agar tidak tertutup label durasi pemutar YouTube. |
| 7 | **Gaya visual konsisten antar episode** | **`PRAKTIK UMUM`** | Pertahankan benang merah tipografi, kontras, dan nuansa warna antar episode agar penonton mudah mengenali video dari channel yang sama. |
| 8 | **Spesifikasi teknis resmi YouTube** | **`PRAKTIK UMUM`** | Rasio aspek **`16:9`**, resolusi kerja **`1280×720`** (lebar minimum `640px`; YouTube juga menerima/merekomendasikan hingga `3840×2160`), format **`JPG` / `PNG`** *(atau `GIF`)*, batas ukuran file resmi di YouTube Studio komputer hingga **`50 MB`** *(menjaga file `< 2 MB` tetap disarankan agar kompatibel dengan unggah mobile maupun API)*. Sumber: [Google Support — Help Article 72431](https://support.google.com/youtube/answer/72431) *(dicek 16 Des 2026; batas dapat berubah, cek ulang sebelum dipakai)*. |
| 9 | **Kesesuaian isi video final & konfirmasi Launch** | **`PRAKTIK UMUM`** | Seluruh klaim pada judul dan thumbnail wajib cocok dengan isi video final (bukan janji berlebihan/meleset). Wajib meminta konfirmasi Mr. Dana sebelum Launch. |
| 10 | **Pipeline 3 lapis (`Base Plate 0% Teks → HTML → ctr-sim.mjs`)** | **`ASUMSI KHAS CHANNEL`** | Memisahkan visual dasar tanpa teks (arsip/AI) dari tipografi HTML (`tools/html-shot.mjs`) dan pengecekan ukuran kecil (`tools/ctr-sim.mjs`) karena image generator cenderung menghasilkan teks, font, dan wajah yang janggal bila dirender sekaligus. |
| 11 | **Formula prompt 5 blok gelap-editorial + ruang negatif kanan ~45%** | **`ASUMSI KHAS CHANNEL`** | Keputusan gaya visual khusus Reel Economy (estetika fotografi/arsip fisik gelap + 1 warna aksen + ruang kosong sisi kanan untuk tipografi HTML). |

---

## 2. Rubrik 5 Skor (Checklist Kelayakan Internal)

> **Catatan Penting:** Skor rubrik di bawah ini adalah **penilaian subjektif agent** yang dipakai sebagai checklist kelayakan dasar sebelum diserahkan ke Mr. Dana — **bukan prediksi performa** dan **bukan pengganti data CTR nyata**.

Skala tiap kriteria: `1` (perlu rombak) · `2` (ada catatan penting) · `3` (layak / memenuhi prinsip).

| # | Kriteria Checklist | Apa yang Diperiksa Saat Inspeksi Visual (`read_file`) | Skor (`1–3`) |
| :--- | :--- | :--- | :---: |
| 1 | **Keterbacaan Ukuran Kecil (`168×94px` & `360×202px`)** | Apakah subjek utama dan teks (maks 3–4 kata) terbaca jelas tanpa menebak-nebak pada `168×94px` dan `360×202px`? | `/3` |
| 2 | **Titik Fokus, Kontras & Squint Test** | Apakah hanya ada 1 titik fokus yang jelas dan kontrasnya tetap terpisah kuat dari latar gelap maupun terang (termasuk versi blur)? | `/3` |
| 3 | **Zona Aman Badge Durasi & Spesifikasi Teknis** | Apakah pojok kanan bawah bersih dari teks/detail penting, rasio `16:9`, resolusi `≥ 1280×720`, format `JPG`/`PNG`, dan ukuran file aman? | `/3` |
| 4 | **Pelengkapan Judul–Thumbnail & Kesesuaian Isi** | Apakah judul melengkapi thumbnail tanpa mengulang kata yang sama, dan seluruh klaim cocok dengan isi video final? | `/3` |
| 5 | **Konsistensi Gaya & Kebersihan Visual** | Apakah gaya visual konsisten dengan identitas channel dan bebas artefak teks, font, wajah, atau tangan yang janggal? | `/3` |

*Catatan tambahan:* Fitur **Test & Compare** di YouTube Studio dapat digunakan sebagai opsi evaluasi berbasis data di masa depan ketika volume impresi channel sudah mencukupi, namun bukan bagian dari alur wajib skill ini.

---

## 3. Log Eksperimen *(Catatan Opsional)*

Ruang catatan opsional untuk mendokumentasikan tanggal penerapan, pasangan judul/thumbnail, dan angka CTR yang diamati Mr. Dana di YouTube Studio (tanpa syarat otomatis untuk mengubah label aturan):

| # | Tanggal | Episode | Thumbnail & Judul | CTR / Catatan yang Diamati Mr. Dana |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `2026-12-16` | Ep. 02 (`rfu2WiykfIE`) | `thumbnail_16x9_swap.jpg` (*"THEY WATCHED YOU"*) + `The Secret Surveillance Behind Your Credit Score` | *(Baru diterapkan 16 Des 2026 — isi angka CTR/impresi menyusul saat dicek Mr. Dana di YouTube Studio.)* |
