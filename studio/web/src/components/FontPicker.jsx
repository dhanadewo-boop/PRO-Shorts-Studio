import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check, Search } from 'lucide-react';

export default function FontPicker({
  label,
  value,
  fonts,
  sampleText = 'Contoh Teks Aa 123',
  sampleClassName = 'text-white',
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef(null);

  const list = fonts?.length
    ? fonts
    : [{ id: 'Be Vietnam Pro Bold', label: 'Be Vietnam Pro Bold', tag: 'Signature', cssFamily: 'Be Vietnam Pro Bold' }];

  const selected = list.find((f) => f.id === value) || list[0];

  const filtered = query.trim()
    ? list.filter((f) =>
        `${f.label} ${f.tag || ''}`.toLowerCase().includes(query.trim().toLowerCase())
      )
    : list;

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
        onClick={() => {
          setOpen((o) => !o);
          setQuery('');
        }}
        className="w-full flex items-center justify-between gap-2 rounded-lg bg-[#0a0f1a] hover:bg-[#0f172a] border border-slate-700 px-2.5 py-1.5 text-left transition cursor-pointer"
      >
        <span
          style={{ fontFamily: `'${selected.cssFamily || selected.id}', 'Inter', sans-serif` }}
          className="text-xs text-slate-100 truncate font-bold"
        >
          {selected.label}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 mt-1 z-50 w-[268px] rounded-xl bg-[#0d1424] border border-slate-700/90 shadow-[0_20px_54px_rgba(0,0,0,0.85)] overflow-hidden">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 border-b border-slate-800 bg-[#090e1a]">
            <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Cari ${list.length} font (mis. viral, comic)...`}
              autoFocus
              className="w-full bg-transparent text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div className="max-h-72 overflow-y-auto p-1 space-y-0.5">
            {filtered.length === 0 ? (
              <div className="py-4 text-center text-[11px] text-slate-500">Font tidak ditemukan</div>
            ) : (
              filtered.map((f) => {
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
                    <div className="min-w-0 flex-1">
                      <div
                        style={{ fontFamily: `'${f.cssFamily || f.id}', 'Inter', sans-serif` }}
                        className={`text-[16px] leading-tight font-bold truncate ${sampleClassName}`}
                      >
                        {sampleText}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] text-slate-400 truncate">{f.label}</span>
                        {f.tag && (
                          <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 shrink-0">
                            {f.tag}
                          </span>
                        )}
                      </div>
                    </div>
                    {active && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
