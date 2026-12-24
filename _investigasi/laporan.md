# Laporan Investigasi: Cara Visual Word/Excel Dibuat Saat Ini (`PRO-Shorts-Studio`)

> Lingkup: Investigasi murni terhadap `D:\PROYEK\PRO-Shorts-Studio` tanpa mengubah, memindahkan, atau menghapus file di luar `_investigasi/`.

---

## A. Alur Produksi dari Script sampai MP4

1. **Naskah VO (`script.txt`):**
   - Teks narasi 1 paragraf disimpan di `channels/solo-builder/<slug>/script.txt`.
2. **Generate VO & Forced Alignment (`tools/gen-short-vo.mjs` & `engine/align.py`):**
   - `tools/gen-short-vo.mjs` membaca `script.txt` dan konfigurasi akun/suara di `elevenlabs-key.local.json` (voice default `mahaputra`, model `eleven_v4`, speed default `1.04`), memanggil API ElevenLabs, memotong hening awal/akhir via `tools/ffmpeg.exe` (`silencedetect`), lalu menyimpan `assets/<slug>_VO_mahaputra.mp3`.
   - `tools/gen-short-vo.mjs` otomatis memanggil `engine/align.py` (menggunakan `faster-whisper` dari `models/` dan opsi `--keep-punct` untuk `solo-builder`) untuk menghasilkan `words.json` berisi array `words: [{ word, start, end }]` dan `audio_duration`, serta menautkan `audioPath` ke `project.json`.
3. **Penyusunan Scene HTML Deterministik (`scenes/*.html` + `scenes/_lib/`):**
   - Visual aplikasi Office dibangun sebagai halaman HTML `1080×1920` yang mengekspos fungsi global `window.renderFrame(t)` (`scenes/word-*.html`, `scenes/excel-*.html`, `scenes/ppt-*.html`), dibantu library di `scenes/_lib/engine.js` dan `scenes/_lib/office/`.
   - Di dalam scene, `OfficeDirector` (`scenes/_lib/office/office-core.js`) mendaftarkan keyframe kamera, gerakan kursor, klik, banner instruksi, dan event SFX ke `window.__sfx`.
4. **Render Clean MP4 (`render.mjs`):**
   - `render.mjs` menjalankan server HTTP lokal untuk folder scene, membuka Chrome headless via CDP WebSocket, memanggil `window.renderFrame(t)` frame demi frame (`0` hingga `duration * fps`), mengambil PNG per frame lewat `Page.captureScreenshot`, lalu melakukan pipe `image2pipe` ke `tools/ffmpeg.exe` + track audio senyap (`anullsrc`) untuk menghasilkan `output/<slug>_Clean_9x16.mp4` dan sidecar `output/<slug>_Clean_9x16.sfx.json` (dari `window.__sfx`).
5. **Finishing Final MP4 (`engine/finish.mjs` & `engine/render-hook.mjs`):**
   - `engine/finish.mjs` membaca `Clean_9x16.mp4`, VO `.mp3`, `words.json`, sidecar `.sfx.json` (atau `--sfx-file`), klip B-Roll `--replace` (dari `channels/solo-builder/_broll/`), overlay PNG `--overlay` (mis. `assets/bonus-card-overlay.png`), dan BGM opsional.
   - Jika `hookStyle` bukan `classic`, `engine/finish.mjs` memanggil `engine/render-hook.mjs` (headless Chrome CDP) untuk merender overlay hook transparan `_hook.png`.
   - `engine/finish.mjs` menulis file `.ass` di subfolder `output/_ass/` untuk auto-caption dari `words.json`, lalu menjalankan 1 pass `tools/ffmpeg.exe` (`-filter_complex`) untuk menggabungkan video dasar, `overlay` B-Roll, `overlay` PNG bonus, burn-in subtitle `.ass`, `overlay` Hook PNG, mixing audio (VO + SFX `adelay` + BGM `sidechaincompress` + `loudnorm=I=-14:TP=-1.5:LRA=11`) menjadi `<slug>_Final_9x16.mp4` (atau `_Final_WithBGM_9x16.mp4`).
   - Di akhir `engine/finish.mjs`, `engine/export-sync.mjs` menyalin MP4 final, `thumbnail_9x16.png`, dan `publish-pack.md` ke `G:\My Drive\PRO-Shorts-Studio-Exports\<channel>\<slug>\` (sesuai `config.json`).

---

## B. Temuan per Poin 1–7

### 1. Struktur Folder Relevan
* **`channels/solo-builder/`** (total `37` subdirektori):
  * `33` folder episode: `video-32-bot-wa-bukti-transfer` s/d `video-40-sistem-multi-cabang` (era PRO-System/Bot) dan `video-41-excel-pisah-data-ctrl-e` s/d `video-65-word-nomor-halaman-romawi-angka` (catatan: `video-61` tidak ada sebagai folder karena `video-60-word-edit-pdf-langsung` digeser ke slot V61). Struktur isi episode terbaru (`V65`): `project.json`, `publish-pack.md`, `script.txt`, `thumbnail_9x16.png`, `words.json`, `assets/` (`bonus-card-overlay.png`, MP3 VO), dan `output/` (`_Clean_9x16.mp4`, `_Clean_9x16.sfx.json`, `_Final_9x16.mp4`, `_ass/`, `previews/`).
  * `4` folder pendukung: `_brand/`, `_broll/`, `_shared-files/`, `_sticker/`, ditambah file root `minimal tech.MP3` dan `_channel-defaults.json`.
* **`scenes/`** (total `37` file HTML di root `scenes/` + 2 subdirektori `_lib/` dan `_assets/`):
  * `24` scene Office `v0.6`: `19` file `word-*.html`, `4` file `excel-*.html`, `1` file `ppt-*.html`.
  * `13` scene non-Office (`part1..4`, `bot-wa-*`, `auto-*`, `pecah-excel-*`, `rekonsiliasi-*`, `sistem-multi-cabang`).
  * `scenes/_lib/`: `engine.js`, `tokens.css`, `components.css`, `charts.js`, `dummy-data.js`, dan subfolder `scenes/_lib/office/` (`office-base.css`, `office-core.js`, `office-word.js`, `office-excel.js`, `office-ppt.js`, `office-menus.js`).
  * `scenes/_assets/`: `6` file PNG konten dummy (`v52-pas-foto-dummy.png`, `v59-foto-1.png`, `v59-foto-2.png`, `v59-foto-2-new.png`, `v59-foto-3.png`, `v59-foto-4.png`).
* **`channels/solo-builder/_shared-files/`** (`24` item): `23` file dokumen latihan/template (`.docx`, `.xlsx`, `.pptx`) untuk `video-41` s/d `video-65` (kecuali V60 yang memakai `1` subfolder `video-60_Bonus_Edit_PDF_Word/`).
* **`channels/solo-builder/_brand/`** (`27` item): `lynk-banner-header.png`, `lynk-profile-avatar.png`, `lynk-support-coffee.png`, dan `24` file cover produk `1080×1080` (`video-41-product-cover.png` s/d `video-65-product-cover.png`, tanpa `video-61`).

### 2. Pipeline Render (`render.mjs` & `engine/finish.mjs`)
* **Cara ambil frame (`render.mjs`):** Tidak memakai video `Page.startScreencast`. `render.mjs` menjalankan loop sinkron per frame (`for (let f = 0; f < totalFrames; f++)`), mengevaluasi `window.renderFrame(t)` via CDP `Runtime.evaluate`, lalu memanggil `Page.captureScreenshot({ format: 'png', fromSurface: true })` dan menulis buffer PNG ke `stdin` FFmpeg (`-f image2pipe -vcodec png`).
* **Viewport & Scaling (`render.mjs`):** Default `1080×1920` (`config.json → video.width`, `video.height`), `Emulation.setDeviceMetricsOverride` dengan `deviceScaleFactor: 1`, `mobile: false`, serta flag Chrome `--window-size=1080,1920 --force-device-scale-factor=1 --headless=new`.
* **FPS, Encoder, Bitrate/CRF (`render.mjs`, `config.json`, `engine/finish.mjs`):**
  * FPS: `30` (`config.json → video.fps`).
  * Video encoder: `libx264`, `-profile:v main`, `-level:v 4.1`, `-preset medium`, `-crf 17`, `-pix_fmt yuv420p`, `-g 30 -keyint_min 30 -sc_threshold 0 -bf 2`, color metadata `bt709` / range `tv`, `-movflags +faststart`.
  * Audio encoder: `render.mjs` menyisipkan track senyap `aac` (`aac_low`, `44100 Hz`, stereo, `128k`); `engine/finish.mjs` menggunakan `aac` (`aac_low`, `44100 Hz`, stereo, `192k`).
* **Lama render per video:** **Tidak diketahui** dari arsip disk — baik `render.mjs` maupun `engine/finish.mjs` hanya mencetak waktu proses (`elapsed`) ke stdout konsol dan tidak menyimpan log durasi render ke file mana pun di disk (`.studio-data/` maupun `channels/`).

### 3. Komponen UI Word/Excel (Dipakai Bersama vs Disalin per Video)
Dari `24` scene Office (`word-*`, `excel-*`, `ppt-*`):
* **Komponen bersama (`scenes/_lib/office/`):**
  * `office-base.css` dipakai oleh **`23/24`** scene Office (kecuali `scenes/excel-pisah-data-ctrl-e.html`).
  * `office-core.js` dipakai oleh **`23/24`** scene Office (menyediakan kamera, kursor Cross `╋` ↔ Arrow `↖`, ring klik, row counter, dan banner instruksi).
  * `office-word.js` (`OfficeWord.mountWord`) dipakai oleh **`15/19`** scene Word untuk merender title bar, ribbon tabs, ribbon `Home`/`View`, horizontal ruler, kertas `.wd-page`, status bar, kursor, dan banner layer.
  * `office-excel.js` (`OfficeExcel.mountExcel`) dipakai oleh **`3/4`** scene Excel (`excel-dropdown-anti-typo.html`, `excel-hapus-baris-kosong.html`, `excel-stok-otomatis-merah.html`), termasuk `#xl-dialog` bersama.
  * `office-ppt.js` (`OfficePpt.mountPpt`) dipakai oleh **`1/1`** scene PPT (`ppt-ratakan-kotak-align.html`).
  * `office-menus.js` (`OfficeMenus.mountMenuSystem`) dipakai oleh **`5/24`** scene (`excel-dropdown-anti-typo.html`, `excel-hapus-baris-kosong.html`, `excel-stok-otomatis-merah.html`, `ppt-ratakan-kotak-align.html`, `word-tabel-keluar-margin.html`). Catatan: `office-menus.js` hanya berisi definisi pohon menu Excel (`EXCEL_MENUS`) dan PPT (`PPT_MENUS`), **tidak** memiliki pohon menu Word.
* **Komponen yang disalin/ditulis manual per video (duplikasi):**
  * **Title bar, ribbon tabs, status bar, & wrapper `#office-camera`/`#office-banner-layer` ditulis ulang secara inline** di **`5/24`** scene Office yang tidak memakai `OfficeWord.mountWord` / `OfficeExcel.mountExcel`:
    1. `scenes/excel-pisah-data-ctrl-e.html`
    2. `scenes/word-kop-surat-anti-geser.html`
    3. `scenes/word-nomor-halaman-romawi-angka.html`
    4. `scenes/word-tanda-tangan-rapi.html`
    5. `scenes/word-titik-formulir-rapi.html`
  * **Ribbon tab non-`Home`/`View`** (`Insert`, `Design`, `Layout`, `Picture Format`, `Review`, `Table Layout`, `Header & Footer`, `File Backstage`) **tidak tersedia** di `office-word.js`, sehingga diinjeksi/ditulis manual di tiap file HTML (`12` scene Word yang memakai `OfficeWord.mountWord` menyisipkan `.xl-ribbon-bar` tambahan secara manual, selain `4` scene Word inline di atas).
  * **Ruler:** Disediakan bersama di `office-word.js` (`#wd-ruler-wrap`), namun diduplikasi manual di `3` scene Word inline (`word-kop-surat-anti-geser.html`, `word-tanda-tangan-rapi.html`, `word-titik-formulir-rapi.html`).
  * **Dialog Word (`10` file):** Seluruh dialog Word (`Page Borders`, `Borders and Shading Options`, `Open/Save As Confirm`, `Find and Replace`, `Page Setup`, `Start Enforcing Protection`, `Page Number Format`, `Sort Text`, `Choose a SmartArt Graphic`, `Table Properties`, `Paragraph / Tabs`) ditulis manual per scene di HTML/JS masing-masing.
  * **Dropdown/Context Menu Word (`10` file):** Karena `office-menus.js` tidak memiliki menu Word, dropdown/context menu Word (`Breaks`, `Page Number`, `Borders`, `Paste Options`, `Crop`, `Save as type`, `Right-click AutoFit / Table Properties`, `Backstage File`) ditulis manual per scene atau meminjam class CSS `.om-panel`.
  * **Isi dokumen / spreadsheet:** Seluruh isi dokumen Word dan sel/data Excel selalu dibuat spesifik per file scene.

### 4. Aset Visual (Ikon, Font, Warna, Screenshot Word Asli)
* **Sumber ikon:** Tidak menggunakan library ikon eksternal (seperti Fluent UI icons, Lucide, atau FontAwesome). Ikon berasal dari gabungan:
  1. **Karakter Unicode & Emoji OS** (contoh di `office-word.js`, `office-excel.js`, `office-ppt.js`, dan scene `word-*.html`: `📋`, `🔍`, `📖`, `📄`, `🌐`, `📑`, `🖼️`, `🗑️`, `🔒`, `🔗`, `▦`, `¶`, `≡`, `≣`, `⇕`, `▾`, `▸`, `✕`, `✓`).
  2. **Elemen HTML/CSS murni** (kotak/garis/titik CSS untuk `.xl-cf-badge`, tombol `Borders`, ikon `SmartArt` di `word-struktur-organisasi-otomatis.html`, ikon `Repeat Header Rows` di `word-tabel-pindah-halaman.html`).
  3. **SVG inline buatan sendiri** (kursor panah & cross di `office-core.js`/`office-word.js`/`office-excel.js`/`office-ppt.js`, ikon gembok dokumen di `word-kunci-dokumen-anti-edit.html`, ikon crop/oval di `word-pas-foto-cv-rapi.html`, dll.).
* **Font yang benar-benar ter-load saat render:**
  * `scenes/_lib/office/office-base.css` tidak memiliki `@font-face`; variabel CSS-nya adalah `--font-office: 'Segoe UI', 'Calibri', 'Inter', system-ui, -apple-system, sans-serif;` dan `--font-mono: 'Consolas', 'JetBrains Mono', ui-monospace, monospace;`.
  * Pengecekan `InstalledFontCollection` pada Windows yang menjalankan Chrome headless menunjukkan font sistem berikut **terpasang**: `Segoe UI`, `Calibri`, `Consolas`, `Times New Roman`, `Arial`, `Georgia`, `Cambria`, `Inter`, `Segoe UI Emoji`. Sebaliknya, `Be Vietnam Pro` dan `JetBrains Mono` **tidak terpasang di OS** (keduanya hanya berupa file `.ttf` di folder lokal `D:\PROYEK\PRO-Shorts-Studio\fonts\`), sehingga pemakaian `JetBrains Mono` pada HTML scene jatuh ke fallback `Consolas`.
  * `BeVietnamPro-Bold.ttf` (untuk Hook PNG di `engine/render-hook.mjs` via `@font-face` lokal dan untuk Caption `.ass` di `engine/finish.mjs` via `:fontsdir='fonts'`) benar-benar ter-load dari folder `fonts/`.
* **Warna (`scenes/_lib/office/office-base.css` & `production-spec.md` §2–§3):**
  * Aksen Office: Word `#185ABD`, Excel `#107C41` (dark `#0B5C30`, active header `#D3F0E0`), PowerPoint `#C43E1C`, PDF `#DC2626`.
  * Surface Office: Title bar / Ribbon tabs / Status bar `#F3F2F1`, Ribbon toolbar `#FFFFFF`, border `#D2D0CE` / `#E1DFDD`, teks utama `#1B1A19`, teks sekunder `#605E5C`.
  * Banner instruksi: Navy `#12355B` (atau variasi tema seperti `dark-slate-neon` pada `project.json`), border `#FACC15`, highlight `#FDE047`.
* **Screenshot Word/Office asli:** **Tidak ada.** Pemeriksaan seluruh `scenes/`, `scenes/_assets/`, dan `channels/solo-builder/` tidak menemukan satu pun file screenshot antarmuka Microsoft Word/Excel asli yang disimpan atau dipakai. File PNG di `scenes/_assets/` (`v52-pas-foto-dummy.png`, `v59-foto-1..4.png`) hanyalah gambar konten foto di dalam isi dokumen, dan file PNG di `channels/solo-builder/` hanyalah `bonus-card-overlay.png`, `thumbnail_9x16.png`, `_brand/*`, dan `_sticker/*`.

### 5. Animasi, Kamera, Caption, & Sinkronisasi VO
* **Aturan deterministik (`scenes/_lib/engine.js` & `production-spec.md` §4):** Dilarang menggunakan CSS `@keyframes`, `requestAnimationFrame`, `Math.random()`, dan `Date.now()`. Semua properti dihitung murni sebagai fungsi dari waktu `t` (detik) di `window.renderFrame(t)` menggunakan helper `prog(t, start, end)`, `lerp`, `easeInOutCubic`, `easeOutCubic`, `easeOutBack`, `spring`, dan `cameraRig`.
* **Gerakan kursor & efek klik (`scenes/_lib/office/office-core.js`):**
  * `addCursorMove(start, end, fromX, fromY, toX, toY)` menginterpolasi posisi `#office-cursor` menggunakan `easeInOutCubic`.
  * Kursor otomatis berganti antara Cross (`╋`, default Excel) dan Arrow (`↖`) berdasarkan `autoArrowAboveY` (`272px` untuk area ribbon/menu) atau `addCursorMode(...)`.
  * `addClick(at, x, y, ...)` menampilkan `#office-click-ring` (lingkaran kuning `#FACC15`, ukuran `78×78px`, skala `0.68 → 1.32`, durasi default `0.72s`) dan mendaftarkan SFX ke `window.__sfx`.
* **Highlight & Zoom:**
  * Highlight dilakukan lewat toggle CSS class deterministik pada `t` tertentu (`.lit`, `.active`, `.lit-err`, `.lit-ok`, `.selected-bad`, `.locked-lit`, dll.).
  * Zoom dilakukan pada `#office-camera` (`transform-origin: 0 0`) melalui `StudioEngine.cameraRig` dan helper `OfficeDirector.addCameraFocus` / `addClickZoomHold` (menggeser pusat fokus ke `targetX = 490`, `targetY = 820` agar tidak menabrak kolom UI kanan FB Reels `x > 930`). Layer `#office-banner-layer` dan `#office-row-counter` berada di luar `#office-camera` agar tetap statis dalam Safe Zone saat kamera zoom.
* **Caption & Hook (`engine/finish.mjs` & `engine/render-hook.mjs`):**
  * Caption **tidak** dirender di HTML scene, melainkan di-burn pada tahap `finish.mjs` menggunakan subtitle `.ass` (`libass`) dari `words.json`. Pada seri terbaru (`V63–V65`), `capScope: "broll"` (`capBrollOnly: true`), `capMode: "group"` (3 kata, kata aktif kuning `&H47E0FD&`), `capPos: "bottom"` (`y = 1580`), `capBox: true`.
  * Graphic Hook (`hookStyle: "highlighter"`) dirender terpisah sebagai PNG transparan oleh `engine/render-hook.mjs` dan di-overlay pada `t = 0..hookDur` (`2.6s`) dengan animasi ekspresi FFmpeg (`pop`/`slide`/`fade`).
* **Sinkronisasi dengan VO:**
  * Timestamp kata diambil dari `words.json` hasil Whisper forced alignment (`engine/align.py`) dan disalin secara manual saat penulisan timeline JS di `scenes/*.html` (memicu `addClick`, `addBanner`, `addCameraFocus`, `addSfx`, dan kondisi `if (t >= ...)`).
  * Event `window.__sfx` diekspor oleh `render.mjs` menjadi `.sfx.json`, lalu dibaca `engine/finish.mjs` dan ditunda per file audio via filter FFmpeg `adelay`.

### 6. Aturan di `SKILL.md` dan `production-spec.md` yang Mengatur/Membatasi Visual
* **Safe Zone & 2-Layer Layout (`production-spec.md` §2):**
  * Canvas `1080×1920` (9:16).
  * Layer 1 (Full-Bleed Data `0–1080 × 0–1920`): Latar aplikasi Office, kertas Word, grid Excel, area scroll diperbolehkan full-bleed.
  * Layer 2 (Strict Safe Zone `x 70–930`, `y 250–1660`): Wajib untuk Hook, Caption, Banner Instruksi (`#office-banner-layer` di `top: 1415px`), Dialog Popup, Highlight/Zoom Target, Row Counter (`x 72, y 274`), dan Hasil Akhir. Kolom kanan `x > 930` pada `y ≥ 1000` dihindari karena tombol Like/Komen/Share FB Reels; area bawah `y 1660–1920` dibatasi untuk platform bar.
  * Pemeriksaan otomatis dijalankan `render.mjs --preview` lewat `buildLayoutQaScript` (mengecek seluruh elemen teks yang tidak memiliki `data-qa-ignore="1"`).
* **Akurasi Menu & Zero-Skip (`SKILL.md` Aturan Inti #2):**
  * Wajib menampilkan jalur penuh Ribbon → Tombol → Dropdown Level 1 → Flyout Level 2 → Dialog Popup → OK tanpa melompati sub-menu, dengan nama tombol berbahasa Inggris Office asli dan kursor Cross (`╋`) di sel vs Panah (`↖`) di menu.
* **Hook, Zona Emas, Live Proof & B-Roll (`SKILL.md` #4, `production-spec.md` §5.5):**
  * Frame `0.00` wajib membuka dengan dokumen berantakan full-screen + teks konflik besar (`hookSize: 70–76`, dilarang `"hook": ""`) + aksi gagal & SFX awal (`0.15–1.00s`).
  * `0%` B-Roll di awal (`0–3s`); B-Roll wajah Dhana hanya di CTA akhir (`2,5–3,6s` terakhir) dipadukan dengan `assets/bonus-card-overlay.png`.
  * Wajib ada segmen Live Proof sebelum CTA.
  * Durasi target `31–32 detik` (maks keras `32 detik`, catatan: `V64` tercatat `36.45s` dan `V65` `38.45s`).
  * Klik solusi pertama ditargetkan pada zona emas `4,8–5,8 detik` (toleransi `4,5–6,5 detik`).
* **Larangan Teknis & Konten (`SKILL.md` #3, #5, `production-spec.md` §3.5, §4):**
  * `100%` data dummy fiktif merujuk `PT. ONE PIECE INDONESIA`; dilarang mencampur data internal asli.
  * Dilarang CSS `@keyframes`, `requestAnimationFrame`, `Math.random()`, `Date.now()`.
  * Dilarang menyebut kata `"laptop"` dan dilarang tanda elipsis `...` di VO.
  * Tidak boleh ada OBS / screen recording; `100%` motion graphic HTML (`office-base.css`).

### 7. Lingkungan Sistem
* **Versi Windows:** `Microsoft Windows 11 Pro`, Version `10.0.26200`, Build `26200`.
* **Microsoft Word Terpasang:** `Microsoft Office` (`ProPlus2024Volume`, `x64`), `C:\Program Files\Microsoft Office\Root\Office16\WINWORD.EXE`, `FileVersion` & `ProductVersion`: `16.0.20625.20206`.
* **Resolusi Layar:** `1600×900` (`\\.\DISPLAY1`, Primary).
* **Display Scaling:** `96 DPI` (`100%`).

---

## C. Daftar Elemen UI yang Digambar Manual, per File

### Library Bersama (`scenes/_lib/office/`)
* `scenes/_lib/office/office-base.css`: CSS untuk seluruh shell Office (`.xl-titlebar`, `.xl-ribbon-tabs`, `.xl-ribbon-bar`, `.xl-formulabar`, `.xl-grid-wrap`, `.xl-table`, `.xl-dialog`, `.xl-sheet-bar`, `.xl-status-bar`, `.wd-ruler-wrap`, `.wd-page`, `.ppt-strip`, `.ppt-slide-canvas`, `.om-panel`, `#office-click-ring`, `#office-banner-layer`).
* `scenes/_lib/office/office-core.js`: SVG kursor `cross` & `arrow`, DOM `#office-row-counter`, kontrol `#office-click-ring`, dan `#office-banner-box`.
* `scenes/_lib/office/office-word.js`: Title bar Word, ribbon tabs, ribbon `Home`, ribbon `View` (checkbox `Ruler`), horizontal ruler + tab stop `∟`, kanvas `.wd-page`, status bar, kursor pointer SVG, banner.
* `scenes/_lib/office/office-excel.js`: Title bar Excel, ribbon tabs, ribbon `Home` (`styles` / `editing`), formula bar, grid tabel + row/col headers, active cell + fill handle, selection box, `#xl-dialog`, sheet tabs, status bar, kursor cross SVG.
* `scenes/_lib/office/office-ppt.js`: Title bar PPT, ribbon tabs, ribbon `Home`, thumbnail strip 4 slide, kanvas 16:9 + smart guides, status bar, kursor pointer SVG.
* `scenes/_lib/office/office-menus.js`: Panel dropdown Level 1 & Flyout Level 2 (`EXCEL_MENUS`: `conditionalFormatting`, `highlightCellsRules`, `findAndSelect`, `deleteMenu`; `PPT_MENUS`: `arrange`, `align`) + ikon teks/CSS `ICONS`.

### Scene per Video (`scenes/`)
1. `scenes/excel-pisah-data-ctrl-e.html`: Seluruh UI Excel custom inline (tanpa `office-base.css`/`office-excel.js`: grid sel, formula bar, keycap 3D `Ctrl` + `E`, kartu perbandingan & hasil).
2. `scenes/excel-dropdown-anti-typo.html`: Memakai `office-excel.js` + `office-menus.js`; custom ribbon tab `Data` (`Data Validation`), isi `#xl-dialog` (`Data Validation` dialog), dropdown sel `▾` (`Lunas, Proses, Pending`), panel bukti `COUNTIF`.
3. `scenes/excel-hapus-baris-kosong.html`: Memakai `office-excel.js` + `office-menus.js`; isi `#xl-dialog` (`Go To Special` radio `Blanks`).
4. `scenes/excel-stok-otomatis-merah.html`: Memakai `office-excel.js` + `office-menus.js`; isi `#xl-dialog` (`Equal To` dialog).
5. `scenes/ppt-ratakan-kotak-align.html`: Memakai `office-ppt.js` + `office-menus.js`; kotak slide + selection handles + smart guides merah.
6. `scenes/word-titik-dua-rapi.html`: Memakai `office-word.js`; SVG pointer tambahan + isi surat resmi `PT. ONE PIECE INDONESIA`.
7. `scenes/word-tanda-tangan-rapi.html`: Inline penuh (tanpa `office-word.js`); title bar, ribbon tabs, ribbon `Home` & `Table Layout`, ruler, dokumen surat + grid tanda tangan, dropdown `Borders` (`.om-panel`), status bar, kursor, banner.
8. `scenes/word-titik-formulir-rapi.html`: Inline penuh (tanpa `office-word.js`); title bar, ribbon tabs, ribbon `Home` (termasuk launcher `↘`), ruler, dokumen formulir, dialog `Paragraph` + dialog `Tabs` (`#wd-dlg-paragraph`, `#wd-dlg-tabs`), keycap `Tab` / `Delete`, status bar, kursor SVG, banner.
9. `scenes/word-kop-surat-anti-geser.html`: Inline penuh (tanpa `office-word.js`); title bar, ribbon tabs, ribbon `Home`, ruler, dokumen kop surat + shortcut `###`, dropdown `Borders` (`.om-panel`), status bar, kursor, banner.
10. `scenes/word-hapus-halaman-kosong.html`: Memakai `office-word.js`; tombol ribbon custom pilcrow `¶`, `Font Size` chip aktif, popup `Page 2 of 2` / `Page 1 of 1` dan status bar custom.
11. `scenes/word-tanda-tangan-transparan.html`: Memakai `office-word.js`; ribbon `Picture Format` (`Wrap Text`, `Corrections`, `Color`), dropdown `Wrap Text` / `Corrections` / `Color` (`Set Transparent Color`), SVG tanda tangan mentah vs transparan.
12. `scenes/word-pas-foto-cv-rapi.html`: Memakai `office-word.js`; ribbon `Picture Format` (`Wrap Text`, `Crop`), panel menu `.om-panel` (`Wrap Text`, `Crop to Shape`, `Aspect Ratio`), 14 SVG shape/layout + 3 `<img>` CV.
13. `scenes/word-paste-bersih-chatgpt.html`: Memakai `office-word.js`; context menu klik kanan (`#ctx-menu` + `Paste Options: Keep Text Only (A)`), flyout ikon `Ctrl` (`#ctrl-flyout`).
14. `scenes/word-tabel-keluar-margin.html`: Memakai `office-word.js` + `office-menus.js`; tabel keluar margin kanan, ikon handle `✥`, context menu klik kanan (`AutoFit ▸` → `AutoFit to Window`).
15. `scenes/word-hapus-spasi-berlebih.html`: Memakai `office-word.js`; ribbon `Home` (`Editing → Replace`), dialog `Find and Replace` (`#fr-dialog`), keycap `Ctrl` + `H`.
16. `scenes/word-sort-nama-az.html`: Memakai `office-word.js`; dialog `Sort Text` (`#sort-dialog`: `Paragraphs`, `Text`, `Ascending`/`Descending`).
17. `scenes/word-bingkai-surat-anti-kepotong.html`: Memakai `office-word.js`; ribbon `Design` (`Page Borders`), dialog `Borders and Shading` (`#dlg-borders`) + sub-dialog `Borders and Shading Options` (`#dlg-options`) + dropdown `Measure from`, overlay `Print Preview A4`.
18. `scenes/word-tabel-pindah-halaman.html`: Memakai `office-word.js`; contextual tabs `Table Design` / `Layout` + ribbon `Table Layout` (`Repeat Header Rows`), handle `✥`, context menu klik kanan (`Table Properties...`), dialog `Table Properties` (`Row` tab + checkbox `Allow row to break across pages`), tampilan dual-page + gunting pemisah.
19. `scenes/word-4-foto-lampiran-rapi.html`: Memakai `office-word.js`; ribbon `Insert` (`Table`), `Table Layout` (`AutoFit`), dropdown grid `Insert Table 2×4` & `AutoFit` (`Fixed Column Width`), dropdown `Borders` (`No Border`), `8` elemen `<img>` foto lampiran.
20. `scenes/word-edit-pdf-langsung.html`: Memakai `office-word.js`; tampilan Backstage `File` (`#bs-panel-open`, `#bs-panel-saveas`), dialog konfirmasi konversi PDF ke Word (`OK`), dropdown `Save as type: PDF (*.pdf)`.
21. `scenes/word-kertas-f4-anti-kepotong.html`: Memakai `office-word.js`; ribbon `Layout` (`Size`), dropdown `Size` (`More Paper Sizes...`), dialog `Page Setup` (tab `Paper`: `Width`, `Height`, `OK`), kartu perbandingan `2×2` A4/Letter/Legal/F4, tampilan `Print Preview`.
22. `scenes/word-struktur-organisasi-otomatis.html`: Memakai `office-word.js`; ribbon `Insert` (`Shapes`, `SmartArt`), dialog `Choose a SmartArt Graphic` (`#dlg-smartart`: kategori `Hierarchy`, grid 6 layout, preview pane), `SmartArt Text` pane (`#sa-text-pane`), kanvas bagan organisasi interaktif (`#sa-frame`), keycap `Enter` + `Tab`.
23. `scenes/word-kunci-dokumen-anti-edit.html`: Memakai `office-word.js`; ribbon `Review` (`Restrict Editing`), side pane `Restrict Editing` (`#re-side-pane`), dialog `Start Enforcing Protection` / `Unprotect Document` (`#dlg-protect`), overlay chat WhatsApp (`#wa-hook-card`), ikon SVG Word-Gembok (`#word-lock-hero-badge`), pill tombol `Delete`, lensa status bar (`#statusbar-reject-lens`).
24. `scenes/word-nomor-halaman-romawi-angka.html`: Inline penuh (tanpa `office-word.js`); title bar, ribbon tabs + contextual tab `Header & Footer`, ribbon `Home` / `Layout` / `Header & Footer`, dropdown `Breaks` (`#wd-breaks-menu`), dropdown `Page Number` (`#wd-pgnum-menu`), dialog `Page Number Format` (`#dlg-pgnum-format`), dokumen 3 halaman + footer editing + blank page marker, status bar, kursor, banner.

---

## D. Kendala Teknis Jika Screenshot Word Asli Dijadikan Lapisan Dasar

Berdasarkan fakta arsitektur dan lingkungan yang teramati:
1. **Ketidakcocokan rasio & resolusi layar (`1600×900` vs `1080×1920`):** Resolusi layar utama saat ini adalah `1600×900` (rasio 16:9 landscape, tinggi maksimum `900 px` pada scaling `100%` / `96 DPI`), sedangkan kanvas video adalah `1080×1920` (rasio 9:16 portrait, tinggi `1920 px`). Satu screenshot jendela Word biasa di layar `1600×900` hanya memiliki tinggi maksimal `900 px` dan lebar `1600 px`, bukan `1080×1920`.
2. **Penurunan ketajaman saat kamera melakukan zoom (`render.mjs` & `office-core.js`):** Scene HTML melakukan zoom deterministik hingga `1.32×–1.95×` (`OfficeDirector.addCameraFocus` / `addClickZoomHold`) pada tombol ribbon dan elemen kecil. Gambar raster statis (PNG/JPEG) yang diperbesar `1.5×–1.95×` di atas kanvas `1080×1920` mengalami interpolasi piksel (berbeda dengan teks/border DOM vektor yang tetap tajam saat `transform: scale(...)` di Chrome).
3. **Kontrol perubahan state UI per frame (`window.renderFrame(t)`):** `render.mjs` merender deterministik per timestamp `t` (termasuk pergantian tab ribbon, kemunculan dropdown bertingkat, pembukaan/penutupan dialog, pengetikan karakter demi karakter, highlight tombol, pergeseran scrollbar/halaman, dan perubahan status bar). Screenshot statis tunggal tidak mengandung node DOM terpisah untuk menyembunyikan/menggeser bagian dokumen di belakang dropdown atau mengubah state tombol secara selektif.
4. **Kepadatan Ribbon Word `ProPlus2024Volume` pada lebar `1080 px`:** Pada lebar jendela `1080 px` di Windows, Microsoft Word asli melipat/menyusutkan beberapa grup ribbon menjadi tombol ringkas atau ikon kecil, sementara layout video memakai font/tombol besar agar terbaca dalam Strict Safe Zone (`x 70–930`, `y 250–1660`) di layar HP.
5. **Interaksi dengan QA Layout (`render.mjs → buildLayoutQaScript`):** QA otomatis di `render.mjs` memeriksa posisi `getBoundingClientRect()` elemen teks DOM terhadap Safe Zone (`x 70–930`, `y 250–1660`), sedangkan elemen dalam gambar bitmap tidak memiliki node DOM untuk diperiksa maupun diabaikan via `data-qa-ignore="1"`.

---

## E. Hal yang Tidak Bisa Dipastikan

1. **Lama render aktual per video (`render.mjs` dan `engine/finish.mjs`):** **Tidak diketahui**, karena kedua skrip hanya menampilkan durasi eksekusi (`elapsed`) ke stdout saat proses berlangsung dan tidak menyimpannya ke file log mana pun di repository maupun `.studio-data/`.
2. **Font fallback persis yang dipilih Chrome untuk setiap elemen teks saat render:** Di luar fakta dari `InstalledFontCollection` Windows (bahwa `Segoe UI`, `Calibri`, `Consolas`, `Times New Roman`, `Inter`, `Segoe UI Emoji` terpasang sedangkan `Be Vietnam Pro` dan `JetBrains Mono` tidak terpasang di OS), pemetaan glyph aktual per karakter (khususnya simbol Unicode dan emoji di Chrome headless) tidak diukur per node.
3. **Sampel `V64` keadaan "hasil akhir":** Pada `V64` (`word-kunci-dokumen-anti-edit.html`), state terkunci penuh beserta pesan penolakan Status Bar (`Read Only` + `Delete 3×`) berada pada `t = 26.20s` (diambil sebagai sampel), sedangkan segmen `27.15–32.70s` setelahnya menampilkan langkah membuka proteksi (`Stop Protection` + pengingat password) sebelum B-Roll CTA (`32.75–36.45s`).

---

## Daftar Sampel Frame (`1080×1920`, tanpa `--guides`)

1. **`V63` — `scenes/word-struktur-organisasi-otomatis.html`**
   * Ribbon terlihat (`Insert → SmartArt`): `_investigasi/frames/V63/frame_10_2s.png`
   * Dialog terbuka (`Choose a SmartArt Graphic`): `_investigasi/frames/V63/frame_13_0s.png`
   * Hasil akhir (`SmartArt` terpasang + Live Proof `Enter` + `Tab`): `_investigasi/frames/V63/frame_27_2s.png`
2. **`V64` — `scenes/word-kunci-dokumen-anti-edit.html`**
   * Ribbon terlihat (`Review → Restrict Editing`): `_investigasi/frames/V64/frame_10_2s.png`
   * Dialog & panel terbuka (`Start Enforcing Protection` + side pane `Restrict Editing`): `_investigasi/frames/V64/frame_21_8s.png`
   * Hasil akhir (`Read Only` terkunci + penolakan `Delete` & Status Bar): `_investigasi/frames/V64/frame_26_2s.png`
3. **`V65` — `scenes/word-nomor-halaman-romawi-angka.html`**
   * Ribbon terlihat (`Layout → Breaks`): `_investigasi/frames/V65/frame_10_6s.png`
   * Dialog & dropdown terbuka (`Page Number Format` + dropdown `i, ii, iii`): `_investigasi/frames/V65/frame_29_8s.png`
   * Hasil akhir (scroll `iii → 1` & zoom footer terpisah): `_investigasi/frames/V65/frame_33_5s.png`
