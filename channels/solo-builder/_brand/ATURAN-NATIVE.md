# Aturan Visual Word Native v1 (Untuk V66 dst)

> Berlaku mulai `V66` (`scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css`). Scene lama (`V65` dan sebelumnya) serta `office-word.js` tidak diubah.

1. **Wajib Acuan Word Asli:** Jangan menggambar tab, menu, dialog, ruler, atau halaman tanpa acuan screenshot dan pengukuran UI Automation dari Microsoft Word asli di PC produksi (`Microsoft Office ProPlus2024Volume x64`, `16.0.20625.20206`).
2. **Skala Asli + Faktor Tunggal:** UI digambar pada ukuran piksel asli Word (`96 DPI / 100%`), lalu diperbesar dengan satu faktor seragam (awal `2×`). Ribbon boleh terpotong di sisi kanan kanvas `1080×1920`; target klik yang berada di luar layar atau tepi kanan dibawa oleh kamera virtual ke dalam Strict Safe Zone (`x 70–930`, `y 250–1660`).
3. **Tipografi, Ikon SVG Garis & Warna Akurat:**
   - Gunakan `Segoe UI`; font tebal (`bold`/`semibold`) hanya dipakai jika aslinya tebal.
   - Seluruh ikon UI menggunakan **SVG gaya garis (Fluent UI System Icons)**, **0% emoji** pada antarmuka Word.
   - Seluruh palet warna diambil langsung dari piksel acuan screenshot Word asli (`channels/solo-builder/_brand/referensi-word/`).
4. **Struktur Shell Word Mengikuti Asli:** Title bar, ribbon tabs, ribbon toolbar (ukuran tombol, pemisah grup, nama grup, tombol dialog launcher `↘`), horizontal ruler, dan status bar mengikuti struktur, proporsi, serta label asli Microsoft Word.
5. **Menu & Dialog Lengkap:** Dropdown dan dialog harus digambar lengkap sesuai aslinya, termasuk item/kontrol yang tidak diklik dalam tutorial maupun item yang sedang redup (*disabled*).
6. **Perilaku Interaksi Otentik:**
   - Kursor bergerak ke target → item tersorot (*hover*) → klik → menu/dialog langsung muncul.
   - Di dalam area teks dokumen, kursor berubah menjadi I-Beam (`I`), sedangkan di ribbon/menu/dialog menjadi Panah (`↖`).
   - Status bar (nomor halaman, jumlah kata) dan ruler (lebar/margin halaman aktif) ikut berubah sesuai kondisi dokumen.
7. **Halaman A4 Murni:** Halaman dokumen memiliki proporsi A4 dan margin asli Word, bersih tanpa badge tambahan atau hiasan di atas kertas.
8. **Pemisahan Lapisan Tutor:** Caption, banner instruksi, dan ring klik kuning berada di lapisan tutor terpisah dan tidak boleh menutupi menu atau dialog yang sedang terbuka.

*Catatan acuan:* Abaikan add-on **Office Tab** dan **taskbar Windows** saat mengambil maupun meniru tampilan Word asli.

---

### a. SIMPAN DAN PAKAI ULANG
- Komponen UI yang sudah lolos penilaian visual wajib disimpan sebagai komponen bersama di `scenes/_lib/office/` (bukan ditulis *inline* di file scene).
- Sebelum membuat komponen baru, cek **Daftar Komponen Lolos** di bawah terlebih dahulu.
- Semua perbaikan visual dilakukan pada komponen bersama tersebut, bukan ditambal terpisah per scene.
- Jangan membuat komponen spekulatif yang belum dibutuhkan oleh video yang sedang diproduksi.

### b. SAFE ZONE SAAT AKSI & ANTI-RUANG KOSONG
- Target kursor, ring klik, item tersorot, dropdown terbuka, isi dialog aktif, dan hasil yang sedang dibahas wajib berada di area `x 70–930`, `y 250–1660`.
- Elemen Word yang pasif boleh berada di luar area safe zone.
- Jendela Word wajib tetap menempel di tepi atas kanvas tanpa celah abu-abu (`panY <= 0`); bawa target ke dalam safe zone menggunakan **zoom dan pan horizontal** (serta pan negatif bila sedang zoom penuh), bukan menurunkan jendela ke bawah `y = 0`.
- **Anti-Ruang Kosong pada Overview Multi-Halaman:** Saat menampilkan mode `overview` beberapa halaman di kanvas `9:16`, **dilarang** menahan kamera di `zoom: 1.0` sehingga kertas terlihat kecil (< `460px` tinggi terender, dicek otomatis oleh `render.mjs` QA). Gunakan `zoom >= 1.55x` (ideal `2.15x–2.50x` dengan `panY < 0` atau *pan sweep* antarhalaman).
- **Anti-Statis > 1,5 Detik:** Setiap segmen narasi aktif yang berdurasi lebih dari `1,5 detik` wajib memiliki gerak kamera (*pan/zoom*), aksi kursor/dokumen, atau overlay penjelas tutor yang berubah mengikuti VO agar visual tidak terasa diam/membosankan.

### c. DAFTAR KOMPONEN LOLOS
| Nama Komponen | File | Video Pertama yang Memakai | Catatan |
| :--- | :--- | :--- | :--- |
| Shell Word Native v1 (Title Bar, Tabs, Ruler, Status Bar, Pure A4 Pages, Tutor Layer) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V66` (`scenes/word-landscape-satu-halaman-v66-test.html`) | Skala `1x` asli Word 2024 × `2.0`, Segoe UI, ikon SVG garis |
| Ribbon Tab `Layout` (Grup `Page Setup`, `Paragraph`, `Arrange` + Launcher) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V66` (`scenes/word-landscape-satu-halaman-v66-test.html`) | Mengikuti acuan `a_tab_layout.png` |
| Dialog `Page Setup` (Tab `Margins`, Tile `Portrait/Landscape`, Preview, Dropdown `Apply to`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V66` (`scenes/word-landscape-satu-halaman-v66-test.html`) | Mengikuti acuan `d_dialog_pagesetup_margins_landscape.png` & `e_dialog_pagesetup_applyto_dropdown.png` |
| Dropdown `Orientation` (Ribbon `Layout`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V66` (`scenes/word-landscape-satu-halaman-v66-test.html`) | Mengikuti acuan `c_menu_orientation.png` |
| Ribbon Tab `Design` (`Document Formatting` & `Page Background`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V67` (`scenes/word-watermark-logo-rahasia.html`) | Mengikuti acuan `g_tab_design.png` & UIA |
| Dropdown `Watermark` (Gallery + `Custom Watermark...` + `Remove Watermark`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V67` (`scenes/word-watermark-logo-rahasia.html`) | Mengikuti acuan `h_menu_watermark.png` |
| Dialog `Printed Watermark` (`Picture watermark` + `Washout` & `Text watermark` + `Semitransparent`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V67` (`scenes/word-watermark-logo-rahasia.html`) | Mengikuti acuan `i_dialog_printed_watermark.png` & `410×324` UIA |
| Ribbon `Home → Styles` (`Normal`, `No Spacing`, `Heading 1`, `Heading 2`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V68` (`scenes/word-daftar-isi-otomatis.html`) | Mengikuti acuan `j_tab_home_styles.png` |
| Ribbon Tab `References` + Dropdown `Table of Contents` + Dialog `Update Table of Contents` | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V68` (`scenes/word-daftar-isi-otomatis.html`) | Mengikuti acuan `k_tab_references.png`, `l_menu_toc_dropdown.png`, & `l_menu_toc.png` |
| Ribbon Tab Kontekstual `Header & Footer` (`Options → Different First Page`, `Close Header and Footer`) + Zona/Tag `Header` & `First Page Header` | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V69` (`scenes/word-kop-halaman-satu.html`) | Mengikuti acuan `m_tab_header_footer.png`, `n_header_different_first_page.png`, & `uia-header-footer.json` |
| Panel `File` Backstage (`Options`), Dialog `Word Options` (`Proofing`: `Check spelling as you type`, `Mark grammar errors as you type`, `OK`), & Garis Keriting `.wn-sq-red` / `.wn-sq-blue` | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V70` (`scenes/word-hapus-garis-ejaan.html`) | Mengikuti acuan `o_file_backstage.png`, `p_word_options_proofing.png`, & `uia-options-proofing.json` |
| Ribbon Tab `Insert` (`Tables → Table ▾`), Dropdown `Table` (`10×8` grid + `Convert Text to Table...`), & Dialog `Convert Text to Table` (`263×316`, `Separate text at → Other`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V71` (`scenes/word-teks-wa-jadi-tabel.html`) | Mengikuti acuan `q0_tab_insert.png`, `q1_menu_table.png`, `r_dialog_convert_text_to_table.png`, & `uia-insert-table.json` |
| Overlay Transparan Silang Besar `STOP` (`#wn-stop-overlay` via `dir.setStopOverlay`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V72+` | Scrim merah ultra-tipis (`0.08`) + Silang `✕` (`0.72`) + pill agar dokumen salah di belakang tetap terlihat jelas saat SFX `office-kit/wrong-alert` |
| Ribbon `Home → Paragraph` (`Numbering ▾`), `Numbering Library` (`#wn-dd-numbering`), Context Menu Sel Tabel (`#wn-ctx-table` → `Delete Cells...`), & Dialog `Delete Cells` (`#wn-dlg-delete-cells`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V72` (`scenes/word-nomor-urut-tabel.html`) | Mengikuti acuan `s_tab_home_paragraph.png`, `t_menu_numbering.png`, `u_context_table_delete.png`, & `v_dialog_delete_cells.png` |
| Menu Klik Kanan Ribbon (`#wn-ctx-ribbon` → `Customize the Ribbon...`), Tab `Word Options → Customize Ribbon` (`#wn-opt-pane-cust`), Tab `Developer → Controls` (`#wn-rib-developer`, `Check Box Content Control`, `Properties`, `Legacy Tools`), Dialog `Content Control Properties` (`#wn-dlg-cc-props`), & Dialog `Symbol Wingdings 2` (`#wn-dlg-symbol`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V73` (`scenes/word-kotak-centang-checklist.html`) | Mengikuti acuan `w_ctx_ribbon_customize.png`, `x_dialog_customize_ribbon.png`, `y_tab_developer_controls.png`, `z_dialog_cc_properties.png`, & `z2_dialog_symbol_wingdings2.png` |
| Ribbon `Home → Font` lengkap (`Calibri`, `11`, `A^`, `A▾`, `Aa ▾` `#wn-btn-changecase`, `Clear Formatting`, `B/I/U/ab/x₂/x²/Text Effects/Highlight/Font Color`) & Dropdown `Change Case` (`#wn-dd-changecase`: `Sentence case.`, `lowercase`, `UPPERCASE`, `Capitalize Each Word`, `tOGGLE cASE`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V74` (`scenes/word-change-case-kapital.html`) | Mengikuti acuan `s_tab_home_paragraph.png` & `z3_menu_changecase.png` |
| Dialog `Paragraph` (`#wn-dlg-paragraph`: Tab `Indents and Spacing` & Tab `Line and Page Breaks`, `Keep with next` `#wn-para-chk-next`, `Keep lines together` `#wn-para-chk-lines`, `OK` `#wn-para-ok`) & Launcher `Paragraph ↘` (`#wn-para-launcher`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | *(Komponen siap pakai — belum dipakai scene tayang)* | Mengikuti acuan `z4_dialog_paragraph_linebreaks.png` |
| Tab Kontekstual `Table Design` + `Table Layout` (`#wn-tab-table-layout`, `#wn-rib-table-layout` dengan grup `Data → fx Formula` `#wn-btn-formula`), Dialog `Formula` (`#wn-dlg-formula`: `=SUM(ABOVE)`, dropdown `Number format` `#.##0`, `OK` `#wn-formula-ok`), & Context Menu Field (`#wn-ctx-field`: `Update Field` `#wn-ctx-update-field`) | `scenes/_lib/office/office-word-native.js` + `scenes/_lib/office/office-word-native.css` | `V75` (`scenes/word-rumus-sum-tabel.html`) | Mengikuti acuan `z5_tab_table_layout_formula.png`, `z6_dialog_formula_sum.png`, & `z7_ctx_update_field.png` |
