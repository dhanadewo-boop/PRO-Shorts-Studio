---
name: daily-psychology-studio
description: >-
  Workflow produksi video pendek vertikal 9:16 khusus channel Daily Psychology
  (format padat 18-24 detik, 4 beat + seamless loop): ide & fenomena psikologi
  anti-duplikat, script 40-50 kata tanpa intro santai, visual 100% terkontrol
  tanpa MPT (3-4 klip Google Flow 6 detik + opsi stok kurasi per adegan),
  finishing di CapCut atau engine lokal (align.py + finish.mjs), Thumbnail 9:16,
  paket publikasi YouTube Shorts Only, serta auto-push Pinned Comment & Publish
  Pack 1-tap Copy ke Notion HP. Gunakan saat user ingin membuat, merevisi, atau
  menyelesaikan video Daily Psychology di D:\PROYEK\PRO-Shorts-Studio.
---

# Daily Psychology Studio — Living Workflow (`v0.8.8` — Mode Hemat Energi 2×/Minggu Pasca-Gate 14 Des, Replay Trap & Mix Terkalibrasi)

> **Status:** Aktif v0.8.8 (14 Des 2026 — **Keputusan Gate 14 Des TERKUNCI:** turun dari produksi harian menjadi **Mode Hemat Energi `2× per minggu` (Rabu & Sabtu saja, 14:00 WIB)** untuk hemat ~70% energi setelah 2 pekan belum menembus 10K views / 15s watch efektif). **100% peluru kualitas tinggi** khusus konsep *"The Replay Trap"* / ilusi sensorik pasif instan (zero video filler), durasi ketat **`20–23 detik` (maks 24s)**, 0 istilah ilmiah asing di 2 detik pertama, **Wajib Tanda Baca Ekspresif di Word Editor (`words.json`) → Auto-Caption** (`--keep-punct`), dan rekomendasi mix BGM/SFX terkalibrasi pasca-`loudnorm`.
> **Penanda status:** ✅ = sudah berjalan penuh di `engine/` & `studio/`. 🛠 = rencana pengembangan lanjutan.

## Aturan Dokumen Hidup

1. **Pembagian file (stabil vs teknis):**
   * `SKILL.md` (ini): alur kerja, struktur narasi 4 beat padat, dan standar kualitas. Jarang berubah.
   * `references/psychology-spec.md`: path toolchain, kalibrasi 18–24 dtk, standar prompt Google Flow 6 dtk, gaya ASS, Visual DNA Thumbnail 9:16, template deskripsi YT+FB, dan perintah CLI.
   * `references/episode-catalog.md`: daftar seluruh episode & fenomena psikologi yang sudah pernah dibuat (gerbang anti-duplikat).
2. **Satu fakta, satu tempat.** Angka teknis (koordinat `y`, warna hex/ASS, path folder, flag CLI) hanya ditulis di `references/psychology-spec.md`.
3. **Git dari hari pertama.** Perubahan aturan menaikkan versi di Evolution Log; perubahan angka/template/katalog cukup di-commit.
4. **Terpisah dari `shorts-visual-studio`.** Skill ini khusus video psikologi vertikal padat (18–24 detik) berbasis Google Flow + stok kurasi; `shorts-visual-studio` khusus konten Solo Builder.

## Identitas Channel & Prinsip Inti (`v0.8`)

* **Fokus Platform (YT Shorts ONLY):** **100% YouTube Shorts**. **Facebook Reels (`Daily FB / Psikologi Harianmu`) = STOP TOTAL** (data Nov: 29 Reels avg 188 views, 0 share, +0 follower). Tidak perlu membuat caption FB, re-upload FB, atau ekspor laporan FB lagi.
* **Filter Topik Wajib — DNA Pemenang `V50/V51/V53` & Cooldown 5 Video (`v0.8.3` — Update 7 Des 2026):** Prioritaskan 100% **fenomena keanehan tubuh, indera, tidur, atau efek merinding ringan** yang langsung memicu penasaran fisik (*Gelitik Diri Sendiri* = 6.134, *Cermin Gelap 10 Detik* = 5.835 / 88 likes, *Titik Buta Mata* = 5.772 / loop 103,6%). **LARANG KERAS 2 Penyebab Drop `V54–V55`:** (1) **Istilah ilmiah/akademik asing di judul maupun 2 detik pertama** (mis. *"Anendophasia"* → drop ke 1,6K); sebut istilah ilmiah hanya di Beat 2 sebagai pendukung setelah penonton terpancing; (2) **Tes fisik/instruksi ribet** (kartu baca / gerakan kaki+tangan) yang bikin penonton males mencoba saat scroll. **Aturan Cooldown Anti-Jenuh:** Wajib jeda minimal **5 episode** sebelum kembali ke organ/indra yang sama, dan **dilarang mengulang prefix judul identik** dalam 10 episode terakhir.
* **Aturan Hook 0–2 Detik (*Instant Curiosity / Zero-Friction*):** Buka detik `0.00` dengan **visual *scroll-stopping* murni** (bukan kartu teks instruksi/tutorial) + klaim aneh/merinding atau pengalaman tubuh yang 100% langsung terasa tanpa perlu benda sekitar atau gerakan ribet.
* **Durasi Target Ketat (`v0.8.3` — Pecah Barrier 6K → 10K+):** **`20–23 detik`** (maks keras **`24 detik`**, **38–46 kata** dalam **1 paragraf padat tanpa baris kosong**). Data membuktikan video 26–27s lebih sulit menembus loop >100%, sedangkan `V51` (`24s`) mencetak **103,6% loop & 14,6s CSV Watch/View** (ambang naik kelas 6K adalah `CSV Watch/View ≥ 12,9s` & `Engaged AVD ≥ 87%`). **Tahan twist/fakta paling mengejutkan sampai detik 13–18** lalu tutup dengan *seamless loop*.
* **Ritme Produksi Mode Hemat Energi (`v0.8.8` — Keputusan Gate 14 Des 2026):** **2× per minggu (tayang Rabu & Sabtu, 14:00 WIB)** — produksi fleksibel **Selasa (lanjut Rabu pagi jika belum selesai)** setelah prioritas harian **Solo Builder** aman. **Pendekatan Visual Baru:** utamakan **HTML visual/ilusi interaktif render sendiri (`render.mjs`) atau Google Flow tajam di `0.00–2.00s`** (bukan stok generik gelap) untuk mendongkrak `Stayed to Watch` (`44% → >65%`), dan **wajib audit/analisis video final bersama agent sebelum upload**!
* **Alur Visual Utama (Pacing Agresif `1.5–2.0 dtk` + AI-Curated Stock Picker + `0–1 Google Flow`):**
  * **Aturan Pacing Inti:** **Stok = 1 Shot (`1.5–2.5 detik`)** · **Google Flow = 1 Pasang / 2 Shot (`5.0–6.0 detik`)**. **Shot 1 (`0–3 dtk`) WAJIB visual *pattern-interrupt* paling dramatis/kontras sejak detik `0.00`** (taruh klip Google Flow atau VFX terkuat langsung di detik `0.00`, JANGAN pasang stok generik 0–3s lalu efek visualnya baru masuk di detik 3.00). Narasi 4 Beat dipecah menjadi **8 Micro-Shots berpasangan** `[S1·S2]` `[S3·S4]` `[S5·S6]` `[S7·S8]`.
  * Buka Web App Studio **`PSS-start.bat`** (`http://127.0.0.1:4321`) → klik **`Stock Picker`** → tab **`Kurasi AI`** menampilkan klip saringan visual dari **5 sumber** (*Pexels, Pixabay, Coverr, Wikimedia, Archive*), kutipan frasa skrip tiap shot, **download paralel non-blocking** + **`Ambil #1 AI (Sisa)`** (4 paralel + *smart skip*), serta **tombol `Copy Prompt Flow (6 dtk)` wajib tersedia di SEMUA pasang shot (`S1+S2`, `S3+S4`, `S5+S6`, `S7+S8`)**.
  * Rakit langsung di tab **`Rakit Shot`** (0% CapCut): klik **`Auto-Sync Urutan Skrip`** (sinkron ke timestamp kata `words.json`) → bila ada pasang yang memakai Flow 6 dtk cukup **1 klik `Gabung`** pada baris awal pasang tersebut → pilih **Mode Transisi Video** (default **`Random`** ala MPT, `0.25s`, via FFmpeg `xfade`) → klik **`Rakit Video Utama`**. *(MPT lama tidak lagi dibutuhkan.)*
* **Finishing Cepat:** **CapCut** (dengan aturan cut/zoom tiap 1,5–2,0 dtk, 0 dtk jeda awal, SFX tipis, Auto-Caption cepat) **atau** mode otomatis lokal (`engine/align.py` + `engine/finish.mjs`) untuk menghemat waktu produksi.
* **Konsep Prime Time (Sabtu–Minggu & Mode Hemat Energi) — "The Replay Trap" (`v0.8.6`):** Untuk memecah ceiling 6K → 10K–100K, utamakan **efek/tes visual atau audio PASIF yang langsung terjadi di layar HP sambil rebahan** (0 gerakan ribet, 0 benda sekitar) dan tutup dengan **kalimat pemicu replay** (*"Ulang video ini sambil tutup mata..."* / *"Sekarang baca kata di bawah sambil dengar lagi..."*) agar **Stayed-to-Watch >70%**, **APV >120%**, dan kolom komentar pecah debat.
* **Jadwal Evaluasi & Status Mode Hemat Energi (`Update 14 Des 2026`):**
  * **Hasil Gate 14 Des 2026:** Pekan `7–13 Des` `11.308` views (`-51,7%` WoW), watch efektif `11,4s` (target `≥ 15s`), rekor masih `6.136` (target `≥ 10K`).
  * **Keputusan Terkunci (Opsi A):** Turunkan produksi menjadi **`2× per minggu` (Rabu & Sabtu saja)** dengan **100% topik *The Replay Trap* / ilusi sensorik pasif** tanpa video filler kejar tayang.

## Setting Per Episode

Ditetapkan di awal tiap episode (nilai default **tebal**, detail teknis di `references/psychology-spec.md` §2–§4):

| Setting | Pilihan / Default |
| :--- | :--- |
| `visual_source` | **`stock-picker` (5 sumber: Pexels+Pixabay+Coverr+Wikimedia+Archive + Kurasi AI `stock-curated.json` + 0–1 Google Flow hemat kredit)** \| `flow-first` \| `mpt-fallback` |
| `finishing_mode` | **`capcut-fast`** (CapCut: cut/zoom 2–3 dtk + Auto-Caption + SFX) \| `auto-engine` (`align.py` + `finish.mjs`) |
| `duration_target` | **18–24 detik** (target script **40–50 kata**, 1 paragraf padat tanpa baris kosong) |
| `vo_speed` | **`1.08x – 1.12x`** (0 detik jeda hening di awal & ujung rapat untuk seamless loop) |
| `hook_dur` | **2.0–2.5 detik** di awal video (maks **3–5 kata** huruf besar kontras) |
| `hook_y` | **250** (zona atas aman, center-aligned) |
| `cap_mode` | **`single`** (1 kata aktif kuning menyala) \| `group` (2–3 kata cepat) |
| `cap_pos` | **`lower-mid`** (`y=1330`) \| opsional: `top`, `upper-mid` |
| `bgm` | **file MP3/WAV bebas klaim** (volume `0.10–0.12`, `bgmDuck: true`, tanpa fade-out panjang agar loop mulus) \| `none` |
| `thumbnail_9x16` | **wajib** (PNG 9:16 via `engine/thumbnail.mjs` atau prompt siap generate) |
| `platforms` | **YouTube Shorts Only** *(Daily FB STOP TOTAL per 30 Nov 2026)* |

## Alur Produksi (`v0.7` — Tanpa MPT, Padat 18–24 Detik)

### Langkah 1 — Ide & Fenomena Psikologi (Gerbang Anti-Duplikat Wajib ✅)
1. **WAJIB cek anti-duplikat sebelum mengusulkan ide:**
   * Baca `references/episode-catalog.md`.
   * Lakukan **live-scan** ke `channels/daily-psychology/` (dan `paths.mptTasksDir` bila perlu).
   * **Dilarang mengusulkan topik maupun fenomena psikologi inti yang sudah pernah dibuat** (meski beda bahasa EN/ID), kecuali user secara eksplisit meminta *Part 2* atau *remake*.
2. Pilih 1 **fenomena otak/fisik/kebiasaan instan** yang tajam secara visual dan langsung relate dalam 2 detik pertama.
3. Padankan dengan **1 istilah psikologi ilmiah nyata** (jangan mengarang istilah palsu).
4. Tentukan **Teks Hook Layar 0–2.5 dtk** (maks **3–5 kata** kontras/menghentak, mis. `OTAKMU KIRA KAMU JATUH`).
5. Setelah ide disetujui, **langsung catat 1 baris baru di `references/episode-catalog.md`**.

### Langkah 2 — Paket Pra-Produksi Lengkap + `publish-pack.md` (Zero Alt+Tab ✅)
Segera setelah ide disetujui, buat folder `channels/daily-psychology/video-<NN>-<slug>/` berisi `script.txt`, `pre-production.md`, dan `publish-pack.md`:

1. **Script 4 Beat Padat (40–50 kata, 1 paragraf tanpa baris kosong):**
   * **Beat 1 — Klaim Menghentak (0–3 dtk):** **DILARANG** memulai dengan *"Pernah nggak..."* atau intro santai. Langsung tembak klaim mengejutkan/aneh.
   * **Beat 2 — Payoff Cepat + Nama Fenomena (3–7 dtk):** Sebut nama fenomena ilmiah (`*Istilah*`) + alasan utamanya **sebelum detik ke-7** agar retensi detik 4–11 tidak anjlok.
   * **Beat 3 — Mekanisme / Twist / Pemicu Harian (7–16 dtk):** Jelaskan cara kerja otak secara visual/konkret + 1 fakta mengejutkan atau pemicu/trik singkat.
   * **Beat 4 — Seamless Loop (16–22 dtk):** **DILARANG** menaruh CTA subscribe/follow atau penutup kaku di akhir video. Tutup dengan kalimat jembatan yang **langsung menyambung secara tata bahasa ke kata pertama detik 0.00**.
2. **Paket Visual 4 Beat (`stock-queries.json` + Kurasi AI `stock-curated.json` + `0–1` Prompt Google Flow):**
   * Petakan 4 beat visual yang menutup 100% durasi video (18–24 detik):
     * **Beat 1 (0–5s) WAJIB visual paling dramatis/kontras** untuk menahan *swipe* di detik 0–3.
     * **Beat 2 (5–10s)** visualisasi otak / momen nama fenomena.
     * **Beat 3 (10–15s)** aksi fisik / twist konkret.
     * **Beat 4 (15–21s)** pemicu harian yang **akhir visualnya menyambung ke awal Beat 1** (visual loop).
   * Tulis `stock-queries.json` di folder episode, lalu jalankan `node engine/gather-stock.mjs --episode <epDir>` untuk mengumpulkan kandidat dari **5 sumber** (Pexels, Pixabay, Coverr, Wikimedia, Archive) + contact sheet per beat.
   * **Kurasi Visual AI:** Agent meninjau contact sheet tiap beat, menyaring hanya **Top 3–5 klip paling cocok per beat**, lalu menyimpannya ke `stock-curated.json` (tampil langsung di tab **Kurasi AI** Stock Picker). Jika ada 1 beat yang tidak memiliki stok pas, tandai `"recommendation": "flow-recommended"` dan siapkan **1 prompt Google Flow 6 detik terkunci** (`6-second continuous single-take vertical 9:16 cinematic video`, fase `0-2s`/`2-4s`/`4-6s`, pagar konsistensi — lihat spec §4).
   * Sertakan panduan titik **cut / punch-in zoom (112–118%) tiap 1,5–2,0 detik** dan **4–7 titik SFX organik/film pro** via **`python -m earshot make`** (wajib pilih desain film/foley/instrumen akustik seperti `whoosh/deep`, `boom/deep`, `switch/industrial`, `riser/dark`, `slam/title`, `sting/soft` felt piano, `laugh/person`, dll. — **HINDARI SFX UI aplikasi garing** seperti `studio/achievement`, `double-click`, atau `boom-sub` sintetik root!). **Mekanisme Sinkronisasi SFX Wajib (Visual Cut + Word Accent):** jangan hanya mengacu ke `words.json` — selaraskan titik `sfxCues` ke **gabungan pergantian scene (`beats[].start` + aksi di klip visual)** DAN **kata kunci `words.json`** dengan memperhitungkan **peak offset** file SFX agar puncak suara jatuh tepat di frame pergantian gambar/aksi!
3. **`publish-pack.md` Sekaligus di Folder Episode + Auto-Push Notion HP (YouTube Shorts Only):**
   * Berisi Jadwal Publish (`14:00 WIB`), 3 Opsi Judul YT Shorts (<65 karakter), Deskripsi YT Shorts bernilai tambah (tidak mengulang script), Pinned Comment pemicu diskusi, **`## Tags YouTube`** (koma-separated <500 karakter siap 1-klik copy ke kolom Tags YouTube Studio), dan Prompt Thumbnail 9:16. *(Bagian Facebook Reels dihapus karena Daily FB STOP TOTAL.)*
   * **WAJIB Auto-Push ke Notion HP (`42a5466f-b5d4-81cb-afdd-faddb03c7a5f` — `https://app.notion.com/p/42a5466fb5d481cbafddfaddb03c7a5f`):** Segera setelah `publish-pack.md` dibuat (atau diperbarui saat revisi final), agent **WAJIB** memanggil `notion-update-page` (`insert_content`, `after_content` pada anchor `## Daftar Episode & Pinned Comment (Terbaru di Atas)`) untuk menambahkan **1 kartu `<toggle heading="h3">` 1-Tap Copy paling atas** di halaman **🧠 Publish Pack & Pinned Comment — Daily Psychology (YT Shorts)**. Taruh blok ````txt```` **Pinned Comment YT Shorts** di posisi **paling atas** di dalam kartu (agar jam `14:01 WIB` tinggal 1 ketuk Copy di HP!), diikuti blok Copy untuk Opsi Judul, Deskripsi YT Shorts, dan Tags YouTube.

### Langkah 3 — Produksi & Finishing Cepat (`capcut-fast` atau `auto-engine`) ✅
1. User/agent membuat **VO ElevenLabs** (`1.08x – 1.12x`, potong dead-air awal hingga **0.00s langsung bersuara**, potong ujung rapat untuk seamless loop). **GUARD GAGAL API ELEVENLABS (WAJIB STOP):** Jika `tools/gen-short-vo.mjs` gagal pada akun default channel (`HTTP 402` / kuota habis / error API), agent **DILARANG** pindah ke `--account` lain secara sepihak — **WAJIB STOP dan tanyakan ke user apakah ingin generate VO secara manual**.
2. **WAJIB TANDA BACA EKSPRESIF DI WORD EDITOR (`words.json`) → AUTO-CAPTION (`v0.8.7`, Berlaku Mulai `V62+`):**
   * Setiap kata di **`words.json` / Word Editor** **WAJIB mempertahankan tanda baca alami mengikuti nada & intonasi VO** — koma (`,`), tanda tanya (`?`), tanda seru (`!`, `?!`), titik dua (`:`), titik (`.`), dan elipsis (`...`) — agar Auto-Caption di layar terasa hidup dan persis mengikuti penekanan suara narator (mis. `apa?`, `tertipu,`, `BA!`, `Parahnya,`, `matamu...`).
   * Secara teknis, `engine/align.py --keep-punct` **sudah aktif otomatis** untuk channel `daily-psychology` di `tools/gen-short-vo.mjs` maupun tombol **Align** Web App Studio (`studio/server.mjs`). Jika agent memodifikasi `words.json` secara manual (mis. offset/merge intro), **dilarang menghilangkan tanda baca** pada `words[].word`.
3. **AUTO-SFX CUES & REKOMENDASI MIX BGM/SFX WAJIB PASCA-ALIGN (`v0.8.5` — Zero Manual Guess):** Segera setelah `words.json` selesai di-align (tanpa menunggu diminta!), agent **WAJIB**:
   * Mengecek palet terkalibrasi **`sfx/psy-kit/`** (`sub-drop_1..2`, `eerie-swish_1..2`, `clock-tick_1..3`, `alert-knock_1..2`, `focus-snap_1..2`, `twist-sting`, `riser-dark`, `pulse-thump_1..2`, `glitch-cut` — seluruhnya sudah dinormalisasi seragam `-15..-19 dB` via `tools/calibrate-sfx-kit.mjs`) atau `sfx/horror/`. Jika perlu foley tema khusus, **langsung generate via `python -m earshot make --spec` lalu jalankan `node tools/calibrate-sfx-kit.mjs`**. **Zero-Consecutive-Repeat:** dilarang memakai file SFX yang sama persis 2× berurutan (rotasi `_1` → `_2` → `_3` atau ganti kategori foley sesuai visual).
   * Membaca **indeks delay `syncOffsetSec`** dari indeks global **`sfx/_sfx-peaks.json`** (`sfx.time = targetVisualAndVoSec - syncOffsetSec`, di mana *dead leading silence* `< 5ms` sudah dipotong otomatis oleh `tools/calibrate-sfx-kit.mjs`: one-shot/foley = `min(peak, onset+0.03s)` agar tidak kecepatan, khusus *whoosh/riser* = `peakSec`), lalu **langsung menulis 5–8 titik `sfxCues` presisi + `bgmVol` terkalibrasi pasca-`loudnorm`** ke `project.json`: **`bgmVol: 0.10–0.12` (`10%–12%`, `bgmDuck: true`)**, **`sfxCues[].vol`: `0.28–0.38` untuk accent/tick/snap**, **`0.38–0.50` untuk hero drop/riser/twist (maks `0.52` — DILARANG pasang `0.65–0.85` karena `finish.mjs` menjalankan `loudnorm -14 LUFS` yang membuat SFX terdengar berlebihan di produk akhir)**, dan **`0.18–0.26` untuk drone/bed**.
   * **WAJIB Tampilkan Blok "Rekomendasi Volume BGM & SFX"** ke user sebelum Render Final (berisi rekomendasi angka siap pakai `BGM %` + `SFX %` sesuai mood episode — cerah/tes interaktif vs suspens — sehingga user tidak perlu menebak loudness sendiri di produk akhir). (Jika user kemudian mengubah `beats[].start`, lakukan fine-tune ulang titik `sfxCues` ke frame cut terbaru.)
3. User membuka **Stock Picker** di Web App Studio (`PSS-start.bat` → `http://127.0.0.1:4321`), memilih klip per beat dari tab **Kurasi AI** (1-klik simpan ke `clips/`), dan hanya men-generate **0–1 klip Google Flow** bila ada beat bertanda `flow-recommended`.
4. **Finishing di CapCut (`capcut-fast`):**
   * Susun 3–4 klip mengikuti beat VO; terapkan **cut atau punch-in zoom 112–118% tiap 2–3 detik** agar layar selalu hidup.
   * Pasang **Teks Hook 3–5 kata** di 0–2.5 detik + 2 SFX mikro (detik 0.0 & saat nama fenomena muncul).
   * Pasang Auto-Caption cepat, BGM tipis (`0.12–0.14`, jangan fade out panjang di akhir agar loop tidak ketahuan), lalu export `1080×1920`, 30fps.
   * *(Alternatif `auto-engine`: jalankan `engine/align.py` + `engine/finish.mjs` bila user ingin 0% CapCut.)*

### Langkah 4 — Thumbnail 9:16, Auto-Push Notion HP & Publikasi Cepat ✅
1. **Thumbnail 9:16:** Generate via `engine/thumbnail.mjs` atau `image-generator` (Visual DNA di spec §5).
2. **Verifikasi Kartu Notion HP (`42a5466f-b5d4-81cb-afdd-faddb03c7a5f`):** Pastikan kartu episode terbaru (dengan blok 1-tap Copy **Pinned Comment**, Judul, Deskripsi, dan Tags) sudah ter-push paling atas di halaman **🧠 Publish Pack & Pinned Comment — Daily Psychology (YT Shorts)**; perbarui jika ada perubahan judul/pinned comment saat finishing.
3. **Upload YouTube Shorts** (jadwal target **14:00 WIB**) memakai judul, deskripsi, dan tags dari `publish-pack.md`, lalu jam **14:01 WIB** buka Notion di HP untuk 1-tap Copy & sematkan **Pinned Comment**. Selesai.

## Status Implementasi

| Item | Status |
| :--- | :--- |
| Katalog episode anti-duplikat (`references/episode-catalog.md`) + live-scan folder | ✅ |
| Struktur script 4 Beat Padat (18–24 dtk, 40–50 kata) + Seamless Loop | ✅ |
| Workflow visual 100% terkontrol tanpa MPT (3–4 klip Google Flow 6 dtk + visual shift 2–3 dtk) | ✅ |
| Forced alignment lokal (`engine/align.py`) & Finishing 0% CapCut (`engine/finish.mjs`) | ✅ |
| Generator Thumbnail 9:16 Bahasa Indonesia via Chrome CDP (`engine/thumbnail.mjs`) | ✅ |
| Web App Studio lokal (`PSS-start.bat` → `http://127.0.0.1:4321`) | ✅ |
| Stock Picker terintegrasi (5 sumber: Pexels, Pixabay, Coverr, Wikimedia, Archive + Kurasi AI `stock-curated.json` di `PSS-start.bat`) | ✅ |
| Rakit Beat 0% CapCut (`engine/assemble.mjs` + tab `Rakit Beat` di `PSS-start.bat`: auto trim/slow-mo/loop + auto punch-zoom 113%) | ✅ |
| Auto-Push Publish Pack & Pinned Comment 1-Tap Copy ke Notion HP (`42a5466f-b5d4-81cb-afdd-faddb03c7a5f`) | ✅ |

## Evolution Log

* **v0.1–v0.6 (2026-11-20 – 2026-11-21):** Pembentukan workflow awal 25–35 dtk berbasis MPT + CapCut + Google Flow 6 dtk + auto-engine lokal + `publish-pack.md` sejak Langkah 2.
* **v0.7 (2026-11-23):** **Rombakan total berbasis audit CSV YT & FB (Tes 14 Hari):** pangkas durasi dari 25–35 dtk → **18–24 detik** (40–50 kata, 1 paragraf padat tanpa baris kosong, speed VO `1.08–1.12x`); ubah struktur dari 5 beat santai → **4 Beat Padat** (larang *"Pernah nggak..."*, payoff + istilah <7 dtk, hapus CTA akhir ganti **Seamless Loop**); lepas ketergantungan MPT menjadi **`flow-first`** (3–4 klip Google Flow 6 dtk + aturan *visual shift* tiap 2–3 dtk + klip terkuat di detik 0–3); turunkan FB Psikologi ke mode re-upload <2 menit.
* **v0.7.1 (2026-11-26):** Hubungkan workflow SFX Daily Psychology ke `AUDIO-TOOLKIT.md` (prioritas pack `earshot/`, `cinematic/`, `archival/` + custom `earshot make` / Openverse CC0, sinkron presisi ke `words.json`), tambah **SFX Browser Modal** di Studio UI (search + filter pack + preview 1-klik), hapus slot redundant `Replace Klip Flow / Stok` & `Auto-Whoosh / Fade B-Roll` dari Inspector Daily Psychology, serta padatkan toggle *Mode Video Jadi* di Panel 1.
* **v0.8 (2026-11-30):** **Sprint Retensi YT Shorts Only:** Daily FB STOP TOTAL, fokus 100% YouTube Shorts, pola 8 Micro-Shots berpasangan + Stock Picker 5 sumber (`Kurasi AI`) + `0–1` Google Flow hemat kredit + `Rakit Shot` 0% CapCut.
* **v0.8.1 (2026-12-02):** Tambahkan aturan wajib **Auto-Push Publish Pack & Pinned Comment 1-Tap Copy ke Notion HP** (`42a5466f-b5d4-81cb-afdd-faddb03c7a5f` di bawah `Antigravity Hub`) setiap kali `publish-pack.md` selesai dibuat/direvisi, serta bersihkan sisa instruksi upload FB Reels di Langkah 4.
* **v0.8.2 (2026-12-03):** **Audit V50–V52 (5,8K & 3,4K vs 409 views):** tambah aturan **Cooldown Kategori/Organ 5 Video** (cegah jenuh tema mata beruntun), **Zero-Friction Instant Test** (tes detik 0–2 wajib bisa dicoba di badan sendiri / layar HP tanpa benda sekitar), **Anti-Repetisi Prefix Judul** (10 episode), dan kewajiban **Shot 1 VFX/Flow mulai detik `0.00`**.
* **v0.8.3 (2026-12-07):** **Audit Mingguan V50–V56 (+146% views, 3 video ~6K vs V54–V55 drop ke 1,6K):** kunci kembali 100% ke DNA pemenang `V50/V51/V53` (keanehan tubuh/indera/tidur/merinding ringan), **larang istilah ilmiah asing di judul & tes fisik/kartu instruksi ribet**, padatkan durasi ketat **`20–23 detik` (maks 24s)** untuk tembus barrier 6K → 10K+ (incar loop >105% & CSV Watch/View >15s), dan ubah ritme kerja ke fleksibel harian ikut mood (**1 Daily + 1 Solo/hari**).
* **v0.8.6 (2026-12-10):** Tambah konsep **Prime Time "The Replay Trap"** (tes pasif langsung di layar HP + pemicu replay) & ubah Gate 14 Des menjadi **Downgrade / Maintenance Gate** (turun ke Mode Hemat Energi 2–3 hari sekali bila masih `<10K`, bukan stop total).
* **v0.8.7 (2026-12-11):** **Wajib Tanda Baca Ekspresif di Word Editor (`words.json`) → Auto-Caption (V62+):** tambahkan `--keep-punct` di `engine/align.py` (aktif otomatis untuk `daily-psychology` di `tools/gen-short-vo.mjs` & `studio/server.mjs`) agar koma (`,`), tanda tanya (`?`), tanda seru (`!`/`?!`), titik dua (`:`), titik (`.`), dan elipsis (`...`) otomatis tampil di Word Editor & Auto-Caption mengikuti intonasi VO.
* **v0.8.8 (2026-12-14):** **Aktivasi Mode Hemat Energi Pasca-Gate 14 Des (`2×/minggu` — Rabu & Sabtu saja):** Evaluasi 7–13 Des (`11.308` views, `-51,7%` WoW, watch efektif `11,4s`, rekor masih `6.136`, baru ~1,4% dari syarat 10M Shorts YPP) mengunci Opsi A — pangkas beban produksi menjadi 2 peluru *The Replay Trap* / ilusi sensorik pasif per minggu agar energi fokus ke Solo Builder & Reel Economy.
* **v0.8.4 (2026-12-07):** Tambahkan **Auto-SFX Cues Wajib Pasca-Align** di Langkah 3 (agent otomatis pilih/generate SFX sesuai mood episode termasuk pack baru `sfx/horror/` via `earshot`, hitung *peak offset*, dan langsung tulis `sfxCues` bervolume mantap ke `project.json` segera setelah `words.json` jadi tanpa perlu diminta).
* **v0.8.5 (2026-12-10):** **Kalibrasi Mix Audio Pasca-`loudnorm` & Wajib Rekomendasi Volume BGM/SFX:** Turunkan target `sfx/psy-kit/` dari `0.65–0.85` → **`0.28–0.50`** (`bgmVol: 0.10–0.12`, `bgmDuck: true`) agar tidak terlalu keras setelah `loudnorm -14 LUFS`, dan wajibkan agent selalu memberikan blok **Rekomendasi Volume BGM & SFX** sebelum Render Final supaya user tidak perlu memilih loudness sendiri secara manual.
