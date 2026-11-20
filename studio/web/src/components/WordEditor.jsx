import React, { useEffect, useState } from 'react';
import { Save, Trash2, AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';

export default function WordEditor({
  wordsData,
  currentTime,
  isDailyPsych,
  onSeek,
  onSaveWords,
  onAnalyzeAudio,
  isBusy,
}) {
  const [words, setWords] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setWords(wordsData?.words || []);
    setDirty(false);
    setSelectedIdx(-1);
  }, [wordsData]);

  const handleWordChange = (idx, field, val) => {
    setWords((prev) =>
      prev.map((w, i) =>
        i === idx ? { ...w, [field]: field === 'word' ? val : Number(val) } : w
      )
    );
    setDirty(true);
  };

  const handleDelete = (idx) => {
    setWords((prev) => prev.filter((_, i) => i !== idx));
    setDirty(true);
    setSelectedIdx(-1);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveWords(words);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const dur = wordsData?.audio_duration || 0;
  const overPsychLimit = isDailyPsych && dur > 35.5;

  if (!words.length) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 text-center gap-3 text-slate-400">
        <Sparkles className="w-8 h-8 text-amber-400/80" />
        <div className="text-sm font-semibold text-slate-200">Belum ada hasil alignment (words.json)</div>
        <p className="text-xs text-slate-500 max-w-sm">
          Pilih Audio VO ElevenLabs dan isi Script, lalu klik tombol Analyze Audio agar auto-caption sinkron per kata.
        </p>
        <button
          onClick={onAnalyzeAudio}
          disabled={isBusy}
          className="mt-1 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs disabled:opacity-50"
        >
          Analyze Audio Sekarang
        </button>
      </div>
    );
  }

  const selected = selectedIdx >= 0 ? words[selectedIdx] : null;

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono-num px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-semibold">
            {words.length} kata
          </span>
          <span className="font-mono-num px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-semibold">
            {dur.toFixed(2)}s
          </span>
          {overPsychLimit && (
            <span className="flex items-center gap-1 text-[11px] text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded border border-amber-500/30">
              <AlertTriangle className="w-3 h-3" /> &gt;35 dtk (target 25–35 dtk)
            </span>
          )}
        </div>

        <button
          onClick={handleSave}
          disabled={!dirty || saving}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition ${
            dirty
              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          {dirty ? <Save className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
          {saving ? 'Menyimpan...' : dirty ? 'Simpan words.json' : 'Tersimpan'}
        </button>
      </div>

      {/* Word chips grid */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-wrap content-start gap-1.5">
        {words.map((w, idx) => {
          const isCurrent = currentTime >= w.start && currentTime <= w.end + 0.08;
          const isSelected = idx === selectedIdx;
          return (
            <button
              key={`${idx}-${w.start}`}
              onClick={() => {
                setSelectedIdx(idx);
                onSeek?.(w.start);
              }}
              className={`px-2 py-1 rounded-md text-xs font-medium border transition ${
                isSelected
                  ? 'bg-sky-500/25 border-sky-400 text-white ring-1 ring-sky-400'
                  : isCurrent
                  ? 'bg-yellow-400/25 border-yellow-400/70 text-yellow-200 font-bold'
                  : 'bg-[#131a29] border-slate-800 text-slate-200 hover:border-slate-600'
              }`}
              title={`${w.start.toFixed(2)}s – ${w.end.toFixed(2)}s`}
            >
              {w.word}
            </button>
          );
        })}
      </div>

      {/* Inline quick-edit bar for selected word */}
      {selected && (
        <div className="flex items-center gap-2 px-3 py-2 border-t border-slate-800 bg-[#0d1422] shrink-0">
          <span className="text-[11px] font-mono-num text-slate-500">#{selectedIdx + 1}</span>
          <input
            type="text"
            value={selected.word}
            onChange={(e) => handleWordChange(selectedIdx, 'word', e.target.value)}
            className="flex-1 bg-[#161b22] border border-slate-700 rounded-md px-2.5 py-1 text-xs text-white focus:outline-none focus:border-sky-400"
            placeholder="Kata caption..."
          />
          <input
            type="number"
            step="0.05"
            value={selected.start}
            onChange={(e) => handleWordChange(selectedIdx, 'start', e.target.value)}
            className="w-20 font-mono-num bg-[#161b22] border border-slate-700 rounded-md px-2 py-1 text-xs text-sky-300"
            title="Start (detik)"
          />
          <span className="text-slate-600 text-xs">–</span>
          <input
            type="number"
            step="0.05"
            value={selected.end}
            onChange={(e) => handleWordChange(selectedIdx, 'end', e.target.value)}
            className="w-20 font-mono-num bg-[#161b22] border border-slate-700 rounded-md px-2 py-1 text-xs text-sky-300"
            title="End (detik)"
          />
          <button
            onClick={() => handleDelete(selectedIdx)}
            className="p-1.5 rounded-md bg-rose-500/15 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30"
            title="Hapus kata ini"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

