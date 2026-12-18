---
name: daily-psychology-studio
description: >-
  Gunakan untuk memproduksi video pendek vertikal 9:16 channel Daily Psychology
  di YouTube Shorts tentang fenomena psikologi dan ilusi tubuh. Bukan untuk
  tutorial aplikasi kantor Facebook Reels (shorts-visual-studio) atau
  dokumenter ekonomi 16:9 YouTube (reel-economy-studio).
---

# Daily Psychology Studio (`v0.8.10`)

Workflow produksi video pendek vertikal 9:16 untuk channel **Daily Psychology** (100% YouTube Shorts; Facebook Reels dihentikan permanen).
Lihat kondisi metrik, keputusan gate aktif, dan status implementasi di `references/status.md`; riwayat versi di `references/changelog.md`; seluruh angka teknis, template, dan CLI di `references/psychology-spec.md`.

## Aturan Dokumen & Pembaruan

1. Angka teknis (durasi, jumlah kata, koordinat, warna, path, level BGM/SFX, flag CLI) hanya ditulis di `references/psychology-spec.md`.
2. Snapshot audit & keputusan bertenggat waktu dicatat bertanggal di `references/status.md`.
3. Perubahan aturan mengikuti `../UPDATE-PROTOCOL.md`.

## Aturan Inti

1. **Anti-Duplikat & Cooldown 5 Episode (WAJIB):** Baca `references/episode-catalog.md` dan lakukan *live-scan* folder episode sebelum mengusulkan ide agar fenomena inti tidak terulang. Jeda minimal 5 episode sebelum kembali ke organ/indra yang sama dan jangan mengulang prefix judul identik dalam 10 episode terakhir.
2. **Tanpa Istilah Ilmiah Asing di Judul & 2 Detik Awal (DILARANG):** Istilah akademik di pembuka memicu penonton langsung *swipe*; sebut istilah ilmiah nyata hanya di Beat 2 sebagai pendukung setelah hook terpancing.
3. **Zero-Friction & *The Replay Trap*:** Prioritaskan keanehan tubuh, indera, tidur, atau ilusi sensorik pasif yang langsung terasa di layar HP tanpa benda sekitar atau gerakan ribet, lalu tutup dengan kalimat pemicu *replay* dan *seamless loop* agar retensi dan diskusi komentar naik.
4. **Hook Detik `0.00` & Alur 4 Beat Padat:** Buka detik `0.00` langsung dengan visual *pattern-interrupt* paling kontras (HTML ilusi render `render.mjs` atau Google Flow, bukan stok generik gelap) dan hindari pembuka santai seperti *"Pernah nggak..."*. Tahan twist utama hingga Beat 3 lalu sambungkan kalimat akhir secara tata bahasa ke kata pertama detik `0.00` tanpa CTA subscribe/follow.
5. **Tanda Baca Ekspresif & Guard API ElevenLabs (WAJIB):** Pertahankan tanda baca alami di `words.json` (`--keep-punct`) agar auto-caption mengikuti intonasi VO. Jika `tools/gen-short-vo.mjs` gagal pada akun default (`HTTP 402`/kuota habis), berhenti dan tanyakan user — **DILARANG** pindah ke `--account` lain secara sepihak.
6. **YouTube Shorts Only & Audit Audio/Video Final:** Tulis `publish-pack.md` khusus YouTube Shorts (tanpa bagian FB), berikan blok Rekomendasi Volume BGM & SFX sebelum Render Final agar loudness pasca-`loudnorm` tidak ditebak manual, dan audit video final bersama sebelum upload.

## Alur Produksi

### Langkah 1 — Ide & Cek Anti-Duplikat (`GATE 0`)
* Baca `references/episode-catalog.md` dan *live-scan* folder episode (`psychology-spec.md` §1).
* Pilih 1 fenomena tubuh/indera/ilusi pasif beserta 1 istilah ilmiah nyata dan teks hook layar ringkas (`psychology-spec.md` §2–§3).
* Setelah ide disetujui user, catat 1 baris baru di `references/episode-catalog.md`.

### Langkah 2 — Paket Pra-Produksi Lengkap (`GATE 1`)
* Baca `references/psychology-spec.md` §2, §4, dan §6 saat menyusun Langkah 2.
* Buat folder episode berisi `script.txt` (1 paragraf padat tanpa baris kosong), `pre-production.md`, dan `publish-pack.md` (3 opsi judul, deskripsi bernilai tambah, pinned comment, Tags YouTube, prompt thumbnail).
* Peta visual membagi 4 beat narasi menjadi 8 micro-shots berpasangan (`[S1·S2]..[S7·S8]`); tulis `stock-queries.json`, kumpulkan kandidat dengan `engine/gather-stock.mjs`, kurasi ke `stock-curated.json`, dan siapkan 0–1 prompt Google Flow 6 detik hanya jika beat butuh Flow (`psychology-spec.md` §2 & §4).
* Jika akses Notion tersedia, jalankan auto-push kartu 1-tap Copy ke halaman Notion HP (`psychology-spec.md` §6) setelah `publish-pack.md` selesai/direvisi.

### Langkah 3 — VO, Alignment, Auto-SFX & Rakit Video (`GATE 2`)
* Baca `references/psychology-spec.md` §1, §3, §4, dan §7 saat menjalankan Langkah 3.
* Generate VO (speed & jeda sesuai `psychology-spec.md` §2) dan jalankan alignment (`--keep-punct` aktif otomatis).
* Segera setelah `words.json` selesai di-align, tulis `sfxCues` (dari `sfx/psy-kit/` / `sfx/horror/` + `earshot`, tanpa pengulangan file yang sama 2× berurutan, sinkron `sfx/_sfx-peaks.json`) dan `bgmVol` ke `project.json`, lalu tampilkan blok **Rekomendasi Volume BGM & SFX** ke user sebelum Render Final.
* Rakit visual via Stock Picker & tab `Rakit Shot` (`PSS-start.bat`) + `engine/finish.mjs` (atau `capcut-fast`), lalu audit video final bersama user sebelum upload.

### Langkah 4 — Thumbnail, Verifikasi Notion HP & Upload (`GATE 3`)
* Baca `references/psychology-spec.md` §5–§7 untuk Visual DNA Thumbnail 9:16 (`engine/thumbnail.mjs` atau `image-generator`) dan format Notion HP.
* Pastikan kartu 1-tap Copy terbaru sudah berada di posisi paling atas halaman Notion HP (dengan blok Pinned Comment di atas), lalu upload YouTube Shorts sesuai jadwal aktif (`references/status.md`).

## Gerbang Produksi

| Gerbang | Jenis | Fokus | Bisa di Chat? | Butuh Agent? |
| :--- | :--- | :--- | :--- | :--- |
| **GATE 0** | **HARD STOP** *(tunggu ide disetujui user sebelum catat katalog & buat folder episode)* | Pilih 1 ide & cek anti-duplikat | Parsial (cek katalog manual) | Ya (*live-scan* folder episode & catat katalog) |
| **GATE 1** | **TITIK SERAH-TERIMA** *(lanjut kecuali user minta berhenti)* | Paket Pra-Produksi: Script 4 Beat, Peta Visual & Draf `publish-pack.md` | **Ya** (susun paket teks lengkap) | Untuk tulis file, `gather-stock.mjs`, & auto-push Notion |
| **GATE 2** | **HARD STOP** *(bersyarat: berhenti bila API ElevenLabs default gagal; wajib audit video final bersama agent sebelum upload; tampilan Rekomendasi Mix sebelum Render Final adalah serah-terima)* | VO, Alignment, Auto-SFX, Rakit Video & Audit Video Final | Tidak | **Ya** (CLI audio/align, Rakit Shot, `finish.mjs`, audit MP4) |
| **GATE 3** | **TITIK SERAH-TERIMA** *(lanjut kecuali user minta berhenti)* | Thumbnail 9:16, Verifikasi Notion HP & Upload | Parsial (teks siap-tempel) | Ya (`thumbnail.mjs` & verifikasi/push Notion HP) |

### Format Serah-Terima GATE 1

```text
Skill: daily-psychology-studio v0.8.10
## Topik & Fenomena
## Teks Hook Layar (0-2.5 dtk)
## Script 4 Beat Padat
## Peta Visual 4 Beat / 8 Micro-Shots & Prompt Flow
## Draf Publish Pack (YouTube Shorts Only)
## Checklist GATE 1 (Ya/Tidak)
```

Checklist wajib di akhir GATE 1 (diturunkan dari aturan di atas):
- Lolos cek anti-duplikat katalog + live-scan & cooldown ≥5 episode organ/indra + prefix judul unik dalam 10 episode? (`Ya/Tidak`)
- Bebas istilah ilmiah asing di judul & 2 detik pertama (istilah hanya di Beat 2)? (`Ya/Tidak`)
- Tidak butuh benda sekitar atau tes/gerakan fisik ribet (bisa dirasakan pasif di layar HP)? (`Ya/Tidak`)
- Hook 0–2 detik tajam, tanpa *"Pernah nggak..."*, dan teks layar sesuai batas ringkas (`psychology-spec.md` §2)? (`Ya/Tidak`)
- Durasi & jumlah kata sesuai batas aktif di `psychology-spec.md` §2, 1 paragraf padat tanpa baris kosong, dengan tanda baca ekspresif? (`Ya/Tidak`)
- Kalimat akhir menyambung *seamless loop* ke kata pertama detik `0.00` (tanpa CTA subscribe/follow)? (`Ya/Tidak`)
- Shot 1 (`0.00s`) memakai visual paling dramatis/kontras (bukan stok generik) + konsep *The Replay Trap* pada slot utama? (`Ya/Tidak`)
- Draf `publish-pack.md` khusus YouTube Shorts (0 bagian FB), deskripsi memberi nilai tambah, dan Tags <500 karakter? (`Ya/Tidak`)

## Aturan Lingkungan

Jika tidak ada akses shell/folder/Notion, kerjakan sampai gerbang terakhir yang bisa dijalankan, serahkan sebagai teks siap-tempel, lalu berhenti.
