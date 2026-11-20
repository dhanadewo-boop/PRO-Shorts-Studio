import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export default function FontPicker({
  label,
  value,
  fonts,
  sampleText = 'Contoh Teks Aa 123',
  sampleClassName = 'text-white',
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const list = fonts?.length
    ? fonts
    : [{ id: 'Be Vietnam Pro Bold', label: 'Be Vietnam Pro Bold (Signature)', cssFamily: 'Be Vietnam Pro Bold' }];

  const selected = list.find((f) => f.id === value) || list[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative space-y-1">
      {label && <span className="block text-[11px] text-slate-400">{label}</span>}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 rounded-lg bg-[#0a0f1a] hover:bg-[#0f172a] border border-slate-700 px-2.5 py-1.5 text-left transition cursor-pointer"
      >
        <span
          style={{ fontFamily: `'${selected.cssFamily || selected.id}', 'Inter', sans-serif` }}
          className="text-xs text-slate-100 truncate font-bold"
        >
          {selected.id}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1 z-50 max-h-64 overflow-y-auto rounded-xl bg-[#0d1424] border border-slate-700/90 shadow-[0_18px_48px_rgba(0,0,0,0.8)] p-1 space-y-0.5">
          {list.map((f) => {
            const active = f.id === selected.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  onChange?.(f.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition cursor-pointer ${
                  active
                    ? 'bg-sky-500/20 border border-sky-400/50'
                    : 'hover:bg-slate-800/80 border border-transparent'
                }`}
              >
                <div className="min-w-0">
                  <div
                    style={{ fontFamily: `'${f.cssFamily || f.id}', 'Inter', sans-serif` }}
                    className={`text-[15px] leading-tight font-bold truncate ${sampleClassName}`}
                  >
                    {sampleText}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">{f.label}</div>
                </div>
                {active && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
