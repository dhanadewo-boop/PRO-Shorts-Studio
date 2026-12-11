import argparse
import difflib
import json
import os
import re
import subprocess
import tempfile
from faster_whisper import WhisperModel

STUDIO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_studio_config() -> dict:
    cfg_path = os.path.join(STUDIO_ROOT, "config.json")
    if os.path.isfile(cfg_path):
        with open(cfg_path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


CONFIG = load_studio_config()
_CFG_PATHS = CONFIG.get("paths", {})
_CFG_WHISPER = CONFIG.get("whisper", {})

FFMPEG_PATH = _CFG_PATHS.get(
    "ffmpeg",
    r"tools/ffmpeg.exe",
)
if not os.path.isabs(FFMPEG_PATH):
    FFMPEG_PATH = os.path.join(STUDIO_ROOT, FFMPEG_PATH)
WHISPER_MODELS_DIR = _CFG_PATHS.get("whisperModelsDir", "models")
if not os.path.isabs(WHISPER_MODELS_DIR):
    WHISPER_MODELS_DIR = os.path.join(STUDIO_ROOT, WHISPER_MODELS_DIR)


def detect_edge_silences(audio_path: str, total_dur: float, noise_db: str = "-42dB") -> tuple[float, float]:
    """Return (leading_silence_sec, trailing_silence_sec) detected via FFmpeg silencedetect."""
    cmd = [FFMPEG_PATH, "-i", audio_path, "-af", f"silencedetect=noise={noise_db}:d=0.03", "-f", "null", "-"]
    proc = subprocess.run(cmd, stderr=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8", errors="ignore")
    starts = [float(x) for x in re.findall(r"silence_start:\s*([0-9.]+)", proc.stderr)]
    ends = [float(x) for x in re.findall(r"silence_end:\s*([0-9.]+)", proc.stderr)]

    lead = 0.0
    if starts and ends and starts[0] <= 0.03:
        lead = ends[0]

    trail = 0.0
    if starts and total_dur > 0:
        if len(starts) > len(ends):
            # Final silence runs all the way to EOF
            trail = max(0.0, total_dur - starts[-1])
        elif ends and ends[-1] >= total_dur - 0.06:
            trail = max(0.0, total_dur - starts[-1])

    return round(lead, 3), round(trail, 3)


def trim_edge_silence(
    audio_path: str,
    noise_db: str = "-42dB",
    min_lead: float = 0.04,
    keep_lead: float = 0.01,
    min_trail: float = 0.06,
    keep_trail: float = 0.03,
) -> tuple[str, float, float]:
    """Tightly trim BOTH leading and trailing silence for instant 0.00s start & seamless loop."""
    total_dur = get_audio_duration(audio_path)
    if total_dur <= 0.6:
        return audio_path, 0.0, 0.0

    lead, trail = detect_edge_silences(audio_path, total_dur, noise_db=noise_db)
    cut_start = max(0.0, round(lead - keep_lead, 3)) if lead > min_lead else 0.0
    cut_end_amount = max(0.0, round(trail - keep_trail, 3)) if trail > min_trail else 0.0
    trim_end = round(total_dur - cut_end_amount, 3)

    if (cut_start <= 0.0 and cut_end_amount <= 0.0) or (trim_end - cut_start) < 0.5:
        return audio_path, 0.0, 0.0

    out_dur = round(trim_end - cut_start, 3)
    fade_out_st = max(0.0, round(out_dur - 0.015, 3))
    af = f"afade=t=in:st=0:d=0.008,afade=t=out:st={fade_out_st:.3f}:d=0.015"

    base, ext = os.path.splitext(audio_path)
    tmp_out = f"{base}.__trim_tmp{ext}"
    print(
        f"[Align] Auto-trim hening (Loop): awal -{cut_start:.2f}s, akhir -{cut_end_amount:.2f}s "
        f"({total_dur:.2f}s -> {out_dur:.2f}s)...",
        flush=True,
    )
    # Place -ss / -to after -i for sample-accurate cut without MP3 frame drift
    cmd = [FFMPEG_PATH, "-y", "-i", audio_path, "-ss", f"{cut_start:.3f}", "-to", f"{trim_end:.3f}", "-af", af]
    if ext.lower() == ".mp3":
        cmd += ["-c:a", "libmp3lame", "-b:a", "192k", tmp_out]
    else:
        cmd += [tmp_out]

    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="ignore")
    if res.returncode == 0 and os.path.isfile(tmp_out) and os.path.getsize(tmp_out) > 1000:
        os.replace(tmp_out, audio_path)
        return audio_path, cut_start, cut_end_amount
    if os.path.isfile(tmp_out):
        try:
            os.remove(tmp_out)
        except OSError:
            pass
    return audio_path, 0.0, 0.0


def get_audio_duration(audio_path: str) -> float:
    cmd = [FFMPEG_PATH, "-i", audio_path]
    proc = subprocess.run(cmd, stderr=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8", errors="ignore")
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr)
    if not m:
        return 0.0
    h, mn, s = int(m.group(1)), int(m.group(2)), float(m.group(3))
    return round(h * 3600 + mn * 60 + s, 3)


def load_reference_script(script_arg: str) -> str:
    if not script_arg:
        return ""
    if os.path.isfile(script_arg):
        with open(script_arg, "r", encoding="utf-8") as f:
            raw = f.read()
        if script_arg.lower().endswith(".json"):
            data = json.loads(raw)
            return data.get("script") or data.get("params", {}).get("video_script") or ""
        return raw
    return script_arg


def clean_script_tokens(script_text: str, keep_punct: bool = False):
    if keep_punct:
        # Preserve natural expressive punctuation (, ? ! ?! : ; . ...) attached to words for Word Editor & Auto-Caption
        text = (
            script_text.replace("*", "")
            .replace("…", "...")
            .replace("—", " ")
            .replace("–", " ")
        )
        text = re.sub(r'["“”‘’()\[\]]', "", text)
        raw_tokens = re.findall(r"[A-Za-z0-9À-ÿ'-]+(?:\.\.\.|[?!.,:;]+)?", text)
        cleaned = []
        for t in raw_tokens:
            m = re.match(r"^([A-Za-z0-9À-ÿ'-]+?)(\.\.\.|[?!.,:;]+)?$", t)
            if not m:
                continue
            core = m.group(1).strip("-'")
            punct = m.group(2) or ""
            if core:
                cleaned.append(core + punct)
        return cleaned

    # Strip markdown emphasis (*word*) and ellipsis punctuation artifacts while preserving clean display words
    text = script_text.replace("*", "").replace("…", " ").replace("...", " ").replace("—", " ")
    raw_tokens = re.findall(r"[A-Za-z0-9À-ÿ'-]+", text)
    # Strip standalone hyphens
    return [t.strip("-") for t in raw_tokens if t.strip("-")]


def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9]", "", w.lower())


def align_to_reference(whisper_words, ref_tokens):
    if not ref_tokens or not whisper_words:
        return whisper_words

    w_norms = [norm(w["word"]) for w in whisper_words]
    r_norms = [norm(r) for r in ref_tokens]

    sm = difflib.SequenceMatcher(None, w_norms, r_norms, autojunk=False)
    aligned = []

    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for wi, ri in zip(range(i1, i2), range(j1, j2)):
                aligned.append({
                    "word": ref_tokens[ri],
                    "start": round(whisper_words[wi]["start"], 3),
                    "end": round(whisper_words[wi]["end"], 3),
                })
        elif tag == "replace":
            # Span total time of replaced whisper tokens and distribute proportionally by char length of ref tokens
            t_start = whisper_words[i1]["start"]
            t_end = whisper_words[i2 - 1]["end"]
            seg_refs = ref_tokens[j1:j2]
            weights = [max(1, len(norm(r))) for r in seg_refs]
            total_w = sum(weights)
            cur = t_start
            for r_tok, wt in zip(seg_refs, weights):
                dur = (t_end - t_start) * (wt / total_w)
                aligned.append({
                    "word": r_tok,
                    "start": round(cur, 3),
                    "end": round(cur + dur, 3),
                })
                cur += dur
        elif tag == "insert":
            # Rare missing word in whisper: squeeze briefly after previous or before next
            prev_end = aligned[-1]["end"] if aligned else 0.0
            next_start = whisper_words[i1]["start"] if i1 < len(whisper_words) else prev_end + 0.25
            gap = max(0.12, next_start - prev_end)
            seg_refs = ref_tokens[j1:j2]
            step = gap / len(seg_refs)
            cur = prev_end
            for r_tok in seg_refs:
                aligned.append({
                    "word": r_tok,
                    "start": round(cur, 3),
                    "end": round(cur + step, 3),
                })
                cur += step
        elif tag == "delete":
            # Extra hallucinated token in whisper not present in script -> skip
            continue

    # Clean monotonic bounds (min 0.08s per word, no overlaps)
    for idx in range(len(aligned)):
        if aligned[idx]["end"] <= aligned[idx]["start"]:
            aligned[idx]["end"] = round(aligned[idx]["start"] + 0.10, 3)
        if idx > 0 and aligned[idx]["start"] < aligned[idx - 1]["end"]:
            aligned[idx]["start"] = aligned[idx - 1]["end"]
            if aligned[idx]["end"] <= aligned[idx]["start"]:
                aligned[idx]["end"] = round(aligned[idx]["start"] + 0.08, 3)

    return aligned


def main():
    parser = argparse.ArgumentParser(description="Word-level alignment for Indonesian VO using faster-whisper")
    parser.add_argument("--audio", required=True, help="Path to VO audio (.mp3/.wav)")
    parser.add_argument("--out", required=True, help="Output words.json path")
    parser.add_argument("--script", default="", help="Reference script text or path (.txt/.json)")
    parser.add_argument("--model", default=_CFG_WHISPER.get("defaultModel", "base"), help="Whisper model size (base/small/medium)")
    parser.add_argument("--lang", default=_CFG_WHISPER.get("defaultLang", "id"), help="Language code (default: id)")
    parser.add_argument("--trim-silence", action="store_true", help="Auto-trim leading & trailing silence tightly for 0.00s start & seamless loop")
    parser.add_argument("--keep-punct", action="store_true", help="Preserve natural trailing punctuation (, ? ! : . ...) on words for Word Editor & Auto-Caption")
    args = parser.parse_args()

    ext_in = os.path.splitext(args.audio)[1].lower()
    if args.trim_silence and ext_in in (".mp3", ".wav", ".m4a", ".ogg"):
        trim_edge_silence(args.audio)

    audio_dur = get_audio_duration(args.audio)
    ref_text = load_reference_script(args.script)
    ref_tokens = clean_script_tokens(ref_text, keep_punct=args.keep_punct) if ref_text else []

    # If input is a video file (.mp4/.mov/.mkv/.webm), extract clean 16kHz mono wav via FFmpeg first
    transcribe_src = args.audio
    temp_wav = ""
    ext = os.path.splitext(args.audio)[1].lower()
    if ext in (".mp4", ".mov", ".mkv", ".webm", ".m4v"):
        fd, temp_wav = tempfile.mkstemp(prefix="pro_shorts_align_", suffix=".wav")
        os.close(fd)
        print(f"[Align] Extracting audio track from video {os.path.basename(args.audio)}...", flush=True)
        ext_res = subprocess.run(
            [FFMPEG_PATH, "-y", "-i", args.audio, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", temp_wav],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="ignore",
        )
        if ext_res.returncode != 0 or not os.path.isfile(temp_wav):
            raise RuntimeError(f"Failed to extract audio from video:\n{ext_res.stderr[-800:]}")
        transcribe_src = temp_wav

    local_model_dir = os.path.join(WHISPER_MODELS_DIR, f"faster-whisper-{args.model}")
    model_ref = local_model_dir if os.path.isfile(os.path.join(local_model_dir, "model.bin")) else args.model
    device = _CFG_WHISPER.get("device", "cpu")
    compute_type = _CFG_WHISPER.get("computeType", "int8")
    print(f"[Align] Loading faster-whisper '{model_ref}' ({compute_type} {device})...", flush=True)
    model = WhisperModel(model_ref, device=device, compute_type=compute_type)

    # Avoid passing full script as initial_prompt (Whisper base can skip the first ~10-15s thinking it was already spoken).
    # Only pass short *emphasized* terms (e.g. English psychology terms) if present.
    emph_terms = re.findall(r"\*([^*]{2,40})\*", ref_text) if ref_text else []
    initial_prompt = (", ".join(emph_terms) + ".") if emph_terms else None
    print(f"[Align] Transcribing {os.path.basename(args.audio)} ({audio_dur}s)...", flush=True)
    try:
        segments, _info = model.transcribe(
            transcribe_src,
            language=args.lang,
            word_timestamps=True,
            vad_filter=False,
            condition_on_previous_text=False,
            initial_prompt=initial_prompt,
        )

        whisper_words = []
        for seg in segments:
            if not seg.words:
                continue
            for w in seg.words:
                tok = w.word.strip()
                if args.keep_punct:
                    tok = tok.replace("…", "...")
                    tok_clean = re.sub(r"^[^\wÀ-ÿ]+|[^\wÀ-ÿ.,?!:;]+$", "", tok)
                else:
                    tok_clean = re.sub(r"^[^\wÀ-ÿ]+|[^\wÀ-ÿ]+$", "", tok)
                if not tok_clean or not norm(tok_clean):
                    continue
                whisper_words.append({
                    "word": tok_clean,
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                })
    finally:
        if temp_wav and os.path.isfile(temp_wav):
            try:
                os.remove(temp_wav)
            except OSError:
                pass

    final_words = align_to_reference(whisper_words, ref_tokens) if ref_tokens else whisper_words

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    payload = {
        "audio": os.path.abspath(args.audio),
        "audio_duration": audio_dur,
        "word_count": len(final_words),
        "aligned_with_script": bool(ref_tokens),
        "words": final_words,
    }
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"[Align] Done! {len(final_words)} words saved -> {args.out}", flush=True)


if __name__ == "__main__":
    main()

