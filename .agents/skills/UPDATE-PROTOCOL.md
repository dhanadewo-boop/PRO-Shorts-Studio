# Protokol Pembaruan Skill (Shared)

Berlaku untuk seluruh skill produksi (`daily-psychology-studio`, `shorts-visual-studio`, `reel-economy-studio`) di `.agents/skills/`.

## Aturan Tiap Evaluasi

1. **(a) Ubah aturan hanya di tempatnya:**
   * Aturan alur kerja, prinsip tetap, gerbang ACC, dan checklist hanya diubah di `SKILL.md`.
   * Menjaga `SKILL.md` tetap ramping (`≤ ~200 baris`) dengan detail panjang berada di `references/`.
2. **(b) Ubah angka teknis hanya di spec:**
   * Durasi, jumlah kata/karakter, koordinat safe zone, ukuran font, level BGM/SFX (`vol`/`dB`), daftar template, dan perintah CLI hanya diubah di `references/*-spec.md`.
   * Tidak menduplikasi angka teknis ke badan `SKILL.md` atau file lain; gunakan pointer (`lihat references/<spec>.md`).
3. **(c) Catat 1 baris changelog & naikkan versi:**
   * Tambahkan tepat **1 baris** baru secara kronologis di bagian paling bawah `references/changelog.md` dengan format `* **vX.Y.Z (YYYY-MM-DD):** ...`.
   * Naikkan nomor versi di judul `SKILL.md` dan baris pertama format serah-terima `GATE 1`.
4. **(d) Catatan audit masuk ke `references/status.md`:**
   * Seluruh angka snapshot performa (views, AVD, CTR, followers), hasil evaluasi berkala, dan keputusan bertenggat waktu (hold, tanggal gate) dicatat **bertanggal** di `references/status.md`.
5. **(e) Larangan keras:**
   * **DILARANG** menambah paragraf status/evaluasi ke header atau bagian atas `SKILL.md`.
   * **DILARANG** membiarkan angka lama tertinggal di badan `SKILL.md` atau `*-spec.md` ketika ada pembaruan — nilai terbaru menggantikan nilai aktif, sementara nilai lama cukup tersisa di `references/changelog.md`.
