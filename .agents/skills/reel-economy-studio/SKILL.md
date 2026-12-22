---
name: reel-economy-studio
description: >-
  Gunakan untuk memproduksi video dokumenter ekonomi long-form 16:9 channel
  Reel Economy di YouTube. Bukan untuk video pendek vertikal 9:16 tutorial
  admin Facebook Reels (shorts-visual-studio) atau video pendek psikologi
  YouTube Shorts (daily-psychology-studio).
---

# Reel Economy Studio (`v0.7.4`)

Workflow produksi dokumenter ekonomi long-form 16:9 (YouTube Tier-1, Mode Ramping 8–10 menit) untuk **Reel Economy**.
Lihat status performa episode, hold period, dan tanggal gate aktif di `references/status.md`; riwayat versi di `references/changelog.md`; detail struktur, daftar template, kalibrasi dB, dan CLI di `references/economy-spec.md`.

## Aturan Dokumen & Pembaruan

1. Angka teknis (durasi, jumlah karakter, level BGM/SFX dB, `syncOffsetSec`, flag FFmpeg/CLI, daftar template) hanya ditulis di `references/economy-spec.md`.
2. Snapshot audit & keputusan bertenggat waktu dicatat bertanggal di `references/status.md`.
3. Perubahan aturan mengikuti `../UPDATE-PROTOCOL.md`.

## Aturan Inti

1. **0% Visual Reuse, Video Bergerak Relevan & Contact-Sheet QA (WAJIB):** Setiap shot dalam dokumenter wajib memakai foto arsip, potongan video bergerak unik, atau animasi 2D unik (`auditZeroReuse` harus `duplicates: []`). Sisipkan **minimal `1–2` klip video bergerak (`kind: "video"`) per bab** (arsip 35mm/newsreel `PD` Archive.org/Prelinger atau stock bebas lisensi Pexels, `economy-spec.md` §2) yang **wajib relevan langsung memvisualisasikan isi script pada detik tersebut** (dilarang menyelipkan video tidak nyambung hanya demi kuota). Seluruh foto dan klip video baru wajib dicek lewat contact sheet via `read_file` sebelum assemble agar 0 shot buram, ber-watermark, atau meleset.
2. **Tanpa Burned Auto-Caption — 7 Gaya Editorial Overlay (WAJIB):** Jangan pernah merender auto-caption kata-per-kata ke video; gunakan 7 gaya overlay deskriptif (`economy-spec.md` §2) secara bervariasi tanpa tumpang tindih zona (*Zero-Overlap*) dan ekspor Soft-CC `subtitles-en.srt` + `chapters.txt`.
3. **Sinyal Organik Murni & Readability TV (DILARANG self-view/share lokal):** Jangan pernah menonton, menyukai, atau mengomentari video sendiri dari akun sekunder maupun membagikan link ke kerabat/grup WA Indonesia agar sinyal audiens Tier-1 US/UK dan AVD tidak rusak; tampilkan angka/kutipan besar ber-kontras tinggi untuk layar TV ruang tamu.
4. **Struktur Retensi, DNA Storytelling Ep. 01, Blue-Ocean & VO Gratis:** Setiap topik wajib lolos *YouTube Competition Check* (hindari Red-Ocean textbook), dikemas *Packaging-First* (Title eksplisit + 1 Thumbnail lolos Squint Test sebelum naskah penuh), dibuka dengan *Instant Stakes Hook* di 20 detik pertama + *Hard Act-Reset*, dan memakai **Edge TTS `ryan-uk`** (Rp 0) sebagai default VO permanen (`economy-spec.md` §1 & §3). Penulisan script wajib mengikuti **DNA Storytelling Ep. 01**: (a) buka *Cold Open* dengan **adegan konkret + taruhan/sanksi** (hindari ringkasan hukum/*info dump* di awal), (b) pakai kalimat pendek & jeda dramatis 1 baris yang nyaman didengar di TV, (c) sisipkan *teaser* anekdot di Cold Open yang dibayar penuh di bab tengah (*setup → payoff*), (d) tempatkan pembongkaran mitos sebagai pengangkat retensi tengah video, dan (e) tutup tiap bab dengan *cliffhanger* pendek satu baris.
5. **Audio Master, BGM Content-ID Safe & Kalibrasi dB (WAJIB):** Normalisasi VO saja (`-15 LUFS`), jangan `loudnorm` ulang setelah mencampur BGM; pakai hanya BGM terverifikasi bebas klaim (**DILARANG** *Passage of Time*), terapkan *Object-Matched Foley* (`sfx/doc-kit/`, tanpa pengulangan file 2× berurutan, `Triple-Sync ±0.03s`), dan wajib serahkan tabel **Rekomendasi BGM dB & SFX dB per bab** saat screening.
6. **Screening Room, Review Agreement & Revisi Terisolasi:** User meninjau bab di Web App (`Pro Video Studio → Reel Economy`) dan mencatat ke `review-notes.json`. Saat diminta mengecek review, analisis tiap catatan secara kritis—nyatakan **setuju atau tidak setuju beserta alasan & usulan konkret** (timestamp, visual, animasi)—lalu tunggu **kesepakatan (*agreement*) user** sebelum mengeksekusi perubahan (kecuali user langsung memerintahkan eksekusi). Saat mengerjakan revisi yang disepakati, perbaiki hanya bab terdampak, jalankan QA ulang, lalu tandai catatan selesai (`done: true`).

## Alur Produksi (7 Stage dalam 4 Gerbang)

### Stage 1 — Riset Blue-Ocean, Packaging-First & Script (`GATE 0` → `GATE 1`)
* Baca `references/economy-spec.md` §1 & §5 saat menjalankan Stage 1.
* **GATE 0:** Jalankan *Blue-Ocean Competition Check* dan validasi konsep Title + 1 Thumbnail (`168×94px`) sebelum menulis script penuh.
* **GATE 1:** Susun script Mode Ramping (`economy-spec.md` §1: Cold Open + Post-Hook Bridge + 5–6 bab + 3–4 Musical Acts), lakukan *fact-check* setiap angka/tanggal/nama/kutipan dengan URL sumber otoritatif, lalu simpan ke `vo-scripts/`.

### Stage 2 & 3 — VO, Aset 0% Reuse & Contact-Sheet QA
* Baca `references/economy-spec.md` §2–§4 saat menjalankan Stage 2–3.
* Generate VO `ryan-uk` (`tools/gen-reel-vo.mjs`, atau ElevenLabs dry-run lebih dulu atas ACC user) + alignment per bab ke `vo-align/*.json`.
* Kurasi foto arsip (Wikimedia `&iiurlwidth=1280` `thumb.wikimedia.org`) & klip 35mm unik, inspeksi contact sheet via `read_file`, susun `timeline-*.json` dengan SFX tersinkron `sfx/_sfx-peaks.json`, lalu audit 0% reuse (`--audit-only`).

### Stage 4 & 5 — Render Cepat, Tabel Rekomendasi dB & Director Screening (`GATE 2`)
* Baca `references/economy-spec.md` §2–§4 untuk Fast-Path `6–8 Menit/Bab`.
* Jalankan 1× *pre-flight audit* (`0` overlap overlay, `0` duplikat SFX berurutan, `0` missing file, `0%` reuse), render animasi (`render-reel-anim.mjs --skip-existing`), assemble bab (`assemble-reel.mjs`, otomatis merender PNG overlay yang kurang; gunakan `--audio-only` untuk revisi audio cepat), dan cek `qa-grid.mjs` via `read_file`.
* Serahkan preview bab + tabel **Rekomendasi BGM dB & SFX dB per bab** ke Screening Room; proses revisi sesuai `review-notes.json` hingga seluruh bab berstatus `Approved`.

### Stage 6 & 7 — Master Stitch, Audio QA, Thumbnail & Publish Pack (`GATE 3`)
* Baca `references/economy-spec.md` §4–§5 saat menjalankan Stage 6–7.
* Jalankan `tools/stitch-reel.mjs` (`--mode copy`, atau `--mode youtube` bila segmen lama bitrate tinggi) untuk menghasilkan master MP4 (`3–4 Musical Acts` crossfade `3.0s`, vinyl `-41 dB`, `chapters.txt`, `subtitles-en.srt`), lalu jalankan audit audio (`ebur128` + `silencedetect`).
* Siapkan Thumbnail 16:9 3-Layer Depth, susun `publish-pack.md` 4 bagian ala Depth Theory (termasuk kredit **CC-BY 4.0 Scott Buckley**), dan jadwalkan pada slot Tier-1 WIB (`economy-spec.md` §5).

## Gerbang Produksi

| Gerbang | Jenis | Fokus | Bisa di Chat? | Butuh Agent? |
| :--- | :--- | :--- | :--- | :--- |
| **GATE 0** | **TITIK SERAH-TERIMA** *(lanjut kecuali user minta berhenti)* | Ide Blue-Ocean + Validasi Title & 1 Thumbnail (`168×94px`) | **Ya** (riset web & konsep packaging) | Opsional (jika butuh generate gambar) |
| **GATE 1** | **TITIK SERAH-TERIMA** *(lanjut kecuali user minta berhenti)* | Script Lengkap (Mode Ramping 8–10 mnt), Fact-Check & Peta Aset/Acts | **Ya** (susun paket teks & sumber lengkap) | Untuk menulis `vo-scripts/*.txt` |
| **GATE 2** | **HARD STOP** *(Screening Room: tunggu `Approved ✓` / `review-notes.json` sebelum Master Render; bersyarat `--engine elevenlabs`: dry-run lalu `--run` setelah ACC)* | VO, Contact-Sheet QA, Render Bab, Tabel dB & Screening Revisi | Tidak | **Ya** (CLI TTS/align, Wikimedia fetch, `assemble-reel.mjs`, `qa-grid.mjs`) |
| **GATE 3** | **TITIK SERAH-TERIMA** *(lanjut kecuali user minta berhenti)* | Master Stitch, Audio QA (`ebur128`), Thumbnail 16:9 & Publish Pack | Parsial (susun teks Publish Pack) | Ya (`stitch-reel.mjs`, audit audio master, cek `.srt`/`chapters.txt`) |

### Format Serah-Terima GATE 1

```text
Skill: reel-economy-studio v0.7.4
## Topik Blue-Ocean & Packaging (Title + 1 Thumbnail)
## Sumber Fact-Check
## Struktur Bab & Musical Acts
## Script VO per Bab
## Rencana Visual (0% Reuse) & Editorial Overlays
## Checklist GATE 1 (Ya/Tidak)
```

Checklist wajib di akhir GATE 1 (diturunkan dari aturan di atas):
- Lolos *Blue-Ocean Competition Check* (bukan topik textbook generik dengan 5+ dokumenter serupa)? (`Ya/Tidak`)
- Title menyebut topik eksplisit + kontras rasa ingin tahu, dan teks Thumbnail (`≤ 2–4 kata`) tidak mengulang Title serta lolos Squint Test `168×94px`? (`Ya/Tidak`)
- Seluruh angka, tanggal, nama, dan kutipan langsung sudah terverifikasi dengan URL sumber otoritatif? (`Ya/Tidak`)
- Struktur Mode Ramping `8–10 menit` (`economy-spec.md` §1) memakai *Instant Stakes Hook* `00:00–00:20`, *Post-Hook Bridge* `30–45s`, *Hard Act-Reset* `~3:30–4:30`, dan `3–4 Musical Acts`? (`Ya/Tidak`)
- Script mengikuti **DNA Storytelling Ep. 01** (Cold Open adegan + taruhan dulu tanpa *info dump*, kalimat pendek + jeda 1 baris, *teaser → payoff* ke bab tengah, mitos tengah video, dan *cliffhanger* pendek di akhir tiap bab)? (`Ya/Tidak`)
- Cold Open memakai 1 standar Vector Opening (tanpa dual opsi) + stickman kertas arsip & grafik bervariasi tanpa pengulangan *back-to-back*? (`Ya/Tidak`)
- Rencana gambar/klip 100% unik (0% visual reuse) mencakup min. 1–2 klip video bergerak relevan per bab + memakai 7 gaya editorial overlay (tanpa burned auto-caption)? (`Ya/Tidak`)

## Aturan Lingkungan

Jika tidak ada akses shell/folder/Notion, kerjakan sampai gerbang terakhir yang bisa dijalankan, serahkan sebagai teks siap-tempel, lalu berhenti.
