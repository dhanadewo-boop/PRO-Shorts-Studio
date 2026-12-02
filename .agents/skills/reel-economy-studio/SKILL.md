---
name: reel-economy-studio
description: Workflow produksi dokumenter long-form YouTube 16:9 (15-20 menit) khusus channel Reel Economy di D:\PROYEK\PRO-Shorts-Studio: ide & fact-check, ElevenLabs API hemat kredit (sanitizer + dry-run + potong hening + align per bab), aturan ketat 0% visual reuse (foto arsip + video 35mm + animasi 2D variatif + stickman kertas arsip), 7 gaya selective editorial emphasis TANPA auto-caption, 5 BGM Act crossfade 3.0 detik + SFX presisi, proteksi CPU & ukuran YouTube 180-250 MB, Director Screening Room + review-notes.json, auto chapters.txt & Soft-CC subtitles-en.srt, serta Publish Pack ala Depth Theory (Hook + Chapters + Academic/Historical Sources + Credits). Gunakan saat user ingin membuat, merevisi, atau mempublikasikan episode Reel Economy.
---

# Reel Economy Studio — 16:9 Long-Form Documentary Workflow (YouTube Tier-1)

Workspace root: `d:\PROYEK\PRO-Shorts-Studio`
Channel folder: `channels/reel-economy/<ep-slug>/`

---

## Core Non-Negotiable Rules

1. **STRICT 0% Visual Reuse:** Every single shot across the entire 15–20 min documentary MUST use a unique photo, 35mm archival video cut, or 2D animation (`auditZeroReuse` must report `duplicates: []`).
2. **NO Burned Auto-Captions:** Never render word-by-word Shorts auto-captions onto video. Instead use **7 varied Selective Editorial Emphasis styles** (`pill`, `stamp`, `editorial`, `quote`, `highlight`, `ticker`, `callout`) via `tools/render-reel-overlays.mjs`.
3. **Always Export Clean Soft-CC (`output/subtitles-en.srt`) & `output/chapters.txt`:** Generated automatically by `tools/stitch-reel.mjs` from `vo-align/*.json` for YouTube's CC tab (SEO + accessibility without cluttering picture).
4. **Visual Variety Standards:**
   - **Cold Open (Vector ONLY — single standard, NO dual options):** Always open with a sharp SVG/Canvas 2D **Vector Opening** (crisp high-contrast architectural/vector reveal like `vector-wallstreet-opening`) + punchy archival montage. Never waste time rendering 2 opening variants.
   - **Stickman Sketches (KEEP warm archival paper texture):** User loves warm archival paper stickmen — vary hats (`cap`, `fedora`, `tophat`), poses, multi-character scenes, and hand-drawn props on every appearance.
   - **Varied Charts & Stats:** Never repeat the same chart template back-to-back. Rotate `data-climb-chart`, `growth-curve`, `scale-balance`, `gauge-compare`, `compare-bars`, `sucker-rally-chart`, `domino-chain`, `bubble-timeline`, `order-slip-chaos`, `belief-dissolve`, and 3 `stat-counter` themes (`crimson-alert`, `ticker`, `newspaper`).
   - **Media Mix:** Blend curated Public Domain **35mm archival video** (Prelinger/Archive.org, visually QA'd via contact sheets) + sharp **archival photos** (Wikipedia `pageimages` / Library of Congress / NARA; use `portrait: true` blurred-backdrop framing on vertical portraits so foreheads are NEVER cropped!).
5. **Master Audio & Transitions:**
   - Normalize **VO only** (`-15 LUFS`, final master `~-14 LUFS`, `True Peak < -0.2 dBFS`) — NEVER apply `loudnorm` after mixing BGM.
   - All inter-chapter BGM transitions MUST be built in **ONE continuous Master Audio Pass** in `tools/stitch-reel.mjs`: **5 continuous Scott Buckley BGM Acts joined with TRUE 3.0s overlap `acrossfade=d=3.0:c1=qsin:c2=qsin`**, 1 uninterrupted vinyl room-tone bed (`-41 dB`), and global VO-synced SFX cues aligned to exact word timestamps in `vo-align/*.json`.
   - **YouTube Content-ID Safe BGM Rule:** ONLY use verified claim-free tracks in `channels/reel-economy/bgm/` (`01_tension_decoherence.mp3`, `02b_mystery_permafrost.mp3`, `03_somber_adrift.mp3`, plus any newly verified clean tracks). **NEVER use `Passage of Time`** (archived in `_claimed_sentric_avoid/` due to Sentric Music Publishing third-party false Content ID claims).
6. **Thermal/CPU Safety & Upload-Friendly Size (`180–250 MB`):**
   - `tools/assemble-reel.mjs` & `tools/stitch-reel.mjs` automatically cap FFmpeg `-threads` to half CPU cores (`2..4`) and use compact YouTube-ready defaults (`-profile:v high -preset veryfast -crf 23 -maxrate 2400k -bufsize 4800k -g 120`, subtle grain `noise=alls=2:allf=t`) so 15–16 min 1080p lands naturally around **`180–250 MB`** without overheating/crashing the PC.
7. **Director's Screening Room Philosophy:**
   - Antigravity runs heavy production in the background.
   - The Web App (`Pro Video Studio` → **Reel Economy**) is a clean **16:9 Screening Room & Revision Notes hub** (zero Shorts/auto-caption clutter).
   - User watches chapters or master, sets approval statuses (`approved` / `needs_revision`), and writes general or timestamped notes saved to `channels/reel-economy/<slug>/review-notes.json` (+ `review-notes.md`).
   - When the user says *"kerjakan revisi dari web app"*, read `review-notes.json`, fix ONLY affected chapters, rebuild them, and mark resolved notes `done: true`.
8. **100% Clean Organic Signal, TV-First Readability & Paced Testing (Updated 30 Nov 2026):**
   - **NEVER self-view, self-like, or self-comment** with secondary accounts, and **NEVER share links to relatives/Indonesian WA circle groups** (destroys AVD and poisons YouTube's Tier-1 US/UK audience matching).
   - **YouTube Only** until validated (postpone creating a Facebook Page).
   - **TV-First Readability:** Keep charts, numbers, editorial emphasis, and historical quotes large and high-contrast for living-room TV viewing.
   - **Pacing & Iteration Rule:** Publish at a sustainable **1 video per 10–14 days** (Ep. 02–03 using remaining ElevenLabs Starter credits before **25 Dec 2026**). Never re-upload a live episode to tweak edits—only iterate **Thumbnail + Title** for CTR on a live video, and apply structural/editing upgrades to the **next episode** after observing 5–7 days of clean organic data.
   - **Kill / Scale Gate (25 Dec 2026):** Evaluate clean organic CTR (>4%), AVD, and impressions growth before renewing ElevenLabs.
9. **3 Structural Upgrades Mandatory for Ep 02+ (From Ep 01 Ask Studio Audit, 2 Dec 2026 — AVD 7:53 / 49.6%, Browse CTR 4.04% vs Suggested CTR 1.54%):**
   - **Tighten Post-Hook Bridge (`1:00–2:00` anti-drop):** Ep 01 dropped `100% → 60%` when pivoting straight from the `$1 trade` cold open into broad 1920s historical context. **Rule:** Immediately after the 60–75s Cold Open, spend **45–60s directly on the core mystery / stakes / mechanism** before zooming out into broader historical background.
   - **Hard Act-Reset at the ~5:30–6:00 Turning Point (`6:00` anti-drop):** Ep 01 stepped down `60% → 44%` (`5:54–7:01`) at the shift from bubble buildup into the crash. **Rule:** Insert an unmistakable **pattern interrupt** when shifting from setup to crisis—brief audio/BGM drop + impact hit + dramatic full-screen Date/Title card + faster pacing / fresh animation style.
   - **Suggested-First Thumbnail Clarity (`168×94px` mobile sidebar):** Because Suggested delivers ~75–80% of early impressions, every thumbnail MUST use **1 clear human/object focal point + extreme contrast + max 2–3 words or 1 bold numeric contrast** (like `$48 ↓ $1`), never abstract/text-only designs.
   - **Locked Next Episode (Teased in Ep 01 Outro):** **Ep 02 = March 1933 — The National Bank Holiday** (*"the week every bank in America shut its doors, and the bold plan that opened them again"*), target publish **Sunday 13 Dec 2026, 21:00 WIB** (after observing Ep 01 clean organic data through day 5–7).

---

## End-to-End 7-Stage Pipeline

### Stage 1: Brainstorm, Script & Fact-Check (Shared Workspace)
- Pick an evergreen, high-intrigue Tier-1 economic/financial history topic (anti-duplicate).
- Structure: **Cold Open (60–75s)** + **8–10 Chapters** (~14,000–16,000 chars, 15–17 min) + **5 Musical Acts**.
- **Fact-Check EVERY statistic, date, name, and direct quote BEFORE generating VO**, logging real authoritative source URLs (`Federal Reserve History`, `Library of Congress`, `SEC Historical Society`, academic papers, books) for the final Publish Pack.
- Save cleaned per-chapter scripts into `channels/reel-economy/<slug>/vo-scripts/00_cold_open.txt` .. `10_*.txt`.

### Stage 2: ElevenLabs API VO + Credit Guard + Silence Trim + Per-Chapter Align
- Local API config (gitignored): `elevenlabs-key.local.json` (`{ "apiKey": "sk_...", "voiceId": "...", "modelId": "eleven_multilingual_v2", "voiceSettings": { "stability": 0.50, "similarity_boost": 0.75, "style": 0.0, "use_speaker_boost": true } }`).
- **ALWAYS dry-run first (0 credits spent)** to inspect sanitized character count & savings:
  ```powershell
  node tools/gen-reel-vo.mjs --ep channels/reel-economy/<slug>
  ```
- After user confirms credit count, execute:
  ```powershell
  node tools/gen-reel-vo.mjs --ep channels/reel-economy/<slug> --run
  ```
  - Automatically strips markdown/stage cues (`[PAUSE]`, `# Headers`, etc.), skips existing MP3s (`--skip-existing`), trims ElevenLabs leading/trailing dead silence (`silencedetect` keeping `0.02s` lead / `0.06s` trail), and runs `engine/align.py` per chapter into `vo-align/<chapter>.json`.
- If user uploaded MP3s manually into `vo/`, run:
  ```powershell
  node tools/gen-reel-vo.mjs --ep channels/reel-economy/<slug> --trim-only
  ```

### Stage 3: Curate Assets (0% Reuse) & Visual Contact-Sheet QA
- Curate unique archival photos + cut unique 35mm clips (`footage/`).
- **Mandatory Contact-Sheet QA:** Generate grid contact sheets of ALL new photos and 35mm clips and visually inspect every frame with `read_file` BEFORE assembling. Replace any unrelated, blurry, watermarked, or off-topic shots immediately.
- Author `timeline-cold-open-opt2.json` and `timeline-ch01..ch10.json` with exact SFX timestamps locked to `vo-align/*.json`.
- Verify 0% reuse:
  ```powershell
  node tools/stitch-reel.mjs --ep channels/reel-economy/<slug> --opening opt2 --audit-only
  ```

### Stage 4: Render Overlays, 2D Animations & Chapter Previews
- Render all selective editorial PNG overlays:
  ```powershell
  node tools/render-reel-overlays.mjs --timeline channels/reel-economy/<slug>/timeline-<ch>.json
  ```
- Render 2D Canvas animations with cache + inspect generated `anim/*.sheet.jpg` contact sheets for zero clipping/overlap:
  ```powershell
  node tools/render-reel-anim.mjs --spec channels/reel-economy/<slug>/timeline-<ch>.json --skip-existing
  ```
- Assemble chapter previews into `output/cold-open-opt2-vector.mp4` and `output/segments/ch01.mp4`..`ch10.mp4`:
  ```powershell
  node tools/assemble-reel.mjs --timeline channels/reel-economy/<slug>/timeline-ch01-*.json --out channels/reel-economy/<slug>/output/segments/ch01.mp4
  ```

### Stage 5: Director Screening & Revision Loop (Web App)
- User reviews chapters in **Pro Video Studio → Reel Economy Screening Room** (or VLC), marks chapters `Approved ✓`, and logs general or timestamped notes to `review-notes.json`.
- Antigravity reads `review-notes.json` / `review-notes.md`, executes only requested chapter fixes, re-renders affected chapters, and marks completed notes `done: true`.

### Stage 6: Master Final Render (Crossfade Audio + Auto Chapters & `.srt` + Audio QA)
- Trigger via Web App **"Render Final (Master 1080p)"** button or CLI:
  ```powershell
  node tools/stitch-reel.mjs --ep channels/reel-economy/<slug> --opening opt2 --mode copy
  ```
  *(Use `--mode youtube` if older high-bitrate segments need 1-pass `~180–250 MB` compression.)*
- Automatically produces:
  - Final 1080p MP4 (`~180–250 MB`, 5 BGM Acts crossfaded 3.0s, uninterrupted vinyl bed, `-14 LUFS`, 0 silence gaps)
  - `output/chapters.txt` (exact YouTube timestamps)
  - `output/subtitles-en.srt` (clean English Soft-CC for YouTube CC tab)
- Always run fast audio-only (`-vn`) `ebur128` + `silencedetect` check on full master & Act boundaries.

### Stage 7: Viral 16:9 Thumbnail, Depth-Theory Publish Pack & Tier-1 Scheduling
- **Thumbnail 16:9 Formula (MagnatesMedia × Johnny Harris × ColdFusion):**
  - 3-Layer Depth (dark moody archival background + sharp rim-lit hero focal element + foreground depth interrupter).
  - Curiosity Gap synergy with Title (**NEVER repeat title text on thumbnail**); max 2–4 punchy words passing the mobile **Squint Test** (`168×94px` legible in `<0.5s`).
  - Dark cinematic base + single 10% high-contrast pop color (Crimson Red or Gold).
- **Publish Pack (`publish-pack.md`) — 4-Part Depth-Theory Format:**
  1. 3 High-CTR Title options + Pinned Comment (curiosity/discussion trigger).
  2. Immersive 2-sentence `"Picture this: ..."` description hook (zero begging).
  3. Exact `chapters.txt` timestamps (`0:00 ...`).
  4. **Sources:** Verified historical/academic links + **Footage, Photos & Music Credits** (including mandatory **CC-BY 4.0 Scott Buckley** attribution!).
- **Best Tier-1 Publish Schedule (US + UK Peak Overlap in WIB):**
  - **#1 Prime Slot:** **Sunday 21:00–22:00 WIB** (`9:00–10:00 AM EST` / `2:00–3:00 PM UTC`).
  - **#2 Secondary Slot:** **Monday or Tuesday 23:30–01:00 WIB** (`12:30–2:00 PM EST` / `5:30–7:00 PM UTC`).
  - Avoid Friday/Saturday nights (US/UK offline/out-of-home).
