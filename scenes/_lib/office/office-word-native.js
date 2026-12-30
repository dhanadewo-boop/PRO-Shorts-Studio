/**
 * PRO-Shorts-Studio — Word Native v1 Component Builder (V66+)
 *
 * Renders Microsoft Word ProPlus 2024 UI at native 96-DPI pixel proportions,
 * scaled uniformly by `baseScale` (default 2x) with deterministic camera pan/zoom,
 * Fluent UI System Icons (SVG strokes, 0% emoji), native I-Beam <-> Arrow cursor,
 * dynamic Ruler & Status Bar, and separated Tutor overlay layer.
 *
 * Pure deterministic function of time `t` (no rAF, no CSS @keyframes, no Math.random).
 */
(function initOfficeWordNative(global) {
  'use strict';

  function getEngine() {
    if (!global.StudioEngine) {
      throw new Error('OfficeWordNative requires scenes/_lib/engine.js to be loaded first.');
    }
    return global.StudioEngine;
  }

  // Fluent UI style SVG line icons (0% emoji!)
  const ICONS = {
    wordLogo: `<svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="3" width="18" height="18" rx="3" fill="#185ABD"/><path d="M6.8 8L9 16.5L11.2 10L13.4 16.5L15.6 8" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    save: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="#444" stroke-width="1.4"><path d="M4 3h10l3 3v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M6 3v5h7V3"/><rect x="6" y="12" width="8" height="5"/></svg>`,
    undo: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="#9CA3AF" stroke-width="1.5" stroke-linecap="round"><path d="M7 5L3.5 8.5L7 12"/><path d="M4 8.5h8a4.5 4.5 0 1 1 0 9H9"/></svg>`,
    redo: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="#9CA3AF" stroke-width="1.5" stroke-linecap="round"><path d="M13 5l3.5 3.5L13 12"/><path d="M16 8.5H8a4.5 4.5 0 1 0 0 9h3"/></svg>`,
    print: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="#444" stroke-width="1.4"><path d="M6 7V3h8v4"/><rect x="3" y="7" width="14" height="7" rx="1.5"/><rect x="6" y="11" width="8" height="6" fill="#FFF"/></svg>`,
    search: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="#666" stroke-width="1.6"><circle cx="9" cy="9" r="5.5"/><path d="M13.5 13.5L17 17" stroke-linecap="round"/></svg>`,
    chevDown: `<svg viewBox="0 0 12 12" width="9" height="9" fill="none" stroke="#555" stroke-width="1.4" stroke-linecap="round"><path d="M3 4.5L6 7.5L9 4.5"/></svg>`,
    launcher: `<svg viewBox="0 0 14 14" width="11" height="11" fill="none" stroke="#555" stroke-width="1.3"><path d="M3 3h6v6" opacity="0.25"/><path d="M4 4l6 6M10 6v4H6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    margins: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="4" width="20" height="24" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.4"/><path d="M10 4v24M22 4v24M6 9h20M6 23h20" stroke="#185ABD" stroke-width="1.2" stroke-dasharray="2 1.5"/></svg>`,
    orientation: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="4" width="14" height="18" rx="1" fill="#FFF" stroke="#444" stroke-width="1.3"/><rect x="13" y="12" width="14" height="15" rx="1" fill="#FFF" stroke="#185ABD" stroke-width="1.4"/><path d="M16 16h8M16 19h8M16 22h5" stroke="#666" stroke-width="1.2"/></svg>`,
    size: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="8" y="6" width="16" height="20" rx="1" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M4 6v20M2 8l2-2 2 2M2 24l2 2 2-2M8 3h16M10 1L8 3l2 2M22 1l2 2-2 2" stroke="#185ABD" stroke-width="1.2" stroke-linecap="round"/></svg>`,
    columns: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="4" width="22" height="24" rx="1" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M9 9h5M9 13h5M9 17h5M9 21h5M18 9h5M18 13h5M18 17h5M18 21h5" stroke="#185ABD" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    breaks: `<svg viewBox="0 0 18 18" width="15" height="15" fill="none"><rect x="3" y="2" width="12" height="5" fill="#FFF" stroke="#444" stroke-width="1.2"/><rect x="3" y="11" width="12" height="5" fill="#FFF" stroke="#444" stroke-width="1.2"/><path d="M2 9h14" stroke="#185ABD" stroke-width="1.4" stroke-dasharray="2.2 1.5"/></svg>`,
    lineNums: `<svg viewBox="0 0 18 18" width="15" height="15" fill="none"><text x="1" y="7" font-size="6" fill="#185ABD" font-family="Segoe UI">1</text><text x="1" y="14" font-size="6" fill="#185ABD" font-family="Segoe UI">2</text><path d="M7 5h9M7 9h9M7 13h9" stroke="#555" stroke-width="1.3"/></svg>`,
    hyphen: `<svg viewBox="0 0 18 18" width="15" height="15" fill="none"><text x="1" y="9" font-size="7" fill="#185ABD" font-family="Segoe UI">a-</text><text x="1" y="16" font-size="7" fill="#444" font-family="Segoe UI">bc</text><path d="M10 7h6M10 14h6" stroke="#555" stroke-width="1.3"/></svg>`,
    indentL: `<svg viewBox="0 0 14 14" width="12" height="12" fill="none" stroke="#444" stroke-width="1.2"><path d="M2 4l3 3-3 3" stroke="#185ABD"/><path d="M7 3h5M7 7h5M7 11h5"/></svg>`,
    indentR: `<svg viewBox="0 0 14 14" width="12" height="12" fill="none" stroke="#444" stroke-width="1.2"><path d="M12 4L9 7l3 3" stroke="#185ABD"/><path d="M2 3h5M2 7h5M2 11h5"/></svg>`,
    spBefore: `<svg viewBox="0 0 14 14" width="12" height="12" fill="none" stroke="#444" stroke-width="1.2"><path d="M3 2v4M1.5 3.5L3 2l1.5 1.5" stroke="#185ABD"/><path d="M7 5h5M7 9h5M7 12h5"/></svg>`,
    spAfter: `<svg viewBox="0 0 14 14" width="12" height="12" fill="none" stroke="#444" stroke-width="1.2"><path d="M3 8v4M1.5 10.5L3 12l1.5-1.5" stroke="#185ABD"/><path d="M7 2h5M7 5h5M7 9h5"/></svg>`,
    position: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="4" width="20" height="24" fill="#FFF" stroke="#999" stroke-width="1.2"/><rect x="9" y="8" width="8" height="7" fill="#D5E4F7" stroke="#185ABD" stroke-width="1.2"/><path d="M19 9h4M19 13h4M9 18h14M9 22h14" stroke="#777" stroke-width="1.2"/></svg>`,
    wrapText: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><path d="M6 7h20M6 12h6M20 12h6M6 17h6M20 17h6M6 22h20" stroke="#444" stroke-width="1.4"/><path d="M13 18c0-3 6-3 6 0" stroke="#185ABD" stroke-width="1.5"/></svg>`,
    selPane: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="5" width="20" height="22" fill="#FFF" stroke="#444" stroke-width="1.2"/><rect x="16" y="6" width="9" height="20" fill="#FDE68A" stroke="#D97706" stroke-width="1.2"/><path d="M9 11h5M9 15h5M9 19h5" stroke="#555" stroke-width="1.3"/></svg>`,
    themes: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="4" y="4" width="24" height="24" rx="2" fill="#FFF" stroke="#185ABD" stroke-width="1.4"/><text x="16" y="21" text-anchor="middle" font-size="13" font-weight="700" fill="#185ABD" font-family="Segoe UI">Aa</text></svg>`,
    colors: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="5" width="10" height="10" fill="#2B579A"/><rect x="17" y="5" width="10" height="10" fill="#D24726"/><rect x="5" y="17" width="10" height="10" fill="#217346"/><rect x="17" y="17" width="10" height="10" fill="#F2C811"/></svg>`,
    fonts: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="4" y="4" width="24" height="24" rx="2" fill="#FFF" stroke="#555" stroke-width="1.2"/><text x="12" y="22" font-size="15" font-weight="700" fill="#1F1F1F" font-family="Georgia">A</text><text x="20" y="22" font-size="11" font-weight="600" fill="#555" font-family="Segoe UI">a</text></svg>`,
    paraSpacing: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><path d="M3 2v12M1.5 4L3 2l1.5 2M1.5 12L3 14l1.5-2" stroke="#185ABD" stroke-width="1.2" stroke-linecap="round"/><path d="M7 4h7M7 8h7M7 12h7" stroke="#555" stroke-width="1.3"/></svg>`,
    effects: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><rect x="3" y="3" width="10" height="10" rx="2" fill="#D5E4F7" stroke="#185ABD" stroke-width="1.2"/><path d="M5 11l3-6 3 6" stroke="#185ABD" stroke-width="1.2"/></svg>`,
    setDefault: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><circle cx="8" cy="8" r="6" stroke="#16A34A" stroke-width="1.3"/><path d="M5.5 8l1.8 1.8L11 6" stroke="#16A34A" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    watermark: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><path d="M7 4h12l6 6v18H7V4z" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M19 4v6h6" stroke="#444" stroke-width="1.2"/><text x="16" y="23" text-anchor="middle" font-size="14" font-weight="700" fill="#C43E1C" font-family="Segoe UI" transform="rotate(-24 16 18)">A</text></svg>`,
    pageColor: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><path d="M7 4h12l6 6v18H7V4z" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M12 18l5-5 4 4-5 5-4-4z" fill="#93C5FD" stroke="#185ABD" stroke-width="1.2"/><path d="M21 18c1.2 1.2 1.8 2.2 1.8 3a1.8 1.8 0 1 1-3.6 0c0-.8.6-1.8 1.8-3z" fill="#185ABD"/></svg>`,
    pageBorders: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="4" width="20" height="24" fill="#FFF" stroke="#D97706" stroke-width="1.8"/><path d="M10 10h12M10 15h12M10 20h8" stroke="#666" stroke-width="1.3"/></svg>`,
    wmGlobe: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="#185ABD" stroke-width="1.2"><circle cx="8" cy="8" r="6"/><path d="M2 8h12M8 2c2 2.2 2 9.8 0 12M8 2c-2 2.2-2 9.8 0 12"/></svg>`,
    wmCustom: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><rect x="2" y="2" width="10" height="12" fill="#FFF" stroke="#555" stroke-width="1.2"/><text x="7" y="10.5" text-anchor="middle" font-size="7" font-weight="700" fill="#C43E1C" font-family="Segoe UI">A</text><path d="M10 10l4 4" stroke="#D97706" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    wmRemove: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><rect x="2" y="2" width="10" height="12" fill="#FFF" stroke="#555" stroke-width="1.2"/><path d="M9.5 9.5l4 4M13.5 9.5l-4 4" stroke="#DC2626" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    wmSaveDisabled: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><rect x="2" y="2" width="10" height="12" fill="#F3F4F6" stroke="#9CA3AF" stroke-width="1.2"/><path d="M4 5h6M4 8h6M4 11h4" stroke="#9CA3AF" stroke-width="1.1"/></svg>`,
    tocIcon: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="4" width="22" height="24" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M9 9h10M9 13h14M11 17h12M9 21h14" stroke="#185ABD" stroke-width="1.5" stroke-linecap="round"/><circle cx="22" cy="9" r="1.2" fill="#444"/></svg>`,
    addText: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><rect x="2" y="2" width="12" height="12" fill="#FFF" stroke="#555" stroke-width="1.2"/><path d="M4 5h8M4 8h5M11 10v4M9 12h4" stroke="#185ABD" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    updateTable: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><rect x="2" y="3" width="10" height="10" fill="#FFF" stroke="#555" stroke-width="1.2"/><path d="M4 6h6M4 9h6" stroke="#444" stroke-width="1.1"/><path d="M13 4v5M13 11v1.5" stroke="#DC2626" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    footnote: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><text x="12" y="22" font-size="16" font-family="Georgia" fill="#1F1F1F">ab</text><text x="23" y="13" font-size="10" font-weight="700" fill="#185ABD" font-family="Segoe UI">1</text></svg>`,
    citation: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="4" width="20" height="24" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M10 10h12M10 15h12M10 20h8" stroke="#444" stroke-width="1.3"/><path d="M14 5v8l2-1.5L18 13V5" fill="#DC2626"/></svg>`,
    tilePortrait: `<svg viewBox="0 0 34 38" width="28" height="32" fill="none"><rect x="4" y="2" width="26" height="34" fill="#FFF" stroke="#555" stroke-width="1.4"/><text x="17" y="24" text-anchor="middle" font-size="14" font-weight="600" fill="#185ABD" font-family="Segoe UI">A</text></svg>`,
    tileLandscape: `<svg viewBox="0 0 38 34" width="32" height="28" fill="none"><rect x="2" y="4" width="34" height="26" fill="#FFF" stroke="#555" stroke-width="1.4"/><text x="19" y="22" text-anchor="middle" font-size="14" font-weight="600" fill="#185ABD" font-family="Segoe UI">A</text></svg>`,
    previewPortrait: `<svg viewBox="0 0 64 84" width="58" height="76" fill="none"><rect x="2" y="2" width="60" height="80" fill="#FFF" stroke="#333" stroke-width="1.5"/><path d="M10 14h44M10 20h44M10 26h44M10 32h44M10 38h44M10 44h36M10 52h44M10 58h44M10 64h28" stroke="#666" stroke-width="1.6"/></svg>`,
    previewLandscape: `<svg viewBox="0 0 84 64" width="76" height="58" fill="none"><rect x="2" y="2" width="80" height="60" fill="#FFF" stroke="#333" stroke-width="1.5"/><path d="M10 14h64M10 20h64M10 26h64M10 32h64M10 38h64M10 44h48" stroke="#666" stroke-width="1.6"/></svg>`,
    sbBook: `<svg viewBox="0 0 18 16" width="15" height="14" fill="none" stroke="#444" stroke-width="1.2"><path d="M2 3h6c.6 0 1 .4 1 1v9H2V3zM16 3h-6c-.6 0-1 .4-1 1v9h7V3z"/><path d="M11 8l1.5 1.5L15 6.5" stroke="#16A34A" stroke-width="1.4"/></svg>`,
    sbAcc: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="#444" stroke-width="1.2"><circle cx="8" cy="8" r="6"/><path d="M5.5 8l1.8 1.8L11 6" stroke="#16A34A" stroke-width="1.4"/></svg>`,
    sbPrintLayout: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="#333" stroke-width="1.2"><rect x="3" y="2" width="10" height="12"/><path d="M5 5h6M5 8h6M5 11h4"/></svg>`,
    sbReadMode: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="#555" stroke-width="1.2"><path d="M2 3h6v10H2zM8 3h6v10H8z"/></svg>`,
    sbWebLayout: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="#555" stroke-width="1.2"><rect x="2" y="3" width="12" height="10"/><circle cx="8" cy="8" r="2.8"/></svg>`,
    cursorArrow: `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2 L4 19 L8.5 15 L11.5 21 L14 19.8 L11 13.8 L17 13.8 Z" fill="#FFFFFF" stroke="#1B1A19" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    cursorIBeam: `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 4h8M12 4v16M8 20h8" stroke="#1B1A19" stroke-width="1.9" stroke-linecap="round"/><path d="M8 4h8M12 4v16M8 20h8" stroke="#FFFFFF" stroke-width="0.6" opacity="0.25"/></svg>`,
    hfHeader: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="4" width="20" height="24" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.3"/><rect x="9" y="7" width="14" height="4.5" fill="#E67E22" stroke="#C2410C" stroke-width="0.9"/><path d="M9 15h14M9 19h14M9 23h10" stroke="#9CA3AF" stroke-width="1.2"/></svg>`,
    hfFooter: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="4" width="20" height="24" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M9 9h14M9 13h14M9 17h10" stroke="#9CA3AF" stroke-width="1.2"/><rect x="9" y="20.5" width="14" height="4.5" fill="#E67E22" stroke="#C2410C" stroke-width="0.9"/></svg>`,
    hfPageNum: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="4" width="20" height="24" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.3"/><text x="16" y="19" text-anchor="middle" font-size="11" font-weight="700" fill="#185ABD" font-family="Segoe UI">#</text></svg>`,
    hfDateTime: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="4" y="6" width="18" height="18" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M4 11h18" stroke="#185ABD" stroke-width="1.4"/><circle cx="22" cy="22" r="6" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M22 19v3l2 1.2" stroke="#185ABD" stroke-width="1.3" stroke-linecap="round"/></svg>`,
    hfDocInfo: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="4" width="18" height="24" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.3"/><circle cx="21" cy="21" r="6" fill="#EFF6FF" stroke="#185ABD" stroke-width="1.4"/><path d="M21 18.5v.4M21 20.5v3.5" stroke="#185ABD" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    hfQuickParts: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="5" width="20" height="22" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.3"/><rect x="10" y="9" width="12" height="5" fill="#93C5FD" stroke="#185ABD" stroke-width="1.1"/><path d="M10 18h12M10 22h8" stroke="#666" stroke-width="1.2"/></svg>`,
    hfPictures: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="6" width="22" height="20" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.3"/><circle cx="11.5" cy="12" r="2.2" fill="#F59E0B"/><path d="M6.5 23l5.5-5.5 4 4 3.5-3.5 6 5" fill="none" stroke="#16A34A" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    hfGoHeader: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="4" width="20" height="24" rx="1.5" fill="#FFF" stroke="#666" stroke-width="1.2"/><rect x="9" y="7" width="14" height="4" fill="#E67E22"/><path d="M16 21v-7M13 17l3-3 3 3" stroke="#185ABD" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    hfGoFooter: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="4" width="20" height="24" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.2"/><rect x="9" y="21" width="14" height="4" fill="#E67E22"/><path d="M16 10v7M13 14l3 3 3-3" stroke="#185ABD" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    hfPrev: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none"><rect x="2" y="2" width="12" height="12" fill="#FFF" stroke="#555" stroke-width="1.1"/><path d="M10 8H5M7 5.5L4.5 8 7 10.5" stroke="#185ABD" stroke-width="1.3" stroke-linecap="round"/></svg>`,
    hfNext: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none"><rect x="2" y="2" width="12" height="12" fill="#FFF" stroke="#555" stroke-width="1.1"/><path d="M5 8h6M9 5.5L11.5 8 9 10.5" stroke="#185ABD" stroke-width="1.3" stroke-linecap="round"/></svg>`,
    hfLinkPrev: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none"><path d="M6 10l-1.5 1.5a2 2 0 1 1-2.8-2.8L4 6.5M10 6l1.5-1.5a2 2 0 1 1 2.8 2.8L12 9.5M6 10l4-4" stroke="#9CA3AF" stroke-width="1.3" stroke-linecap="round"/></svg>`,
    hfAlignTab: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none"><rect x="2" y="3" width="12" height="10" fill="#FFF" stroke="#555" stroke-width="1.1"/><path d="M4 8h7M9 6l2 2-2 2" stroke="#185ABD" stroke-width="1.2" stroke-linecap="round"/></svg>`,
    hfCloseX: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="6" width="20" height="20" rx="2" fill="#FFF" stroke="#C42B1C" stroke-width="1.5"/><path d="M11.5 11.5l9 9M20.5 11.5l-9 9" stroke="#C42B1C" stroke-width="1.9" stroke-linecap="round"/></svg>`,
    insCover: `<svg viewBox="0 0 18 18" width="15" height="15" fill="none"><rect x="3" y="2" width="12" height="14" rx="1" fill="#FFF" stroke="#444" stroke-width="1.2"/><rect x="5" y="4" width="8" height="4" fill="#93C5FD"/></svg>`,
    insTable: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="6" width="22" height="20" rx="1" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M5 12h22M5 18h22M12.5 6v20M19.5 6v20" stroke="#555" stroke-width="1.2"/><rect x="5" y="6" width="22" height="6" fill="#D5E4F7" opacity="0.7"/></svg>`,
    insPics: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="6" width="22" height="20" rx="1.5" fill="#FFF" stroke="#444" stroke-width="1.3"/><circle cx="11.5" cy="12" r="2.2" fill="#F59E0B"/><path d="M6.5 23l5.5-5.5 4 4 3.5-3.5 6 5" fill="none" stroke="#16A34A" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    insShapes: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><circle cx="6" cy="6" r="4" fill="#93C5FD" stroke="#185ABD" stroke-width="1.1"/><rect x="6" y="6" width="8" height="8" fill="#FFF" stroke="#444" stroke-width="1.1"/></svg>`,
    tblConvert: `<svg viewBox="0 0 18 18" width="15" height="15" fill="none"><path d="M2 4h5M2 8h5M2 12h5" stroke="#185ABD" stroke-width="1.3"/><path d="M8 9l2.5 2L8 13" stroke="#16A34A" stroke-width="1.3" stroke-linecap="round"/><rect x="11.5" y="4" width="5" height="10" fill="#FFF" stroke="#444" stroke-width="1.1"/><path d="M11.5 7.5h5M11.5 11h5M14 4v10" stroke="#555" stroke-width="0.9"/></svg>`,
    tblDraw: `<svg viewBox="0 0 18 18" width="15" height="15" fill="none"><rect x="3" y="4" width="10" height="10" fill="#FFF" stroke="#555" stroke-width="1.1"/><path d="M9 13l5-5-2-2-5 5v2h2z" fill="#FDE047" stroke="#444" stroke-width="1"/></svg>`,
    tblExcel: `<svg viewBox="0 0 18 18" width="15" height="15" fill="none"><rect x="3" y="3" width="12" height="12" rx="1" fill="#107C41"/><text x="9" y="12" text-anchor="middle" font-size="8" font-weight="700" fill="#FFF" font-family="Segoe UI">X</text></svg>`,
    tblSelect: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><path d="M9 5L9 23L13.5 18.5L16.5 24.5L19 23.2L16 17.2L22 17.2Z" fill="#FFF" stroke="#3B3A39" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
    tblViewGrid: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="6" width="22" height="20" fill="#EFF6FF" stroke="#185ABD" stroke-width="1.3"/><path d="M5 12.5h22M5 19h22M12.5 6v20M19.5 6v20" stroke="#185ABD" stroke-width="1.2" stroke-dasharray="2 1.2"/></svg>`,
    tblProps: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="4" y="6" width="20" height="18" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M4 12h20M4 18h20M10.5 6v18M17 6v18" stroke="#555" stroke-width="1.1"/><rect x="17" y="17" width="11" height="10" rx="1.5" fill="#FFF" stroke="#185ABD" stroke-width="1.3"/><path d="M19.5 20.5h6M19.5 23.5h6" stroke="#185ABD" stroke-width="1.2"/></svg>`,
    tblEraser: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><path d="M11 22l10-10 6 6-7 7H14z" fill="#FBCFE8" stroke="#444" stroke-width="1.3"/><path d="M11 22l5-5 4 4" stroke="#444" stroke-width="1.1"/></svg>`,
    tblDelete: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="6" width="18" height="18" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M5 12h18M5 18h18M11 6v18M17 6v18" stroke="#666" stroke-width="1.1"/><path d="M19 18l7 7M26 18l-7 7" stroke="#DC2626" stroke-width="2" stroke-linecap="round"/></svg>`,
    tblInsAbove: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="7" width="22" height="18" fill="#FFF" stroke="#444" stroke-width="1.3"/><rect x="5" y="7" width="22" height="6" fill="#93C5FD" stroke="#185ABD" stroke-width="1.2"/><path d="M5 19h22M12.5 7v18M19.5 7v18" stroke="#555" stroke-width="1.1"/><path d="M16 4v5M13.5 6.5L16 4l2.5 2.5" stroke="#185ABD" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    tblInsBelow: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="7" width="22" height="18" fill="#FFF" stroke="#444" stroke-width="1.3"/><rect x="5" y="19" width="22" height="6" fill="#93C5FD" stroke="#185ABD" stroke-width="1.2"/><path d="M5 13h22M12.5 7v18M19.5 7v18" stroke="#555" stroke-width="1.1"/><path d="M16 28v-5M13.5 25.5L16 28l2.5-2.5" stroke="#185ABD" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    tblInsLeft: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="7" y="6" width="19" height="20" fill="#FFF" stroke="#444" stroke-width="1.3"/><rect x="7" y="6" width="6.5" height="20" fill="#93C5FD" stroke="#185ABD" stroke-width="1.2"/><path d="M7 12.5h19M7 19.5h19M20 6v20" stroke="#555" stroke-width="1.1"/></svg>`,
    tblInsRight: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="6" width="19" height="20" fill="#FFF" stroke="#444" stroke-width="1.3"/><rect x="18.5" y="6" width="6.5" height="20" fill="#93C5FD" stroke="#185ABD" stroke-width="1.2"/><path d="M6 12.5h19M6 19.5h19M12.5 6v20" stroke="#555" stroke-width="1.1"/></svg>`,
    tblMerge: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="6" width="22" height="20" fill="#F3F4F6" stroke="#9CA3AF" stroke-width="1.2"/><path d="M5 13h22M5 20h22" stroke="#9CA3AF" stroke-width="1.1"/></svg>`,
    tblSplitCell: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="6" width="22" height="20" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M5 16h22M16 6v20" stroke="#185ABD" stroke-width="1.4"/></svg>`,
    tblSplitTbl: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="5" width="20" height="8" fill="#FFF" stroke="#444" stroke-width="1.2"/><rect x="6" y="19" width="20" height="8" fill="#FFF" stroke="#444" stroke-width="1.2"/><path d="M13 5v8M19 5v8M13 19v8M19 19v8" stroke="#666" stroke-width="1.1"/></svg>`,
    tblAutoFit: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="7" width="22" height="18" fill="#FFF" stroke="#444" stroke-width="1.3"/><path d="M5 13h22M5 19h22M12.5 7v18M19.5 7v18" stroke="#555" stroke-width="1.1"/><path d="M8 4h16M10 2l-2 2 2 2M22 2l2 2-2 2" stroke="#185ABD" stroke-width="1.3" stroke-linecap="round"/></svg>`,
    tblSort: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><text x="6" y="14" font-family="Segoe UI" font-size="11" font-weight="700" fill="#185ABD">A</text><text x="6" y="26" font-family="Segoe UI" font-size="11" font-weight="700" fill="#3B3A39">Z</text><path d="M22 7v18M18.5 21.5L22 25l3.5-3.5" stroke="#185ABD" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    tblRepeatHdr: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="6" y="6" width="20" height="20" fill="#F3F4F6" stroke="#9CA3AF" stroke-width="1.2"/><rect x="6" y="6" width="20" height="6" fill="#E5E7EB" stroke="#9CA3AF" stroke-width="1.1"/></svg>`,
    tblConvertTxt: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="4" y="6" width="12" height="14" fill="#FFF" stroke="#444" stroke-width="1.2"/><path d="M4 11h12M4 15.5h12M10 6v14" stroke="#666" stroke-width="1"/><path d="M18 14h6l-2-2M24 14l-2 2" stroke="#185ABD" stroke-width="1.5" stroke-linecap="round"/><path d="M18 20h10M18 24h8" stroke="#444" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    tblFormula: `<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><text x="6" y="22" font-family="Georgia, serif" font-style="italic" font-size="19" font-weight="700" fill="#3B3A39">f</text><text x="16" y="22" font-family="Georgia, serif" font-style="italic" font-size="15" font-weight="700" fill="#1F1F1F">x</text></svg>`,
    ctxUpdateField: `<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M3 2h7l3 3v9H3V2z" fill="#FFF" stroke="#4B5563" stroke-width="1.2"/><path d="M12.5 4.5v4.5" stroke="#DC2626" stroke-width="2" stroke-linecap="round"/><circle cx="12.5" cy="11.2" r="1.1" fill="#DC2626"/></svg>`,
    insTextBox: `<svg viewBox="0 0 32 32" width="26" height="26" fill="none"><rect x="6" y="6" width="20" height="20" fill="#FFF" stroke="#185ABD" stroke-width="1.3"/><circle cx="6" cy="6" r="1.6" fill="#FFF" stroke="#185ABD" stroke-width="1.1"/><circle cx="26" cy="6" r="1.6" fill="#FFF" stroke="#185ABD" stroke-width="1.1"/><circle cx="6" cy="26" r="1.6" fill="#FFF" stroke="#185ABD" stroke-width="1.1"/><circle cx="26" cy="26" r="1.6" fill="#FFF" stroke="#185ABD" stroke-width="1.1"/><text x="16" y="21" text-anchor="middle" font-size="13" font-weight="700" fill="#185ABD" font-family="Segoe UI">A</text></svg>`,
    insWordArt: `<svg viewBox="0 0 32 32" width="26" height="26" fill="none"><path d="M8 24L15 7h3l7 17" stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.5 18.5h11" stroke="#0284C7" stroke-width="2"/></svg>`,
    insDropCap: `<svg viewBox="0 0 32 32" width="26" height="26" fill="none"><text x="6" y="20" font-size="15" font-weight="700" fill="#64748B" font-family="Georgia">A</text><path d="M19 10h8M19 15h8M19 20h8M6 25h21" stroke="#94A3B8" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    insSigLine: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><path d="M3 2h7l3 3v9H3V2z" fill="#FFF" stroke="#4B5563" stroke-width="1.1"/><path d="M5 11.5c1-1.5 2-.5 3-1s1.5-1.5 2.5-.5" stroke="#185ABD" stroke-width="1.2" stroke-linecap="round"/><path d="M10.5 4.5l3-3 1.5 1.5-3 3z" fill="#38BDF8" stroke="#185ABD" stroke-width="0.9"/></svg>`,
    insObjBtn: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><path d="M4 2h6l3 3v9H4V2z" fill="#FFF" stroke="#4B5563" stroke-width="1.2"/><rect x="2" y="4.5" width="7.5" height="6" fill="#FFFFFF" stroke="#185ABD" stroke-width="1.1"/><rect x="2" y="4.5" width="7.5" height="2" fill="#185ABD"/></svg>`,
    insTextFromFile: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><rect x="3" y="2" width="10" height="12" fill="#FFF" stroke="#4B5563" stroke-width="1.2"/><path d="M5.5 5.5h5M5.5 8h5M5.5 10.5h4" stroke="#555" stroke-width="1.1" stroke-linecap="round"/></svg>`,
    insEquation: `<svg viewBox="0 0 32 32" width="26" height="26" fill="none"><text x="16" y="23" text-anchor="middle" font-size="20" font-family="Cambria Math, Georgia, serif" fill="#333">π</text></svg>`,
    insSymbol: `<svg viewBox="0 0 32 32" width="26" height="26" fill="none"><text x="16" y="23" text-anchor="middle" font-size="19" font-family="Segoe UI" fill="#333">Ω</text></svg>`,
  };

  function mountWordNative(stageEl, {
    filename = 'Document1 - Word',
    baseScale = 2.0,
    watermark = 'Tutor by Dhana',
    pagesHtml = '',
  } = {}) {
    const root = typeof stageEl === 'string' ? document.querySelector(stageEl) : stageEl;
    if (!root) throw new Error('mountWordNative: stage not found');

    const tabs = ['File', 'Home', 'Insert', 'Design', 'Layout', 'References', 'Mailings', 'Review', 'View', 'Developer', 'Help'];
    const tabsHtml = tabs
      .map((n) => `<div class="wn-tab${n === 'Home' ? ' active' : ''}"${n === 'Developer' ? ' id="wn-tab-dev" style="display:none;"' : ''} data-tab="${n}">${n}</div>`)
      .join('');

    const rulerNums = [];
    for (let i = 1; i <= 24; i++) {
      rulerNums.push(`<span class="wn-rnum" data-cm="${i}" style="display:${i <= 15 ? 'inline' : 'none'}">${i}</span>`);
    }

    root.innerHTML = `
      <div id="wn-camera">
        <div class="wn-app" id="wn-app" data-qa-ignore="1">
          <!-- 1. Title Bar (48px native) -->
          <div class="wn-titlebar">
            <div class="wn-tb-left">
              <span class="wn-word-app-ico">${ICONS.wordLogo}</span>
              <span class="wn-autosave">AutoSave <span class="wn-toggle-pill"><span class="wn-toggle-knob"></span>Off</span></span>
              <span class="wn-qat">${ICONS.save}${ICONS.undo}${ICONS.redo}${ICONS.print}</span>
              <span class="wn-doc-title">${filename}</span>
            </div>
            <div class="wn-tb-search">${ICONS.search}<span>Search</span></div>
            <div class="wn-tb-right">
              <span class="wn-signin-pill">Sign in</span>
            </div>
          </div>

          <!-- 2. Ribbon Tabs (30px native) -->
          <div class="wn-ribbon-tabs" id="wn-ribbon-tabs">${tabsHtml}<div class="wn-tab contextual" id="wn-tab-hf" data-tab="Header & Footer" style="display:none;">Header &amp; Footer</div><div class="wn-tab contextual" id="wn-tab-table-design" data-tab="Table Design" style="display:none;">Table Design</div><div class="wn-tab contextual" id="wn-tab-table-layout" data-tab="Table Layout" style="display:none;">Table Layout</div></div>

          <!-- 3. Ribbon Toolbar Card (100px native) -->
          <div class="wn-ribbon-wrap">
            <!-- Home Ribbon -->
            <div class="wn-ribbon-card" id="wn-rib-home">
              <div class="wn-rib-group" style="width:92px;">
                <div class="wn-rib-controls">
                  <div class="wn-btn-big">${ICONS.orientation}<span>Paste</span></div>
                </div>
                <div class="wn-rib-foot">Clipboard</div>
              </div>
              <div class="wn-rib-group" id="wn-grp-font" style="width:218px;">
                <div class="wn-rib-controls" style="flex-direction:column; gap:5px; padding-top:4px; align-items:flex-start;">
                  <!-- Row 1: Font | Size | Increase | Decrease | Change Case | Clear Formatting -->
                  <div class="wn-font-row">
                    <span class="wn-dlg-combo" style="width:76px; height:21px; font-size:10.5px;"><span>Calibri</span>${ICONS.chevDown}</span>
                    <span class="wn-dlg-combo" style="width:34px; height:21px; font-size:10.5px;"><span>11</span>${ICONS.chevDown}</span>
                    <span class="wn-ico-btn" title="Increase Font Size" style="width:17px;height:20px;font-size:10.5px;font-weight:600;">A<sup style="font-size:7px;color:#185ABD;">▴</sup></span>
                    <span class="wn-ico-btn" title="Decrease Font Size" style="width:17px;height:20px;font-size:9.5px;font-weight:600;">A<sup style="font-size:7px;color:#185ABD;">▾</sup></span>
                    <span class="wn-cc-btn" id="wn-btn-changecase" title="Change Case">
                      <span class="wn-cc-lbl">Aa</span>${ICONS.chevDown}
                    </span>
                    <span class="wn-ico-btn" title="Clear All Formatting" style="width:18px;height:20px;">
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><text x="1.5" y="11" font-family="Segoe UI" font-size="10" font-weight="600" fill="#3B3A39">A</text><path d="M8.5 11.5l3.5-4 2.3 2.2-3.5 4H8.5v-2.2z" fill="#E879F9" stroke="#7E22CE" stroke-width="0.9"/></svg>
                    </span>
                  </div>
                  <!-- Row 2: B | I | U | abc | x2 | x^2 | Text Effects | Highlight | Font Color -->
                  <div class="wn-font-row">
                    <span class="wn-ico-btn" title="Bold" style="width:18px;height:20px;font-size:11px;font-weight:800;">B</span>
                    <span class="wn-ico-btn" title="Italic" style="width:17px;height:20px;font-size:11px;font-style:italic;font-family:Georgia,serif;">I</span>
                    <span class="wn-split-btn" title="Underline"><span class="wn-split-ico" style="font-size:11px;text-decoration:underline;width:14px;">U</span><span class="wn-split-arr">${ICONS.chevDown}</span></span>
                    <span class="wn-ico-btn" title="Strikethrough" style="width:19px;height:20px;font-size:10px;text-decoration:line-through;">ab</span>
                    <span class="wn-ico-btn" title="Subscript" style="width:17px;height:20px;font-size:10px;">x<sub style="font-size:7px;color:#185ABD;">2</sub></span>
                    <span class="wn-ico-btn" title="Superscript" style="width:17px;height:20px;font-size:10px;">x<sup style="font-size:7px;color:#185ABD;">2</sup></span>
                    <span class="wn-ico-btn" title="Text Effects" style="width:18px;height:20px;">
                      <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><text x="3" y="12.5" font-family="Segoe UI" font-size="12" font-weight="700" fill="#EFF6FF" stroke="#185ABD" stroke-width="0.9">A</text></svg>
                    </span>
                    <span class="wn-split-btn" title="Text Highlight Color"><span class="wn-split-ico" style="width:16px;"><svg width="13" height="13" viewBox="0 0 16 16" fill="none"><text x="3" y="10" font-size="8" font-weight="700" fill="#3B3A39">ab</text><rect x="2" y="11.5" width="11" height="2.4" fill="#FACC15"/></svg></span><span class="wn-split-arr">${ICONS.chevDown}</span></span>
                    <span class="wn-split-btn" title="Font Color"><span class="wn-split-ico" style="width:15px;"><svg width="13" height="13" viewBox="0 0 16 16" fill="none"><text x="4" y="10.2" font-size="9.5" font-weight="700" fill="#1F1F1F">A</text><rect x="2.5" y="11.5" width="10" height="2.4" fill="#DC2626"/></svg></span><span class="wn-split-arr">${ICONS.chevDown}</span></span>
                  </div>
                </div>
                <div class="wn-rib-foot">Font<span class="wn-launcher">${ICONS.launcher}</span></div>
              </div>
              <div class="wn-rib-group" id="wn-grp-paragraph" style="width:206px;">
                <div class="wn-rib-controls" style="flex-direction:column; gap:5px; padding-top:4px; align-items:flex-start;">
                  <!-- Row 1: Bullets | Numbering | Multilevel | Indent | Sort | Show/Hide -->
                  <div class="wn-para-row">
                    <span class="wn-split-btn" id="wn-btn-bullets" title="Bullets">
                      <span class="wn-split-ico">
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><circle cx="2.5" cy="4" r="1.2" fill="#3B3A39"/><line x1="5.5" y1="4" x2="14" y2="4" stroke="#3B3A39" stroke-width="1.3"/><circle cx="2.5" cy="8" r="1.2" fill="#3B3A39"/><line x1="5.5" y1="8" x2="14" y2="8" stroke="#3B3A39" stroke-width="1.3"/><circle cx="2.5" cy="12" r="1.2" fill="#3B3A39"/><line x1="5.5" y1="12" x2="14" y2="12" stroke="#3B3A39" stroke-width="1.3"/></svg>
                      </span>
                      <span class="wn-split-arr">${ICONS.chevDown}</span>
                    </span>
                    <span class="wn-split-btn" id="wn-btn-numbering" title="Numbering">
                      <span class="wn-split-ico" id="wn-btn-num-face">
                        <svg width="15" height="14" viewBox="0 0 16 16" fill="none"><text x="1" y="5.3" font-family="Segoe UI" font-size="4.8" font-weight="700" fill="#185ABD">1</text><line x1="5.8" y1="3.8" x2="14.5" y2="3.8" stroke="#3B3A39" stroke-width="1.25"/><text x="1" y="9.8" font-family="Segoe UI" font-size="4.8" font-weight="700" fill="#185ABD">2</text><line x1="5.8" y1="8.2" x2="14.5" y2="8.2" stroke="#3B3A39" stroke-width="1.25"/><text x="1" y="14.2" font-family="Segoe UI" font-size="4.8" font-weight="700" fill="#185ABD">3</text><line x1="5.8" y1="12.6" x2="14.5" y2="12.6" stroke="#3B3A39" stroke-width="1.25"/></svg>
                      </span>
                      <span class="wn-split-arr" id="wn-btn-num-arrow">${ICONS.chevDown}</span>
                    </span>
                    <span class="wn-split-btn" id="wn-btn-multilevel" title="Multilevel List">
                      <span class="wn-split-ico">
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><text x="1" y="5" font-family="Segoe UI" font-size="4.5" font-weight="700" fill="#185ABD">1</text><line x1="5" y1="3.8" x2="13.5" y2="3.8" stroke="#3B3A39" stroke-width="1.2"/><text x="3.2" y="9.5" font-family="Segoe UI" font-size="4.5" font-weight="700" fill="#4B5563">a</text><line x1="7.2" y1="8.2" x2="14.5" y2="8.2" stroke="#3B3A39" stroke-width="1.2"/><text x="5.2" y="14" font-family="Segoe UI" font-size="4.5" font-weight="700" fill="#4B5563">i</text><line x1="8.5" y1="12.6" x2="14.5" y2="12.6" stroke="#3B3A39" stroke-width="1.2"/></svg>
                      </span>
                      <span class="wn-split-arr">${ICONS.chevDown}</span>
                    </span>
                    <span class="wn-para-sep"></span>
                    <span class="wn-ico-btn" title="Decrease Indent">
                      <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><line x1="2" y1="3" x2="14" y2="3" stroke="#3B3A39" stroke-width="1.2"/><line x1="6" y1="6.5" x2="14" y2="6.5" stroke="#3B3A39" stroke-width="1.2"/><line x1="6" y1="10" x2="14" y2="10" stroke="#3B3A39" stroke-width="1.2"/><line x1="2" y1="13.5" x2="14" y2="13.5" stroke="#3B3A39" stroke-width="1.2"/><path d="M4 6.2 L1.5 8.2 L4 10.2" stroke="#185ABD" stroke-width="1.3" fill="none"/></svg>
                    </span>
                    <span class="wn-ico-btn" title="Increase Indent">
                      <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><line x1="2" y1="3" x2="14" y2="3" stroke="#3B3A39" stroke-width="1.2"/><line x1="6" y1="6.5" x2="14" y2="6.5" stroke="#3B3A39" stroke-width="1.2"/><line x1="6" y1="10" x2="14" y2="10" stroke="#3B3A39" stroke-width="1.2"/><line x1="2" y1="13.5" x2="14" y2="13.5" stroke="#3B3A39" stroke-width="1.2"/><path d="M1.5 6.2 L4 8.2 L1.5 10.2" stroke="#185ABD" stroke-width="1.3" fill="none"/></svg>
                    </span>
                    <span class="wn-ico-btn" title="Sort" style="font-size:9px;font-weight:700;color:#185ABD;">AZ↓</span>
                    <span class="wn-para-sep"></span>
                    <span class="wn-ico-btn" title="Show/Hide" style="font-size:11.5px;color:#3B3A39;">¶</span>
                  </div>
                  <!-- Row 2: Alignments | Spacing | Shading | Borders -->
                  <div class="wn-para-row">
                    <span class="wn-ico-btn active" title="Align Left">
                      <svg width="13" height="12" viewBox="0 0 16 14" fill="none"><line x1="2" y1="2" x2="14" y2="2" stroke="#3B3A39" stroke-width="1.3"/><line x1="2" y1="5.3" x2="10" y2="5.3" stroke="#3B3A39" stroke-width="1.3"/><line x1="2" y1="8.6" x2="14" y2="8.6" stroke="#3B3A39" stroke-width="1.3"/><line x1="2" y1="12" x2="9" y2="12" stroke="#3B3A39" stroke-width="1.3"/></svg>
                    </span>
                    <span class="wn-ico-btn" title="Center">
                      <svg width="13" height="12" viewBox="0 0 16 14" fill="none"><line x1="2" y1="2" x2="14" y2="2" stroke="#3B3A39" stroke-width="1.3"/><line x1="4" y1="5.3" x2="12" y2="5.3" stroke="#3B3A39" stroke-width="1.3"/><line x1="2" y1="8.6" x2="14" y2="8.6" stroke="#3B3A39" stroke-width="1.3"/><line x1="4.5" y1="12" x2="11.5" y2="12" stroke="#3B3A39" stroke-width="1.3"/></svg>
                    </span>
                    <span class="wn-ico-btn" title="Align Right">
                      <svg width="13" height="12" viewBox="0 0 16 14" fill="none"><line x1="2" y1="2" x2="14" y2="2" stroke="#3B3A39" stroke-width="1.3"/><line x1="6" y1="5.3" x2="14" y2="5.3" stroke="#3B3A39" stroke-width="1.3"/><line x1="2" y1="8.6" x2="14" y2="8.6" stroke="#3B3A39" stroke-width="1.3"/><line x1="7" y1="12" x2="14" y2="12" stroke="#3B3A39" stroke-width="1.3"/></svg>
                    </span>
                    <span class="wn-ico-btn" title="Justify">
                      <svg width="13" height="12" viewBox="0 0 16 14" fill="none"><line x1="2" y1="2" x2="14" y2="2" stroke="#3B3A39" stroke-width="1.3"/><line x1="2" y1="5.3" x2="14" y2="5.3" stroke="#3B3A39" stroke-width="1.3"/><line x1="2" y1="8.6" x2="14" y2="8.6" stroke="#3B3A39" stroke-width="1.3"/><line x1="2" y1="12" x2="14" y2="12" stroke="#3B3A39" stroke-width="1.3"/></svg>
                    </span>
                    <span class="wn-para-sep"></span>
                    <span class="wn-split-btn" title="Line and Paragraph Spacing">
                      <span class="wn-split-ico"><svg width="13" height="12" viewBox="0 0 16 14" fill="none"><path d="M3.5 2 V12 M2 3.5 L3.5 2 L5 3.5 M2 10.5 L3.5 12 L5 10.5" stroke="#185ABD" stroke-width="1.15"/><line x1="7.5" y1="3" x2="14" y2="3" stroke="#3B3A39" stroke-width="1.2"/><line x1="7.5" y1="7" x2="14" y2="7" stroke="#3B3A39" stroke-width="1.2"/><line x1="7.5" y1="11" x2="14" y2="11" stroke="#3B3A39" stroke-width="1.2"/></svg></span>
                      <span class="wn-split-arr">${ICONS.chevDown}</span>
                    </span>
                    <span class="wn-split-btn" title="Shading">
                      <span class="wn-split-ico"><svg width="13" height="12" viewBox="0 0 16 14" fill="none"><path d="M4 7 L8 3 L12 7 L8 11 Z" fill="#CBD5E1" stroke="#3B3A39" stroke-width="1"/><rect x="2" y="11.5" width="12" height="2" fill="#FACC15"/></svg></span>
                      <span class="wn-split-arr">${ICONS.chevDown}</span>
                    </span>
                    <span class="wn-split-btn" title="Borders">
                      <span class="wn-split-ico"><svg width="13" height="12" viewBox="0 0 16 14" fill="none"><rect x="2.5" y="1.5" width="11" height="11" stroke="#9CA3AF" stroke-width="1" stroke-dasharray="1.5 1.2"/><line x1="2.5" y1="12.5" x2="13.5" y2="12.5" stroke="#1F1F1F" stroke-width="1.5"/><line x1="8" y1="1.5" x2="8" y2="12.5" stroke="#9CA3AF" stroke-width="0.9" stroke-dasharray="1.5 1.2"/><line x1="2.5" y1="7" x2="13.5" y2="7" stroke="#9CA3AF" stroke-width="0.9" stroke-dasharray="1.5 1.2"/></svg></span>
                      <span class="wn-split-arr">${ICONS.chevDown}</span>
                    </span>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Paragraph</span><span class="wn-launcher" id="wn-para-launcher">${ICONS.launcher}</span></div>
              </div>
              <!-- Styles Group (Matches j_tab_home_styles.png) -->
              <div class="wn-rib-group" style="width:366px;">
                <div class="wn-rib-controls" style="align-items:center;">
                  <div class="wn-styles-gallery">
                    <div class="wn-style-box active" id="wn-sty-normal">
                      <span class="wn-sty-sample" style="font-size:11px;color:#1F1F1F;">AaBbCcDd</span>
                      <span class="wn-sty-name">¶ Normal</span>
                    </div>
                    <div class="wn-style-box" id="wn-sty-nosp">
                      <span class="wn-sty-sample" style="font-size:11px;color:#1F1F1F;">AaBbCcDd</span>
                      <span class="wn-sty-name">¶ No Spacing</span>
                    </div>
                    <div class="wn-style-box" id="wn-sty-h1">
                      <span class="wn-sty-sample" style="font-size:13px;font-weight:700;color:#185ABD;">AaBbCc</span>
                      <span class="wn-sty-name" style="color:#185ABD;font-weight:700;">Heading 1</span>
                    </div>
                    <div class="wn-style-box" id="wn-sty-h2">
                      <span class="wn-sty-sample" style="font-size:11.5px;font-weight:600;color:#2F5496;">AaBbCc</span>
                      <span class="wn-sty-name" style="color:#2F5496;">Heading 2</span>
                    </div>
                    <div class="wn-style-more">${ICONS.chevDown}</div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Styles</span><span class="wn-launcher">${ICONS.launcher}</span></div>
              </div>
            </div>

            <!-- Insert Ribbon (Matches q0_tab_insert.png 1:1) -->
            <div class="wn-ribbon-card" id="wn-rib-insert" style="display:none;">
              <div class="wn-rib-group" style="width:108px;">
                <div class="wn-rib-controls" style="flex-direction:column; gap:3px; padding-top:2px; align-items:flex-start;">
                  <div class="wn-btn-sm">${ICONS.insCover}<span>Cover Page</span>${ICONS.chevDown}</div>
                  <div class="wn-btn-sm">${ICONS.insCover}<span>Blank Page</span></div>
                  <div class="wn-btn-sm">${ICONS.breaks}<span>Page Break</span></div>
                </div>
                <div class="wn-rib-foot"><span>Pages</span></div>
              </div>
              <div class="wn-rib-group" style="width:74px;">
                <div class="wn-rib-controls" style="justify-content:center;">
                  <div class="wn-btn-big" id="wn-btn-table" style="min-width:56px;">${ICONS.insTable}<span>Table<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                </div>
                <div class="wn-rib-foot"><span>Tables</span></div>
              </div>
              <div class="wn-rib-group" style="width:270px;">
                <div class="wn-rib-controls" style="gap:4px;">
                  <div class="wn-btn-big" style="min-width:52px;">${ICONS.insPics}<span>Pictures<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-stack" style="padding-top:2px;">
                    <div class="wn-btn-sm">${ICONS.insShapes}<span>Shapes</span>${ICONS.chevDown}</div>
                    <div class="wn-btn-sm">${ICONS.hfPictures}<span>Icons</span></div>
                    <div class="wn-btn-sm">${ICONS.themes}<span>3D Models</span>${ICONS.chevDown}</div>
                  </div>
                  <div class="wn-btn-stack" style="padding-top:2px;">
                    <div class="wn-btn-sm">${ICONS.hfQuickParts}<span>SmartArt</span></div>
                    <div class="wn-btn-sm">${ICONS.columns}<span>Chart</span></div>
                    <div class="wn-btn-sm">${ICONS.selPane}<span>Screenshot</span>${ICONS.chevDown}</div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Illustrations</span></div>
              </div>
              <div class="wn-rib-group" style="width:136px;">
                <div class="wn-rib-controls" style="gap:4px;">
                  <div class="wn-btn-stack" style="padding-top:2px;">
                    <div class="wn-btn-sm">${ICONS.wmGlobe}<span>Link</span>${ICONS.chevDown}</div>
                    <div class="wn-btn-sm">${ICONS.citation}<span>Bookmark</span></div>
                    <div class="wn-btn-sm">${ICONS.addText}<span>Cross-reference</span></div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Links</span></div>
              </div>
              <div class="wn-rib-group" style="width:66px;">
                <div class="wn-rib-controls" style="justify-content:center;">
                  <div class="wn-btn-big" style="min-width:52px;"><svg viewBox="0 0 32 32" width="26" height="26" fill="none"><path d="M6 7h20v14H13l-5 4v-4H6V7z" fill="#FFF" stroke="#4B5563" stroke-width="1.3"/><path d="M16 10.5v7M12.5 14h7" stroke="#16A34A" stroke-width="1.6" stroke-linecap="round"/></svg><span>Comment</span></div>
                </div>
                <div class="wn-rib-foot"><span>Comments</span></div>
              </div>
              <div class="wn-rib-group" style="width:128px;">
                <div class="wn-rib-controls" style="flex-direction:column; gap:2px; padding-top:2px; align-items:flex-start;">
                  <div class="wn-btn-sm">${ICONS.hfHeader}<span>Header</span>${ICONS.chevDown}</div>
                  <div class="wn-btn-sm">${ICONS.hfFooter}<span>Footer</span>${ICONS.chevDown}</div>
                  <div class="wn-btn-sm">${ICONS.hfPageNum}<span>Page Number</span>${ICONS.chevDown}</div>
                </div>
                <div class="wn-rib-foot"><span>Header &amp; Footer</span></div>
              </div>
              <div class="wn-rib-group" style="width:284px;">
                <div class="wn-rib-controls" style="gap:3px; align-items:flex-start;">
                  <div class="wn-btn-big" style="min-width:42px;">${ICONS.insTextBox}<span>Text<br>Box<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" style="min-width:38px;">${ICONS.hfQuickParts}<span>Quick<br>Parts<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" style="min-width:40px;">${ICONS.insWordArt}<span>WordArt<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" style="min-width:38px;">${ICONS.insDropCap}<span>Drop<br>Cap<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-stack" style="padding-top:2px; gap:2px;">
                    <div class="wn-split-wrap" style="white-space:nowrap;">
                      <div class="wn-split-btn" style="padding:0 4px; white-space:nowrap;">${ICONS.insSigLine}<span>Signature Line</span></div>
                      <div class="wn-split-arr">${ICONS.chevDown}</div>
                    </div>
                    <div class="wn-btn-sm" style="white-space:nowrap;">${ICONS.hfDateTime}<span>Date &amp; Time</span></div>
                    <div class="wn-split-wrap" id="wn-btn-object-wrap" style="white-space:nowrap;">
                      <div class="wn-split-btn" id="wn-btn-object-main" style="padding:0 4px; white-space:nowrap;">${ICONS.insObjBtn}<span>Object</span></div>
                      <div class="wn-split-arr" id="wn-btn-object-arrow">${ICONS.chevDown}</div>
                    </div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Text</span></div>
              </div>
              <div class="wn-rib-group" style="width:102px;">
                <div class="wn-rib-controls" style="gap:4px;">
                  <div class="wn-btn-big" style="min-width:44px;">${ICONS.insEquation}<span>Equation<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" style="min-width:42px;">${ICONS.insSymbol}<span>Symbol<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                </div>
                <div class="wn-rib-foot"><span>Symbols</span></div>
              </div>
            </div>

            <!-- Developer Ribbon (Matches y_tab_developer_controls.png & uia-developer-controls.json 1:1, 0% Emoji Fluent SVGs) -->
            <div class="wn-ribbon-card" id="wn-rib-developer" style="display:none;">
              <div class="wn-rib-group" style="width:136px;">
                <div class="wn-rib-controls" style="gap:3px;">
                  <div class="wn-btn-big" style="min-width:34px;font-size:10px;"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="2" y="3" width="14" height="11" rx="1.5" stroke="#4B5563" stroke-width="1.2"/><path d="M5 7h8M5 10h5" stroke="#185ABD" stroke-width="1.2"/></svg><span>Visual<br>Basic</span></div>
                  <div class="wn-btn-big" style="min-width:34px;font-size:10px;"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="3" y="3" width="12" height="11" rx="1.2" stroke="#4B5563" stroke-width="1.2"/><rect x="5" y="5" width="8" height="3" fill="#CBD5E1"/></svg><span>Macros</span></div>
                  <div class="wn-btn-stack" style="font-size:9.5px;">
                    <div class="wn-btn-sm"><span>Record Macro</span></div>
                    <div class="wn-btn-sm disabled"><span>Pause</span></div>
                    <div class="wn-btn-sm"><span>Security</span></div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Code</span></div>
              </div>
              <div class="wn-rib-group" id="wn-grp-controls" style="width:214px;">
                <div class="wn-rib-controls" style="gap:6px; align-items:center;">
                  <div class="wn-dev-cc-grid">
                    <span class="wn-cc-ico" title="Rich Text Content Control"><span style="font-weight:700;font-size:9.5px;color:#1F1F1F;">Aa</span></span>
                    <span class="wn-cc-ico" title="Plain Text Content Control"><span style="font-size:9.5px;color:#4B5563;">Aa</span></span>
                    <span class="wn-cc-ico" title="Picture Content Control"><svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="12" height="10" stroke="#4B5563" stroke-width="1.1"/><path d="M4 11l3-3 2 2 2-1.5 2 2.5" stroke="#185ABD" stroke-width="1.2"/></svg></span>
                    <span class="wn-cc-ico" title="Building Block Gallery"><svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="5" height="5" fill="#93C5FD" stroke="#185ABD" stroke-width="1"/><rect x="8" y="3" width="6" height="10" stroke="#4B5563" stroke-width="1"/></svg></span>

                    <span class="wn-cc-ico" id="wn-btn-cc-checkbox" title="Check Box Content Control"><svg width="13" height="13" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="12" height="12" rx="1.5" fill="#FFFFFF" stroke="#16A34A" stroke-width="1.4"/><path d="M4.5 8.2L7 10.7L11.5 5.4" stroke="#16A34A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
                    <span class="wn-cc-ico" title="Combo Box Content Control"><svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="12" height="4" stroke="#4B5563" stroke-width="1"/><rect x="2" y="8" width="12" height="5" stroke="#9CA3AF" stroke-width="1"/></svg></span>
                    <span class="wn-cc-ico" title="Drop-Down List Content Control"><svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="12" height="10" stroke="#4B5563" stroke-width="1"/><line x1="4" y1="6" x2="12" y2="6" stroke="#185ABD" stroke-width="1.1"/><line x1="4" y1="9" x2="10" y2="9" stroke="#6B7280" stroke-width="1.1"/></svg></span>
                    <span class="wn-cc-ico" title="Date Picker Content Control"><svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="12" height="10" stroke="#4B5563" stroke-width="1"/><line x1="2" y1="6" x2="14" y2="6" stroke="#185ABD" stroke-width="1.2"/></svg></span>

                    <span class="wn-cc-ico" title="Repeating Section Content Control"><svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="9" height="8" stroke="#4B5563" stroke-width="1"/><rect x="5" y="5" width="9" height="8" stroke="#9CA3AF" stroke-width="1"/></svg></span>
                    <span class="wn-cc-ico wide" id="wn-btn-legacy-tools" title="Legacy Tools"><svg width="13" height="12" viewBox="0 0 16 16" fill="none"><rect x="2" y="4" width="11" height="8" rx="1" fill="#DBEAFE" stroke="#185ABD" stroke-width="1.1"/><line x1="5" y1="4" x2="10" y2="4" stroke="#4B5563" stroke-width="1.5"/></svg>${ICONS.chevDown}</span>
                  </div>
                  <div class="wn-btn-stack" style="gap:2px;">
                    <div class="wn-btn-sm" id="wn-btn-design-mode"><svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M2 13L13 2V13H2Z" stroke="#185ABD" stroke-width="1.2"/></svg><span>Design Mode</span></div>
                    <div class="wn-btn-sm" id="wn-btn-cc-props"><svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="2.5" y="2.5" width="11" height="11" stroke="#4B5563" stroke-width="1.1"/><line x1="5" y1="6" x2="11" y2="6" stroke="#185ABD" stroke-width="1.2"/><line x1="5" y1="9.5" x2="11" y2="9.5" stroke="#4B5563" stroke-width="1.1"/></svg><span>Properties</span></div>
                    <div class="wn-btn-sm disabled"><svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="5" height="5" stroke="#9CA3AF" stroke-width="1"/><rect x="8" y="8" width="5" height="5" stroke="#9CA3AF" stroke-width="1"/></svg><span>Group</span>${ICONS.chevDown}</div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Controls</span></div>
              </div>
              <div class="wn-rib-group" style="width:162px;">
                <div class="wn-rib-controls" style="gap:4px;">
                  <div class="wn-btn-big" style="min-width:56px;font-size:10px;"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="4" y="3" width="10" height="12" stroke="#4B5563" stroke-width="1.2"/><rect x="6" y="6" width="6" height="3" fill="#93C5FD"/></svg><span>XML<br>Pane</span></div>
                  <div class="wn-btn-big" style="min-width:56px;font-size:10px;"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="4" y="8" width="10" height="7" rx="1" stroke="#D97706" stroke-width="1.3"/><path d="M6.5 8V6a2.5 2.5 0 0 1 5 0v2" stroke="#4B5563" stroke-width="1.3"/></svg><span>Restrict<br>Editing</span></div>
                </div>
                <div class="wn-rib-foot"><span>Mapping &amp; Protect</span></div>
              </div>
            </div>

            <!-- References Ribbon (Matches k_tab_references.png 1:1) -->
            <div class="wn-ribbon-card" id="wn-rib-references" style="display:none;">
              <div class="wn-rib-group" style="width:186px;">
                <div class="wn-rib-controls" style="gap:4px;">
                  <div class="wn-btn-big" id="wn-btn-toc" style="min-width:66px;">${ICONS.tocIcon}<span>Table of<br>Contents${ICONS.chevDown}</span></div>
                  <div class="wn-btn-stack" style="padding-top:4px; gap:4px;">
                    <div class="wn-btn-sm">${ICONS.addText}<span>Add Text</span>${ICONS.chevDown}</div>
                    <div class="wn-btn-sm" id="wn-btn-update-toc">${ICONS.updateTable}<span>Update Table</span></div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Table of Contents</span></div>
              </div>
              <div class="wn-rib-group" style="width:196px;">
                <div class="wn-rib-controls" style="gap:4px;">
                  <div class="wn-btn-big" style="min-width:54px;">${ICONS.footnote}<span>Insert<br>Footnote</span></div>
                  <div class="wn-btn-stack" style="padding-top:2px;">
                    <div class="wn-btn-sm">Insert Endnote</div>
                    <div class="wn-btn-sm">Next Footnote ${ICONS.chevDown}</div>
                    <div class="wn-btn-sm disabled">Show Notes</div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Footnotes</span><span class="wn-launcher">${ICONS.launcher}</span></div>
              </div>
              <div class="wn-rib-group" style="width:220px;">
                <div class="wn-rib-controls" style="gap:4px;">
                  <div class="wn-btn-big" style="min-width:54px;">${ICONS.citation}<span>Insert<br>Citation${ICONS.chevDown}</span></div>
                  <div class="wn-btn-stack" style="padding-top:2px;">
                    <div class="wn-btn-sm">Manage Sources</div>
                    <div class="wn-btn-sm">Style: APA ${ICONS.chevDown}</div>
                    <div class="wn-btn-sm">Bibliography ${ICONS.chevDown}</div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Citations &amp; Bibliography</span></div>
              </div>
            </div>

            <!-- Design Ribbon (Matches g_tab_design.png 1:1) -->
            <div class="wn-ribbon-card" id="wn-rib-design" style="display:none;">
              <!-- Document Formatting Group -->
              <div class="wn-rib-group" style="width:454px;">
                <div class="wn-rib-controls" style="gap:4px;">
                  <div class="wn-btn-big" style="min-width:46px;">${ICONS.themes}<span>Themes<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-style-strip">
                    <div class="wn-style-card active"><span class="wn-sc-t">Title</span><span class="wn-sc-h">Heading 1</span><span class="wn-sc-p">AaBbCc</span></div>
                    <div class="wn-style-card"><span class="wn-sc-t" style="font-weight:400;">TITLE</span><span class="wn-sc-h">Heading 1</span><span class="wn-sc-p">AaBbCc</span></div>
                    <div class="wn-style-card"><span class="wn-sc-t">Title</span><span class="wn-sc-h" style="color:#D97706;">Heading 1</span><span class="wn-sc-p">AaBbCc</span></div>
                    <div class="wn-style-more">${ICONS.chevDown}</div>
                  </div>
                  <div class="wn-btn-big" style="min-width:42px;">${ICONS.colors}<span>Colors<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" style="min-width:40px;">${ICONS.fonts}<span>Fonts<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-stack">
                    <div class="wn-btn-sm">${ICONS.paraSpacing}<span>Paragraph Spacing</span>${ICONS.chevDown}</div>
                    <div class="wn-btn-sm">${ICONS.effects}<span>Effects</span>${ICONS.chevDown}</div>
                    <div class="wn-btn-sm">${ICONS.setDefault}<span>Set as Default</span></div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Document Formatting</span></div>
              </div>

              <!-- Page Background Group (170px matching UIA) -->
              <div class="wn-rib-group" style="width:170px;">
                <div class="wn-rib-controls" style="gap:2px;">
                  <div class="wn-btn-big" id="wn-btn-watermark" style="min-width:60px;">${ICONS.watermark}<span>Watermark<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" style="min-width:44px;">${ICONS.pageColor}<span>Page<br>Color${ICONS.chevDown}</span></div>
                  <div class="wn-btn-big" style="min-width:44px;">${ICONS.pageBorders}<span>Page<br>Borders</span></div>
                </div>
                <div class="wn-rib-foot"><span>Page Background</span></div>
              </div>
            </div>

            <!-- Header & Footer Contextual Ribbon (Matches m_tab_header_footer.png & uia-header-footer.json 1:1) -->
            <div class="wn-ribbon-card" id="wn-rib-hf" style="display:none;">
              <div class="wn-rib-group" style="width:163px;">
                <div class="wn-rib-controls" style="gap:2px;">
                  <div class="wn-btn-big" style="min-width:42px;">${ICONS.hfHeader}<span>Header<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" style="min-width:42px;">${ICONS.hfFooter}<span>Footer<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" style="min-width:56px;">${ICONS.hfPageNum}<span>Page<br>Number${ICONS.chevDown}</span></div>
                </div>
                <div class="wn-rib-foot"><span>Header &amp; Footer</span></div>
              </div>
              <div class="wn-rib-group" style="width:248px;">
                <div class="wn-rib-controls" style="gap:2px;">
                  <div class="wn-btn-big" style="min-width:42px;">${ICONS.hfDateTime}<span>Date &amp;<br>Time</span></div>
                  <div class="wn-btn-big" style="min-width:56px;">${ICONS.hfDocInfo}<span>Document<br>Info${ICONS.chevDown}</span></div>
                  <div class="wn-btn-big" style="min-width:42px;">${ICONS.hfQuickParts}<span>Quick<br>Parts${ICONS.chevDown}</span></div>
                  <div class="wn-btn-big" style="min-width:44px;">${ICONS.hfPictures}<span>Pictures</span></div>
                  <div class="wn-btn-big" style="min-width:44px;">${ICONS.hfPictures}<span>Online<br>Pictures</span></div>
                </div>
                <div class="wn-rib-foot"><span>Insert</span></div>
              </div>
              <div class="wn-rib-group" style="width:210px;">
                <div class="wn-rib-controls" style="gap:3px;">
                  <div class="wn-btn-big disabled" style="min-width:42px;">${ICONS.hfGoHeader}<span>Go to<br>Header</span></div>
                  <div class="wn-btn-big" style="min-width:42px;">${ICONS.hfGoFooter}<span>Go to<br>Footer</span></div>
                  <div class="wn-btn-stack" style="padding-top:2px;">
                    <div class="wn-btn-sm">${ICONS.hfPrev}<span>Previous</span></div>
                    <div class="wn-btn-sm">${ICONS.hfNext}<span>Next</span></div>
                    <div class="wn-btn-sm disabled">${ICONS.hfLinkPrev}<span>Link to Previous</span></div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Navigation</span></div>
              </div>
              <div class="wn-rib-group" style="width:186px;">
                <div class="wn-rib-controls" style="flex-direction:column; gap:3px; padding-top:2px; align-items:flex-start;">
                  <div class="wn-hf-chk-row" id="wn-hf-diff-first"><span class="wn-chk" id="wn-hf-diff-chk"></span><span>Different First Page</span></div>
                  <div class="wn-hf-chk-row"><span class="wn-chk"></span><span>Different Odd &amp; Even Pages</span></div>
                  <div class="wn-hf-chk-row"><span class="wn-chk checked">✓</span><span>Show Document Text</span></div>
                </div>
                <div class="wn-rib-foot"><span>Options</span></div>
              </div>
              <div class="wn-rib-group" style="width:222px;">
                <div class="wn-rib-controls" style="flex-direction:column; gap:3px; padding-top:2px; align-items:flex-start;">
                  <div class="wn-spin-row"><span style="width:102px;font-size:11px;white-space:nowrap;">Header from Top:</span><span class="wn-spin-box" style="width:58px;white-space:nowrap;">1 cm<span class="wn-spin-arrows">▴▾</span></span></div>
                  <div class="wn-spin-row"><span style="width:102px;font-size:11px;white-space:nowrap;">Footer from Bottom:</span><span class="wn-spin-box" style="width:58px;white-space:nowrap;">1,27 cm<span class="wn-spin-arrows">▴▾</span></span></div>
                  <div class="wn-btn-sm">${ICONS.hfAlignTab}<span>Insert Alignment Tab</span></div>
                </div>
                <div class="wn-rib-foot"><span>Position</span></div>
              </div>
              <div class="wn-rib-group" style="width:92px;">
                <div class="wn-rib-controls" style="justify-content:center;">
                  <div class="wn-btn-big" id="wn-hf-close" style="min-width:74px;">${ICONS.hfCloseX}<span>Close Header<br>and Footer</span></div>
                </div>
                <div class="wn-rib-foot"><span>Close</span></div>
              </div>
            </div>

            <!-- Layout Ribbon (Matches a_tab_layout.png 1:1) -->
            <div class="wn-ribbon-card" id="wn-rib-layout" style="display:none;">
              <!-- Page Setup Group (346px) -->
              <div class="wn-rib-group" style="width:346px;">
                <div class="wn-rib-controls">
                  <div class="wn-btn-big" id="wn-btn-margins">${ICONS.margins}<span>Margins<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" id="wn-btn-orient">${ICONS.orientation}<span>Orientation<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" id="wn-btn-size">${ICONS.size}<span>Size<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" id="wn-btn-cols">${ICONS.columns}<span>Columns<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-stack">
                    <div class="wn-btn-sm">${ICONS.breaks}<span>Breaks</span>${ICONS.chevDown}</div>
                    <div class="wn-btn-sm">${ICONS.lineNums}<span>Line Numbers</span>${ICONS.chevDown}</div>
                    <div class="wn-btn-sm">${ICONS.hyphen}<span>Hyphenation</span>${ICONS.chevDown}</div>
                  </div>
                </div>
                <div class="wn-rib-foot">
                  <span>Page Setup</span>
                  <span class="wn-launcher" id="wn-btn-ps-launcher" title="Page Setup">${ICONS.launcher}</span>
                </div>
              </div>

              <!-- Paragraph Group (276px) -->
              <div class="wn-rib-group" style="width:276px;">
                <div class="wn-rib-controls">
                  <div class="wn-para-cols">
                    <div class="wn-para-col">
                      <div class="wn-para-title">Indent</div>
                      <div class="wn-spin-row"><span class="wn-spin-lbl">${ICONS.indentL}Left:</span><span class="wn-spin-box">0 cm<span class="wn-spin-arrows">▴▾</span></span></div>
                      <div class="wn-spin-row"><span class="wn-spin-lbl">${ICONS.indentR}Right:</span><span class="wn-spin-box">0 cm<span class="wn-spin-arrows">▴▾</span></span></div>
                    </div>
                    <div class="wn-para-col">
                      <div class="wn-para-title">Spacing</div>
                      <div class="wn-spin-row"><span class="wn-spin-lbl">${ICONS.spBefore}Before:</span><span class="wn-spin-box">0 pt<span class="wn-spin-arrows">▴▾</span></span></div>
                      <div class="wn-spin-row"><span class="wn-spin-lbl">${ICONS.spAfter}After:</span><span class="wn-spin-box">8 pt<span class="wn-spin-arrows">▴▾</span></span></div>
                    </div>
                  </div>
                </div>
                <div class="wn-rib-foot">
                  <span>Paragraph</span>
                  <span class="wn-launcher">${ICONS.launcher}</span>
                </div>
              </div>

              <!-- Arrange Group (naturally extends right past 540px at 2x) -->
              <div class="wn-rib-group" style="width:360px;">
                <div class="wn-rib-controls">
                  <div class="wn-btn-big disabled">${ICONS.position}<span>Position</span></div>
                  <div class="wn-btn-big disabled">${ICONS.wrapText}<span>Wrap<br>Text</span></div>
                  <div class="wn-btn-big">${ICONS.selPane}<span>Selection<br>Pane</span></div>
                  <div class="wn-btn-stack">
                    <div class="wn-btn-sm">Align ${ICONS.chevDown}</div>
                    <div class="wn-btn-sm disabled">Group ${ICONS.chevDown}</div>
                    <div class="wn-btn-sm disabled">Rotate ${ICONS.chevDown}</div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Arrange</span></div>
              </div>
            </div>

            <!-- Table Layout Contextual Ribbon (Matches z5_tab_table_layout_formula.png 1:1) -->
            <div class="wn-ribbon-card" id="wn-rib-table-layout" style="display:none;">
              <div class="wn-rib-group" style="width:142px;">
                <div class="wn-rib-controls">
                  <div class="wn-btn-big" style="min-width:40px;">${ICONS.tblSelect}<span>Select<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big active" style="min-width:46px;">${ICONS.tblViewGrid}<span>View<br>Gridlines</span></div>
                  <div class="wn-btn-big" style="min-width:42px;">${ICONS.tblProps}<span>Properties</span></div>
                </div>
                <div class="wn-rib-foot"><span>Table</span></div>
              </div>
              <div class="wn-rib-group" style="width:88px;">
                <div class="wn-rib-controls">
                  <div class="wn-btn-big" style="min-width:38px;">${ICONS.insTable}<span>Draw<br>Table</span></div>
                  <div class="wn-btn-big" style="min-width:36px;">${ICONS.tblEraser}<span>Eraser</span></div>
                </div>
                <div class="wn-rib-foot"><span>Draw</span></div>
              </div>
              <div class="wn-rib-group" style="width:206px;">
                <div class="wn-rib-controls">
                  <div class="wn-btn-big" style="min-width:36px;">${ICONS.tblDelete}<span>Delete<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-big" style="min-width:38px;">${ICONS.tblInsAbove}<span>Insert<br>Above</span></div>
                  <div class="wn-btn-big" style="min-width:38px;">${ICONS.tblInsBelow}<span>Insert<br>Below</span></div>
                  <div class="wn-btn-big" style="min-width:38px;">${ICONS.tblInsLeft}<span>Insert<br>Left</span></div>
                  <div class="wn-btn-big" style="min-width:38px;">${ICONS.tblInsRight}<span>Insert<br>Right</span></div>
                </div>
                <div class="wn-rib-foot"><span>Rows &amp; Columns</span><span class="wn-launcher">${ICONS.launcher}</span></div>
              </div>
              <div class="wn-rib-group" style="width:124px;">
                <div class="wn-rib-controls">
                  <div class="wn-btn-big disabled" style="min-width:36px;">${ICONS.tblMerge}<span>Merge<br>Cells</span></div>
                  <div class="wn-btn-big" style="min-width:36px;">${ICONS.tblSplitCell}<span>Split<br>Cells</span></div>
                  <div class="wn-btn-big" style="min-width:36px;">${ICONS.tblSplitTbl}<span>Split<br>Table</span></div>
                </div>
                <div class="wn-rib-foot"><span>Merge</span></div>
              </div>
              <div class="wn-rib-group" style="width:118px;">
                <div class="wn-rib-controls">
                  <div class="wn-btn-big" style="min-width:42px;">${ICONS.tblAutoFit}<span>AutoFit<span class="wn-chev-down">${ICONS.chevDown}</span></span></div>
                  <div class="wn-btn-stack" style="gap:4px;padding-top:4px;">
                    <div class="wn-spin-row"><span style="font-size:10px;width:30px;">Height:</span><span class="wn-spin-box" style="width:42px;font-size:9.5px;">0,32<span class="wn-spin-arrows">▴▾</span></span></div>
                    <div class="wn-spin-row"><span style="font-size:10px;width:30px;">Width:</span><span class="wn-spin-box" style="width:42px;font-size:9.5px;">4,4<span class="wn-spin-arrows">▴▾</span></span></div>
                  </div>
                </div>
                <div class="wn-rib-foot"><span>Cell Size</span><span class="wn-launcher">${ICONS.launcher}</span></div>
              </div>
              <div class="wn-rib-group" style="width:176px;">
                <div class="wn-rib-controls">
                  <div class="wn-btn-big" style="min-width:38px;">${ICONS.tblSort}<span>Sort</span></div>
                  <div class="wn-btn-big disabled" style="min-width:42px;">${ICONS.tblRepeatHdr}<span>Repeat<br>Header</span></div>
                  <div class="wn-btn-big" style="min-width:42px;">${ICONS.tblConvertTxt}<span>Convert<br>to Text</span></div>
                  <div class="wn-btn-big" id="wn-btn-formula" style="min-width:44px;">${ICONS.tblFormula}<span>Formula</span></div>
                </div>
                <div class="wn-rib-foot"><span>Data</span></div>
              </div>
            </div>
          </div>

          <!-- 4. Horizontal Ruler (24px native) -->
          <div class="wn-ruler-row">
            <div class="wn-ruler-tab-btn"><span style="width:6px;height:6px;border-left:1.5px solid #222;border-bottom:1.5px solid #222;"></span></div>
            <div class="wn-ruler-strip" id="wn-ruler-strip" style="width:420px;">
              <div class="wn-ruler-margin-l"></div>
              <div class="wn-ruler-margin-r"></div>
              <div class="wn-indent-top"></div>
              <div class="wn-indent-bot"></div>
              <div class="wn-ruler-ticks" id="wn-ruler-ticks">${rulerNums.join('')}</div>
            </div>
          </div>

          <!-- 5. Workspace & Pure A4 Pages -->
          <div class="wn-workspace" id="wn-workspace">
            <div class="wn-scrollbar-v"><div class="wn-scrollbar-thumb"></div></div>
            <div class="wn-pages-track" id="wn-pages-track">${pagesHtml}</div>
          </div>

          <!-- 6. Status Bar (32px native) -->
          <div class="wn-statusbar">
            <div class="wn-sb-left">
              <span class="wn-sb-item" id="wn-sb-page">Page 2 of 3</span>
              <span class="wn-sb-item" id="wn-sb-words">161 words</span>
              <span class="wn-sb-item">${ICONS.sbBook}</span>
              <span class="wn-sb-item">English (Indonesia)</span>
              <span class="wn-sb-item">${ICONS.sbAcc}<span>Accessibility: Good to go</span></span>
            </div>
            <div class="wn-sb-right">
              <span class="wn-sb-view">${ICONS.sbReadMode}</span>
              <span class="wn-sb-view active">${ICONS.sbPrintLayout}</span>
              <span class="wn-sb-view">${ICONS.sbWebLayout}</span>
              <span class="wn-zoom-bar">
                <span>−</span>
                <span class="wn-zoom-track"><span class="wn-zoom-thumb" id="wn-zoom-thumb" style="left:36px;"></span></span>
                <span>+</span>
                <span id="wn-sb-zoom">95%</span>
              </span>
            </div>
          </div>

          <!-- Change Case Dropdown (Matches z3_menu_changecase.png 1:1) -->
          <div class="wn-dropdown-changecase" id="wn-dd-changecase">
            <div class="wn-cc-opt" id="wn-cc-opt-sentence"><u>S</u>entence case.</div>
            <div class="wn-cc-opt" id="wn-cc-opt-lower"><u>l</u>owercase</div>
            <div class="wn-cc-opt" id="wn-cc-opt-upper"><u>U</u>PPERCASE</div>
            <div class="wn-cc-opt" id="wn-cc-opt-cap"><u>C</u>apitalize Each Word</div>
            <div class="wn-cc-opt" id="wn-cc-opt-toggle"><u>t</u>OGGLE cASE</div>
          </div>

          <!-- Numbering Library Dropdown (Matches t_menu_numbering.png 1:1) -->
          <div class="wn-dropdown-numbering" id="wn-dd-numbering">
            <div class="wn-wm-sec-hdr">Numbering Library</div>
            <div class="wn-num-grid">
              <div class="wn-num-card selected" id="wn-num-opt-none"><span class="wn-num-none">None</span></div>
              <div class="wn-num-card" id="wn-num-opt-123">
                <div class="wn-num-row"><span class="wn-num-lbl">1.</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">2.</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">3.</span><span class="wn-num-bar"></span></div>
              </div>
              <div class="wn-num-card" id="wn-num-opt-paren">
                <div class="wn-num-row"><span class="wn-num-lbl">1)</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">2)</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">3)</span><span class="wn-num-bar"></span></div>
              </div>
              <div class="wn-num-card">
                <div class="wn-num-row"><span class="wn-num-lbl">I.</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">II.</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">III.</span><span class="wn-num-bar"></span></div>
              </div>
              <div class="wn-num-card">
                <div class="wn-num-row"><span class="wn-num-lbl">A.</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">B.</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">C.</span><span class="wn-num-bar"></span></div>
              </div>
              <div class="wn-num-card">
                <div class="wn-num-row"><span class="wn-num-lbl">a)</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">b)</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">c)</span><span class="wn-num-bar"></span></div>
              </div>
              <div class="wn-num-card">
                <div class="wn-num-row"><span class="wn-num-lbl">a.</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">b.</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">c.</span><span class="wn-num-bar"></span></div>
              </div>
              <div class="wn-num-card">
                <div class="wn-num-row"><span class="wn-num-lbl">i.</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">ii.</span><span class="wn-num-bar"></span></div>
                <div class="wn-num-row"><span class="wn-num-lbl">iii.</span><span class="wn-num-bar"></span></div>
              </div>
              <div class="wn-num-card empty"></div>
            </div>
            <div class="wn-wm-menu-sep"></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"></span><span>Change List Level</span><span class="wn-wm-arr">›</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"></span><span>Define New Number Format...</span></div>
            <div class="wn-wm-menu-item disabled"><span class="wn-ctx-ico"></span><span>Set Numbering Value...</span></div>
          </div>

          <!-- Table Cell Context Menu (Matches u_context_table_delete.png 1:1, 0% Emoji Fluent SVGs) -->
          <div class="wn-ctx-table" id="wn-ctx-table">
            <div class="wn-wm-menu-item disabled"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><circle cx="4.5" cy="11.5" r="2.2" stroke="#9CA3AF" stroke-width="1.2"/><circle cx="11.5" cy="11.5" r="2.2" stroke="#9CA3AF" stroke-width="1.2"/><path d="M6 10 L11.5 2.5 M10 10 L4.5 2.5" stroke="#9CA3AF" stroke-width="1.2"/></svg></span><span>Cut</span></div>
            <div class="wn-wm-menu-item disabled"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><rect x="5" y="2" width="8" height="10" rx="1" stroke="#9CA3AF" stroke-width="1.2"/><path d="M3 5 V13 H10" stroke="#9CA3AF" stroke-width="1.2"/></svg></span><span>Copy</span></div>
            <div class="wn-wm-menu-item disabled"><span class="wn-ctx-ico"></span><span>Copy as Markdown</span></div>
            <div class="wn-ctx-paste-row"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><rect x="3" y="3" width="10" height="11" rx="1" stroke="#4B5563" stroke-width="1.2"/><rect x="5.5" y="1.5" width="5" height="2.5" rx="0.5" fill="#D1D5DB" stroke="#4B5563" stroke-width="1"/></svg></span><span>Paste Options:</span><span class="wn-ctx-pbtn"><svg width="10" height="10" viewBox="0 0 16 16" fill="none"><rect x="3" y="3" width="9" height="11" stroke="#3B3A39" stroke-width="1.2"/><line x1="5" y1="7" x2="10" y2="7" stroke="#185ABD" stroke-width="1.2"/></svg></span><span class="wn-ctx-pbtn"><svg width="10" height="10" viewBox="0 0 16 16" fill="none"><rect x="3" y="3" width="9" height="11" stroke="#3B3A39" stroke-width="1.2"/><path d="M5 10 L8 6 L11 10" stroke="#185ABD" stroke-width="1.2"/></svg></span><span class="wn-ctx-pbtn" style="font-weight:700;font-size:8.5px;color:#1F1F1F;">A</span></div>
            <div class="wn-wm-menu-sep"></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M6.5 9.5 L9.5 6.5 M4.5 11.5 L3.2 12.8 A2.2 2.2 0 0 1 6.3 9.7 M11.5 4.5 L12.8 3.2 A2.2 2.2 0 0 1 9.7 6.3" stroke="#185ABD" stroke-width="1.25"/></svg></span><span>Copy Link to Location...</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"></span><span>Synonyms</span><span class="wn-wm-arr">›</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"></span><span>Read Aloud</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"></span><span>Translate</span></div>
            <div class="wn-wm-menu-sep"></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="11" height="9" stroke="#4B5563" stroke-width="1.1"/><line x1="2" y1="7.5" x2="13" y2="7.5" stroke="#4B5563" stroke-width="1"/><line x1="7.5" y1="3" x2="7.5" y2="12" stroke="#4B5563" stroke-width="1"/><circle cx="12.5" cy="12" r="3" fill="#16A34A"/></svg></span><span>Insert</span><span class="wn-wm-arr">›</span></div>
            <div class="wn-wm-menu-item" id="wn-ctx-delete-cells"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="11" height="9" stroke="#4B5563" stroke-width="1.1"/><line x1="2" y1="7.5" x2="13" y2="7.5" stroke="#4B5563" stroke-width="1"/><path d="M9.5 9.5 L14 14 M14 9.5 L9.5 14" stroke="#DC2626" stroke-width="1.6"/></svg></span><span>Delete Cells...</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="12" height="10" stroke="#4B5563" stroke-width="1.1"/><line x1="8" y1="3" x2="8" y2="13" stroke="#185ABD" stroke-width="1.2" stroke-dasharray="2 1"/></svg></span><span>Split Cells...</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"></span><span>Border Styles</span><span class="wn-wm-arr">›</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"></span><span>Text Direction...</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="11" height="9" stroke="#4B5563" stroke-width="1.1"/><circle cx="11.5" cy="11.5" r="2.6" fill="#FFFFFF" stroke="#185ABD" stroke-width="1.2"/></svg></span><span>Table Properties...</span></div>
            <div class="wn-wm-menu-sep"></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M6.5 9.5 L9.5 6.5" stroke="#185ABD" stroke-width="1.3"/><circle cx="5" cy="11" r="2" stroke="#185ABD" stroke-width="1.1"/><circle cx="11" cy="5" r="2" stroke="#185ABD" stroke-width="1.1"/></svg></span><span>Link</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M2.5 3.5 H13.5 V10.5 H7 L4 13 V10.5 H2.5 Z" stroke="#4B5563" stroke-width="1.1"/></svg></span><span>New Comment</span></div>
          </div>

          <!-- Delete Cells Dialog (187 x 160 native px matching v_dialog_delete_cells.png) -->
          <div class="wn-dlg-delete-cells" id="wn-dlg-delete-cells">
            <div class="wn-dlg-titlebar">
              <span>Delete Cells</span>
              <span class="wn-dlg-winbtns"><span>?</span><span>✕</span></span>
            </div>
            <div class="wn-dlg-dc-body">
              <div class="wn-wm-radio-row" id="wn-dc-opt-left"><span class="wn-radio selected" id="wn-dc-r-left"></span><span>Shift cells left</span></div>
              <div class="wn-wm-radio-row" id="wn-dc-opt-up"><span class="wn-radio" id="wn-dc-r-up"></span><span>Shift cells up</span></div>
              <div class="wn-wm-radio-row" id="wn-dc-opt-row"><span class="wn-radio" id="wn-dc-r-row"></span><span>Delete entire row</span></div>
              <div class="wn-wm-radio-row" id="wn-dc-opt-col"><span class="wn-radio" id="wn-dc-r-col"></span><span>Delete entire column</span></div>
              <div class="wn-dlg-footer" style="justify-content:flex-end; gap:6px; margin-top:10px;">
                <div class="wn-dlg-btn primary" id="wn-dc-ok">OK</div>
                <div class="wn-dlg-btn">Cancel</div>
              </div>
            </div>
          </div>

          <!-- Table Dropdown (Matches q1_menu_table.png 1:1) -->
          <div class="wn-dropdown-table" id="wn-dd-table">
            <div class="wn-wm-sec-hdr">Insert Table</div>
            <div class="wn-tbl-grid">${'<span class="wn-tbl-cell"></span>'.repeat(80)}</div>
            <div class="wn-wm-menu-sep"></div>
            <div class="wn-wm-menu-item">${ICONS.insTable}<span>Insert Table...</span></div>
            <div class="wn-wm-menu-item">${ICONS.tblDraw}<span>Draw Table</span></div>
            <div class="wn-wm-menu-item" id="wn-tbl-convert">${ICONS.tblConvert}<span>Convert Text to Table...</span></div>
            <div class="wn-wm-menu-item">${ICONS.tblExcel}<span>Excel Spreadsheet</span></div>
            <div class="wn-wm-menu-item">${ICONS.insCover}<span>Quick Tables</span><span class="wn-wm-arr">›</span></div>
          </div>

          <!-- Object Split-Button Dropdown (Matches z8_menu_insert_object.png 1:1) -->
          <div class="wn-dropdown-object" id="wn-dd-object">
            <div class="wn-wm-menu-item" id="wn-obj-opt-object">${ICONS.insObjBtn}<span>Object...</span></div>
            <div class="wn-wm-menu-item" id="wn-obj-opt-text">${ICONS.insTextFromFile}<span>Text from File...</span></div>
          </div>

          <!-- Insert File Dialog (Matches z9_dialog_insert_file.png & uia-insert-object.json) -->
          <div class="wn-dlg-insert-file" id="wn-dlg-insert-file">
            <div class="wn-dlg-titlebar">
              <span style="display:inline-flex;align-items:center;gap:6px;">${ICONS.wordLogo}<span>Insert File</span></span>
              <span class="wn-dlg-winbtns"><span>✕</span></span>
            </div>
            <div class="wn-if-addrbar">
              <span class="wn-if-nav">← → ▾ ↑</span>
              <div class="wn-if-crumb">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M1.5 3.5h5l1.5 1.5h6.5v7.5h-13V3.5z" fill="#FACC15" stroke="#CA8A04" stroke-width="1"/></svg>
                <span>« video-76_Bonus... &gt; <b>01_Bahan_Gabung</b></span>
              </div>
              <div class="wn-if-search">Search 01_Bahan...</div>
            </div>
            <div class="wn-if-toolbar">
              <span>Organize ▾</span>
              <span>New folder</span>
            </div>
            <div class="wn-if-main">
              <div class="wn-if-tree">
                <div class="wn-if-tree-item"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" style="vertical-align:-1.5px;margin-right:4px;"><path d="M1.5 3.5h5l1.5 1.5h6.5v7.5h-13V3.5z" fill="#FACC15" stroke="#CA8A04" stroke-width="1"/></svg>daily-psychology</div>
                <div class="wn-if-tree-item"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" style="vertical-align:-1.5px;margin-right:4px;"><path d="M1.5 3.5h5l1.5 1.5h6.5v7.5h-13V3.5z" fill="#FACC15" stroke="#CA8A04" stroke-width="1"/></svg>solo-builder</div>
                <div class="wn-if-tree-item active"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" style="vertical-align:-1.5px;margin-right:4px;"><path d="M1.5 3.5h5l1.5 1.5h6.5v7.5h-13V3.5z" fill="#FACC15" stroke="#CA8A04" stroke-width="1"/></svg>01_Bahan_Gabung</div>
                <div class="wn-if-tree-item" style="margin-top:4px;"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" style="vertical-align:-1.5px;margin-right:4px;"><rect x="2" y="3" width="12" height="8" rx="1" fill="#DBEAFE" stroke="#1D4ED8" stroke-width="1"/><path d="M6 13h4" stroke="#475569" stroke-width="1.2"/></svg>This PC</div>
                <div class="wn-if-tree-item"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" style="vertical-align:-1.5px;margin-right:4px;"><rect x="2" y="5" width="12" height="6" rx="1" fill="#E2E8F0" stroke="#475569" stroke-width="1"/><circle cx="11.5" cy="8" r="1" fill="#16A34A"/></svg>Local Disk (D:)</div>
              </div>
              <div class="wn-if-list">
                <div class="wn-if-cols">
                  <div class="wn-if-col name" id="wn-if-col-name"><span>Name</span><span class="wn-if-sort-arr" id="wn-if-sort-arr">^</span></div>
                  <div class="wn-if-col date">Date modified</div>
                  <div class="wn-if-col type">Type</div>
                </div>
                <div class="wn-if-rows">
                  <div class="wn-if-row" id="wn-if-row-1">
                    <span class="wn-if-fn">${ICONS.wordLogo}<span>01_Pendahuluan.docx</span></span>
                    <span class="wn-if-dt">30/12/26 11.42</span>
                    <span class="wn-if-tp">Word Doc</span>
                  </div>
                  <div class="wn-if-row" id="wn-if-row-2">
                    <span class="wn-if-fn">${ICONS.wordLogo}<span>02_Isi.docx</span></span>
                    <span class="wn-if-dt">30/12/26 11.42</span>
                    <span class="wn-if-tp">Word Doc</span>
                  </div>
                  <div class="wn-if-row" id="wn-if-row-3">
                    <span class="wn-if-fn">${ICONS.wordLogo}<span>03_Penutup.docx</span></span>
                    <span class="wn-if-dt">30/12/26 11.42</span>
                    <span class="wn-if-tp">Word Doc</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="wn-if-footer">
              <div class="wn-if-f-row">
                <span class="wn-if-lbl">File <u>n</u>ame:</span>
                <div class="wn-if-fname-box" id="wn-if-fname-val"></div>
                <div class="wn-if-type-box">All Word Documents (*.docx) ▾</div>
              </div>
              <div class="wn-if-btn-row">
                <span class="wn-if-tools">Tools ▾</span>
                <div class="wn-if-ins-btn" id="wn-if-btn-insert"><span><u>I</u>nsert</span><span class="wn-if-ins-arr">▾</span></div>
                <div class="wn-dlg-btn" style="height:22px;min-width:64px;font-size:11px;">Cancel</div>
              </div>
            </div>
          </div>

          <!-- Convert Text to Table Dialog (263 x 316 native px matching r_dialog_convert_text_to_table.png) -->
          <div class="wn-dlg-ctt" id="wn-dlg-ctt">
            <div class="wn-dlg-titlebar">
              <span>Convert Text to Table</span>
              <span class="wn-dlg-winbtns"><span>?</span><span>✕</span></span>
            </div>
            <div class="wn-dlg-ctt-body">
              <div class="wn-opt-sec" style="margin-top:0;">Table size</div>
              <div class="wn-ctt-row"><span>Number of columns:</span><span class="wn-spin-box" id="wn-ctt-cols" style="width:62px;">5<span class="wn-spin-arrows">▴▾</span></span></div>
              <div class="wn-ctt-row disabled"><span>Number of rows:</span><span class="wn-spin-box disabled" style="width:62px;">5<span class="wn-spin-arrows">▴▾</span></span></div>

              <div class="wn-opt-sec" style="margin-top:8px;">AutoFit behavior</div>
              <div class="wn-ctt-row"><span class="wn-wm-radio-inline"><span class="wn-radio selected"></span><span>Fixed column width:</span></span><span class="wn-spin-box" style="width:62px;">Auto<span class="wn-spin-arrows">▴▾</span></span></div>
              <div class="wn-ctt-row"><span class="wn-wm-radio-inline"><span class="wn-radio"></span><span>AutoFit to contents</span></span></div>
              <div class="wn-ctt-row"><span class="wn-wm-radio-inline"><span class="wn-radio"></span><span>AutoFit to window</span></span></div>

              <div class="wn-opt-sec" style="margin-top:8px;">Separate text at</div>
              <div class="wn-ctt-sep-grid">
                <span class="wn-wm-radio-inline" id="wn-ctt-r-para"><span class="wn-radio" id="wn-ctt-dot-para"></span><span>Paragraphs</span></span>
                <span class="wn-wm-radio-inline" id="wn-ctt-r-semi"><span class="wn-radio" id="wn-ctt-dot-semi"></span><span>Semicolons</span></span>
                <span class="wn-wm-radio-inline" id="wn-ctt-r-tabs"><span class="wn-radio" id="wn-ctt-dot-tabs"></span><span>Tabs</span></span>
                <span class="wn-wm-radio-inline" id="wn-ctt-r-other">
                  <span class="wn-radio" id="wn-ctt-dot-other"></span>
                  <span>Other:</span>
                  <span class="wn-ctt-other-box" id="wn-ctt-other-val"></span>
                </span>
              </div>

              <div class="wn-dlg-footer" style="justify-content:flex-end; gap:8px; margin-top:12px;">
                <div class="wn-dlg-btn primary" id="wn-ctt-ok">OK</div>
                <div class="wn-dlg-btn">Cancel</div>
              </div>
            </div>
          </div>

          <!-- Table of Contents Gallery Dropdown (Matches l_menu_toc_dropdown.png) -->
          <div class="wn-dropdown-toc" id="wn-dd-toc">
            <div class="wn-wm-sec-hdr">Built-In</div>
            <div class="wn-toc-item" id="wn-toc-auto1">
              <div class="wn-toc-item-title">Automatic Table 1</div>
              <div class="wn-toc-card">
                <div class="wn-toc-card-h">Contents</div>
                <div class="wn-toc-card-r"><span>Heading 1</span><span class="wn-toc-dots"></span><span>1</span></div>
                <div class="wn-toc-card-r" style="padding-left:8px;"><span>Heading 2</span><span class="wn-toc-dots"></span><span>1</span></div>
                <div class="wn-toc-card-r" style="padding-left:16px;"><span>Heading 3</span><span class="wn-toc-dots"></span><span>1</span></div>
              </div>
            </div>
            <div class="wn-toc-item" id="wn-toc-auto2">
              <div class="wn-toc-item-title">Automatic Table 2</div>
              <div class="wn-toc-card">
                <div class="wn-toc-card-h">Table of Contents</div>
                <div class="wn-toc-card-r"><span>Heading 1</span><span class="wn-toc-dots"></span><span>1</span></div>
                <div class="wn-toc-card-r" style="padding-left:8px;"><span>Heading 2</span><span class="wn-toc-dots"></span><span>1</span></div>
              </div>
            </div>
            <div class="wn-toc-item">
              <div class="wn-toc-item-title">Manual Table</div>
              <div class="wn-toc-card">
                <div class="wn-toc-card-h">Table of Contents</div>
                <div class="wn-toc-card-r"><span>Type chapter title (level 1)</span><span class="wn-toc-dots"></span><span>1</span></div>
              </div>
            </div>
            <div class="wn-wm-menu-sep"></div>
            <div class="wn-wm-menu-item">${ICONS.wmGlobe}<span>More Tables of Contents from Office.com</span><span class="wn-wm-arr">›</span></div>
            <div class="wn-wm-menu-item">${ICONS.tocIcon}<span>Custom Table of Contents...</span></div>
            <div class="wn-wm-menu-item">${ICONS.wmRemove}<span>Remove Table of Contents</span></div>
            <div class="wn-wm-menu-item disabled">${ICONS.wmSaveDisabled}<span>Save Selection to Table of Contents Gallery...</span></div>
          </div>

          <!-- Paragraph Dialog (Matches z4_dialog_paragraph_linebreaks.png 1:1) -->
          <div class="wn-dlg-paragraph" id="wn-dlg-paragraph">
            <div class="wn-dlg-titlebar">
              <span>Paragraph</span>
              <span class="wn-dlg-winbtns"><span>?</span><span>✕</span></span>
            </div>
            <div class="wn-dlg-body">
              <div class="wn-dlg-tabs">
                <div class="wn-dlg-tab active" id="wn-para-tab-ind">Indents and Spacing</div>
                <div class="wn-dlg-tab" id="wn-para-tab-lpb">Line and Page Breaks</div>
              </div>
              <div id="wn-para-pane-ind">
                <div class="wn-dlg-sec">
                  <div class="wn-dlg-sec-hdr">General</div>
                  <div class="wn-para-dlg-row"><span class="wn-para-dlg-lbl">Alignment:</span><span class="wn-dlg-combo" style="width:94px;"><span>Left</span>${ICONS.chevDown}</span></div>
                  <div class="wn-para-dlg-row"><span class="wn-para-dlg-lbl">Outline level:</span><span class="wn-dlg-combo" style="width:94px;"><span>Body Text</span>${ICONS.chevDown}</span><span class="wn-chk-wrap disabled" style="margin-left:10px;"><span class="wn-chk"></span><span>Collapsed by default</span></span></div>
                </div>
                <div class="wn-dlg-sec">
                  <div class="wn-dlg-sec-hdr">Indentation</div>
                  <div class="wn-dlg-margins-grid" style="padding-left:8px; gap:5px 14px;">
                    <div class="wn-dlg-field"><span>Left:</span><span class="wn-spin-box" style="width:62px;">0 cm<span class="wn-spin-arrows">▴▾</span></span></div>
                    <div class="wn-dlg-field"><span>Special:</span><span class="wn-dlg-combo" style="width:74px;"><span>(none)</span>${ICONS.chevDown}</span></div>
                    <div class="wn-dlg-field"><span>Right:</span><span class="wn-spin-box" style="width:62px;">0 cm<span class="wn-spin-arrows">▴▾</span></span></div>
                    <div class="wn-dlg-field"><span>By:</span><span class="wn-spin-box disabled" style="width:74px;"><span class="wn-spin-arrows">▴▾</span></span></div>
                  </div>
                  <div style="padding-left:8px; margin-top:4px;"><span class="wn-chk-wrap"><span class="wn-chk"></span><span>Mirror indents</span></span></div>
                </div>
                <div class="wn-dlg-sec">
                  <div class="wn-dlg-sec-hdr">Spacing</div>
                  <div class="wn-dlg-margins-grid" style="padding-left:8px; gap:5px 14px;">
                    <div class="wn-dlg-field"><span>Before:</span><span class="wn-spin-box" style="width:62px;">0 pt<span class="wn-spin-arrows">▴▾</span></span></div>
                    <div class="wn-dlg-field"><span>Line spacing:</span><span class="wn-dlg-combo" style="width:74px;"><span>Multiple</span>${ICONS.chevDown}</span></div>
                    <div class="wn-dlg-field"><span>After:</span><span class="wn-spin-box" style="width:62px;">2 pt<span class="wn-spin-arrows">▴▾</span></span></div>
                    <div class="wn-dlg-field"><span>At:</span><span class="wn-spin-box" style="width:74px;">1,15<span class="wn-spin-arrows">▴▾</span></span></div>
                  </div>
                  <div style="padding-left:8px; margin-top:4px;"><span class="wn-chk-wrap"><span class="wn-chk"></span><span>Don't add space between paragraphs of the same style</span></span></div>
                </div>
              </div>
              <div id="wn-para-pane-lpb" style="display:none;">
                <div class="wn-dlg-sec">
                  <div class="wn-dlg-sec-hdr">Pagination</div>
                  <div class="wn-para-chk-col">
                    <div class="wn-para-chk-row"><span class="wn-chk-wrap"><span class="wn-chk checked">✓</span><span>Widow/Orphan control</span></span></div>
                    <div class="wn-para-chk-row" id="wn-para-row-next"><span class="wn-chk-wrap"><span class="wn-chk" id="wn-para-chk-next"></span><span>Keep with next</span></span></div>
                    <div class="wn-para-chk-row" id="wn-para-row-lines"><span class="wn-chk-wrap"><span class="wn-chk" id="wn-para-chk-lines"></span><span>Keep lines together</span></span></div>
                    <div class="wn-para-chk-row"><span class="wn-chk-wrap"><span class="wn-chk"></span><span>Page break before</span></span></div>
                  </div>
                </div>
                <div class="wn-dlg-sec">
                  <div class="wn-dlg-sec-hdr">Formatting exceptions</div>
                  <div class="wn-para-chk-col">
                    <div class="wn-para-chk-row"><span class="wn-chk-wrap"><span class="wn-chk"></span><span>Suppress line numbers</span></span></div>
                    <div class="wn-para-chk-row"><span class="wn-chk-wrap"><span class="wn-chk"></span><span>Don't hyphenate</span></span></div>
                  </div>
                </div>
                <div class="wn-dlg-sec" style="margin-bottom:26px;">
                  <div class="wn-dlg-sec-hdr">Textbox options</div>
                  <div style="padding-left:10px; font-size:11px; color:#555;">Tight wrap:</div>
                  <div style="padding-left:10px; margin-top:3px;"><span class="wn-dlg-combo disabled" style="width:128px;"><span>None</span>${ICONS.chevDown}</span></div>
                </div>
              </div>
              <div class="wn-dlg-sec" style="margin-bottom:8px;">
                <div class="wn-dlg-sec-hdr">Preview</div>
                <div class="wn-para-prev-box">
                  <div class="wn-para-prev-dim">Previous Paragraph Previous Paragraph Previous Paragraph</div>
                  <div class="wn-para-prev-cur">Mengetahui, Manajer Operasional Pusat — Monkey D. Luffy</div>
                  <div class="wn-para-prev-dim">Following Paragraph Following Paragraph Following Paragraph</div>
                </div>
              </div>
              <div class="wn-dlg-footer">
                <div style="display:flex; gap:8px;">
                  <div class="wn-dlg-btn" style="min-width:66px;">Tabs...</div>
                  <div class="wn-dlg-btn">Set As Default</div>
                </div>
                <div style="display:flex; gap:8px;">
                  <div class="wn-dlg-btn primary" id="wn-para-ok">OK</div>
                  <div class="wn-dlg-btn">Cancel</div>
                </div>
              </div>
            </div>
          </div>

          <!-- Formula Dialog (Matches z6_dialog_formula_sum.png 1:1) -->
          <div class="wn-dlg-formula" id="wn-dlg-formula">
            <div class="wn-dlg-titlebar">
              <span>Formula</span>
              <span class="wn-dlg-winbtns"><span>?</span><span>✕</span></span>
            </div>
            <div class="wn-dlg-formula-body">
              <div class="wn-fml-lbl"><u>F</u>ormula:</div>
              <div class="wn-fml-input" id="wn-formula-input">=SUM(ABOVE)</div>
              <div class="wn-fml-lbl" style="margin-top:6px;"><u>N</u>umber format:</div>
              <div class="wn-dlg-combo wn-fml-combo" id="wn-formula-fmt"><span id="wn-formula-fmt-val"></span><span id="wn-formula-fmt-arr">${ICONS.chevDown}</span></div>
              <div class="wn-fml-fmt-dd" id="wn-formula-fmt-dd">
                <div class="wn-fml-fmt-opt" id="wn-fmt-opt-comma">#,##0</div>
                <div class="wn-fml-fmt-opt" id="wn-fmt-opt-dot">#.##0</div>
                <div class="wn-fml-fmt-opt">0</div>
                <div class="wn-fml-fmt-opt">0,00</div>
                <div class="wn-fml-fmt-opt">0%</div>
              </div>
              <div class="wn-fml-row2">
                <div class="wn-fml-col">
                  <div class="wn-fml-lbl">Paste <u>f</u>unction:</div>
                  <div class="wn-dlg-combo" style="width:100%;"><span></span>${ICONS.chevDown}</div>
                </div>
                <div class="wn-fml-col">
                  <div class="wn-fml-lbl disabled">Paste bookmark:</div>
                  <div class="wn-dlg-combo disabled" style="width:100%;"><span></span>${ICONS.chevDown}</div>
                </div>
              </div>
              <div class="wn-dlg-footer" style="justify-content:flex-end; gap:8px; margin-top:11px;">
                <div class="wn-dlg-btn primary" id="wn-formula-ok">OK</div>
                <div class="wn-dlg-btn">Cancel</div>
              </div>
            </div>
          </div>

          <!-- Field Right-Click Context Menu (Matches z7_ctx_update_field.png 1:1) -->
          <div class="wn-ctx-field" id="wn-ctx-field">
            <div class="wn-ctx-search">Search the menus</div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><circle cx="4.5" cy="11.5" r="2.2" stroke="#185ABD" stroke-width="1.2"/><circle cx="11.5" cy="11.5" r="2.2" stroke="#185ABD" stroke-width="1.2"/><path d="M6 10 L11.5 2.5 M10 10 L4.5 2.5" stroke="#4B5563" stroke-width="1.2"/></svg></span><span><u>C</u>ut</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><rect x="5" y="2" width="8" height="10" rx="1" stroke="#4B5563" stroke-width="1.2"/><path d="M3 5 V13 H10" stroke="#4B5563" stroke-width="1.2"/></svg></span><span><u>C</u>opy</span></div>
            <div class="wn-wm-menu-item disabled"><span class="wn-ctx-ico"></span><span>Copy as Markdown</span></div>
            <div class="wn-ctx-paste-row"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><rect x="3" y="3" width="10" height="11" rx="1" stroke="#D97706" stroke-width="1.2"/><rect x="5.5" y="1.5" width="5" height="2.5" rx="0.5" fill="#FDE68A" stroke="#D97706" stroke-width="1"/></svg></span><span>Paste Options:</span><span class="wn-ctx-pbtn" style="font-weight:700;font-size:8.5px;color:#1F1F1F;">A</span></div>
            <div class="wn-wm-menu-sep"></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"><svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M6.5 9.5 L9.5 6.5 M4.5 11.5 L3.2 12.8 A2.2 2.2 0 0 1 6.3 9.7 M11.5 4.5 L12.8 3.2 A2.2 2.2 0 0 1 9.7 6.3" stroke="#185ABD" stroke-width="1.25"/></svg></span><span>Copy Link to Location...</span></div>
            <div class="wn-wm-menu-sep"></div>
            <div class="wn-wm-menu-item" id="wn-ctx-update-field"><span class="wn-ctx-ico">${ICONS.ctxUpdateField}</span><span><u>U</u>pdate Field</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"></span><span><u>E</u>dit Field...</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"></span><span><u>T</u>oggle Field Codes</span></div>
            <div class="wn-wm-menu-sep"></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico" style="font-size:10px;font-weight:600;">A</span><span><u>F</u>ont...</span></div>
            <div class="wn-wm-menu-item"><span class="wn-ctx-ico"></span><span><u>P</u>aragraph...</span></div>
          </div>

          <!-- Update Table of Contents Dialog (Matches l_menu_toc.png) -->
          <div class="wn-dlg-utoc" id="wn-dlg-utoc">
            <div class="wn-dlg-titlebar">
              <span>Update Table of Contents</span>
              <span class="wn-dlg-winbtns"><span>?</span><span>✕</span></span>
            </div>
            <div class="wn-dlg-wm-body">
              <div style="font-size:11.5px; line-height:1.35; margin-bottom:10px;">
                Word is updating the table of contents. Select one of the following options:
              </div>
              <div class="wn-wm-radio-row"><span class="wn-radio selected" id="wn-utoc-r-nums"></span><span>Update page numbers only</span></div>
              <div class="wn-wm-radio-row" style="margin-top:3px;"><span class="wn-radio" id="wn-utoc-r-all"></span><span>Update entire table</span></div>
              <div class="wn-dlg-footer" style="justify-content:flex-end; gap:8px; margin-top:14px;">
                <div class="wn-dlg-btn primary" id="wn-utoc-ok">OK</div>
                <div class="wn-dlg-btn">Cancel</div>
              </div>
            </div>
          </div>

          <!-- Watermark Gallery Dropdown (Matches h_menu_watermark.png) -->
          <div class="wn-dropdown-watermark" id="wn-dd-watermark">
            <div class="wn-wm-sec-hdr">Confidential</div>
            <div class="wn-wm-grid">
              <div class="wn-wm-card">
                <div class="wn-wm-thumb"><span class="wn-wm-diag">CONFIDENTIAL</span><div class="wn-wm-lines"><span></span><span></span><span></span><span></span></div></div>
                <span>CONFIDENTIAL 1</span>
              </div>
              <div class="wn-wm-card">
                <div class="wn-wm-thumb"><span class="wn-wm-horiz">CONFIDENTIAL</span><div class="wn-wm-lines"><span></span><span></span><span></span><span></span></div></div>
                <span>CONFIDENTIAL 2</span>
              </div>
              <div class="wn-wm-card">
                <div class="wn-wm-thumb"><span class="wn-wm-diag">DO NOT COPY</span><div class="wn-wm-lines"><span></span><span></span><span></span><span></span></div></div>
                <span>DO NOT COPY 1</span>
              </div>
            </div>
            <div class="wn-wm-sec-hdr">Disclaimers</div>
            <div class="wn-wm-grid">
              <div class="wn-wm-card">
                <div class="wn-wm-thumb"><span class="wn-wm-diag">DRAFT</span><div class="wn-wm-lines"><span></span><span></span><span></span><span></span></div></div>
                <span>DRAFT 1</span>
              </div>
              <div class="wn-wm-card">
                <div class="wn-wm-thumb"><span class="wn-wm-horiz">DRAFT</span><div class="wn-wm-lines"><span></span><span></span><span></span><span></span></div></div>
                <span>DRAFT 2</span>
              </div>
              <div class="wn-wm-card">
                <div class="wn-wm-thumb"><span class="wn-wm-diag">SAMPLE</span><div class="wn-wm-lines"><span></span><span></span><span></span><span></span></div></div>
                <span>SAMPLE 1</span>
              </div>
            </div>
            <div class="wn-wm-menu-sep"></div>
            <div class="wn-wm-menu-item">${ICONS.wmGlobe}<span>More Watermarks from Office.com</span><span class="wn-wm-arr">›</span></div>
            <div class="wn-wm-menu-item" id="wn-wm-custom">${ICONS.wmCustom}<span>Custom Watermark...</span></div>
            <div class="wn-wm-menu-item">${ICONS.wmRemove}<span>Remove Watermark</span></div>
            <div class="wn-wm-menu-item disabled">${ICONS.wmSaveDisabled}<span>Save Selection to Watermark Gallery...</span></div>
          </div>

          <!-- Printed Watermark Dialog (410 x 324 native px matching i_dialog_printed_watermark.png) -->
          <div class="wn-dlg-watermark" id="wn-dlg-watermark">
            <div class="wn-dlg-titlebar">
              <span>Printed Watermark</span>
              <span class="wn-dlg-winbtns"><span>?</span><span>✕</span></span>
            </div>
            <div class="wn-dlg-wm-body">
              <div class="wn-wm-radio-row"><span class="wn-radio" id="wn-wm-r-none"></span><span>No watermark</span></div>

              <div class="wn-wm-radio-row" style="margin-top:4px;"><span class="wn-radio" id="wn-wm-r-pic"></span><span>Picture watermark</span></div>
              <div class="wn-wm-indent">
                <div><span class="wn-dlg-btn wm-sel-btn disabled" id="wn-wm-btn-pic">Select Picture...</span></div>
                <div class="wn-wm-form-row">
                  <span class="wn-wm-lbl disabled" id="wn-wm-lbl-scale">Scale:</span>
                  <span class="wn-dlg-combo disabled" id="wn-wm-cbo-scale" style="width:126px;">Auto ${ICONS.chevDown}</span>
                  <span class="wn-chk-wrap disabled" id="wn-wm-chk-wash"><span class="wn-chk checked">✓</span><span>Washout</span></span>
                </div>
              </div>

              <div class="wn-wm-radio-row" style="margin-top:6px;"><span class="wn-radio selected" id="wn-wm-r-text"></span><span>Text watermark</span></div>
              <div class="wn-wm-indent">
                <div class="wn-wm-form-row">
                  <span class="wn-wm-lbl" id="wn-wm-lbl-lang">Language:</span>
                  <span class="wn-dlg-combo" style="width:236px;">English (Indonesia) ${ICONS.chevDown}</span>
                </div>
                <div class="wn-wm-form-row">
                  <span class="wn-wm-lbl" id="wn-wm-lbl-text">Text:</span>
                  <span class="wn-dlg-combo" id="wn-wm-cbo-text" style="width:236px;"><span id="wn-wm-text-val">ASAP</span>${ICONS.chevDown}</span>
                </div>
                <div class="wn-wm-form-row">
                  <span class="wn-wm-lbl" id="wn-wm-lbl-font">Font:</span>
                  <span class="wn-dlg-combo" id="wn-wm-cbo-font" style="width:236px;">Calibri ${ICONS.chevDown}</span>
                </div>
                <div class="wn-wm-form-row">
                  <span class="wn-wm-lbl" id="wn-wm-lbl-size">Size:</span>
                  <span class="wn-dlg-combo" id="wn-wm-cbo-size" style="width:118px;">Auto ${ICONS.chevDown}</span>
                </div>
                <div class="wn-wm-form-row">
                  <span class="wn-wm-lbl" id="wn-wm-lbl-color">Color:</span>
                  <span class="wn-dlg-combo" id="wn-wm-cbo-color" style="width:118px;"><span class="wn-color-swatch"></span>${ICONS.chevDown}</span>
                  <span class="wn-chk-wrap" id="wn-wm-chk-semi"><span class="wn-chk checked" id="wn-wm-chk-semi-box">✓</span><span>Semitransparent</span></span>
                </div>
                <div class="wn-wm-form-row">
                  <span class="wn-wm-lbl" id="wn-wm-lbl-layout">Layout:</span>
                  <span class="wn-wm-radio-inline" id="wn-wm-opt-diag"><span class="wn-radio selected" id="wn-wm-r-diag"></span><span>Diagonal</span></span>
                  <span class="wn-wm-radio-inline" id="wn-wm-opt-horiz"><span class="wn-radio" id="wn-wm-r-horiz"></span><span>Horizontal</span></span>
                </div>
              </div>

              <div class="wn-dlg-footer" style="justify-content:flex-end; gap:8px; margin-top:12px;">
                <div class="wn-dlg-btn" id="wn-wm-apply">Apply</div>
                <div class="wn-dlg-btn primary" id="wn-wm-ok">OK</div>
                <div class="wn-dlg-btn">Cancel</div>
              </div>
            </div>
          </div>

          <!-- Orientation Dropdown (Complete) -->
          <div class="wn-dropdown-orient" id="wn-dd-orient">
            <div class="wn-dd-item selected" id="wn-dd-portrait">${ICONS.tilePortrait}<span>Portrait</span></div>
            <div class="wn-dd-item" id="wn-dd-landscape">${ICONS.tileLandscape}<span>Landscape</span></div>
          </div>

          <!-- Page Setup Dialog (Complete Margins tab matching d_dialog_pagesetup_margins_landscape.png) -->
          <div class="wn-dlg-pagesetup" id="wn-dlg-pagesetup">
            <div class="wn-dlg-titlebar">
              <span>Page Setup</span>
              <span class="wn-dlg-winbtns"><span>?</span><span>✕</span></span>
            </div>
            <div class="wn-dlg-body">
              <div class="wn-dlg-tabs">
                <div class="wn-dlg-tab active">Margins</div>
                <div class="wn-dlg-tab">Paper</div>
                <div class="wn-dlg-tab">Layout</div>
              </div>

              <div class="wn-dlg-sec">
                <div class="wn-dlg-sec-hdr">Margins</div>
                <div class="wn-dlg-margins-grid">
                  <div class="wn-dlg-field"><span>Top:</span><span class="wn-dlg-input">2,54 cm<span class="wn-spin-arrows">▴▾</span></span></div>
                  <div class="wn-dlg-field"><span>Bottom:</span><span class="wn-dlg-input">2,54 cm<span class="wn-spin-arrows">▴▾</span></span></div>
                  <div class="wn-dlg-field"><span>Left:</span><span class="wn-dlg-input">2,54 cm<span class="wn-spin-arrows">▴▾</span></span></div>
                  <div class="wn-dlg-field"><span>Right:</span><span class="wn-dlg-input">2,54 cm<span class="wn-spin-arrows">▴▾</span></span></div>
                  <div class="wn-dlg-field"><span>Gutter:</span><span class="wn-dlg-input">0 cm<span class="wn-spin-arrows">▴▾</span></span></div>
                  <div class="wn-dlg-field"><span>Gutter position:</span><span class="wn-dlg-combo" style="width:82px;">Left ${ICONS.chevDown}</span></div>
                </div>
              </div>

              <div class="wn-dlg-sec">
                <div class="wn-dlg-sec-hdr">Orientation</div>
                <div class="wn-orient-tiles">
                  <div class="wn-orient-tile selected" id="wn-tile-portrait">
                    <div class="wn-orient-box">${ICONS.tilePortrait}</div>
                    <span>Portrait</span>
                  </div>
                  <div class="wn-orient-tile" id="wn-tile-landscape">
                    <div class="wn-orient-box">${ICONS.tileLandscape}</div>
                    <span>Landscape</span>
                  </div>
                </div>
              </div>

              <div class="wn-dlg-sec">
                <div class="wn-dlg-sec-hdr">Pages</div>
                <div style="display:flex; align-items:center; gap:18px; padding-left:14px; font-size:12px;">
                  <span>Multiple pages:</span>
                  <span class="wn-dlg-combo" style="width:128px;">Normal ${ICONS.chevDown}</span>
                </div>
              </div>

              <div class="wn-dlg-sec">
                <div class="wn-dlg-sec-hdr">Preview</div>
                <div class="wn-preview-box" id="wn-dlg-preview">${ICONS.previewPortrait}</div>
                <div class="wn-apply-row">
                  <span>Apply to:</span>
                  <div class="wn-dlg-combo" id="wn-dlg-apply-btn"><span id="wn-dlg-apply-val">Whole document</span>${ICONS.chevDown}</div>
                  <div class="wn-apply-list" id="wn-dlg-apply-list">
                    <div class="wn-apply-opt" id="wn-opt-whole">Whole document</div>
                    <div class="wn-apply-opt selected" id="wn-opt-sel">Selected text</div>
                  </div>
                </div>
              </div>

              <div class="wn-dlg-footer">
                <div class="wn-dlg-btn" style="padding:0 14px;">Set As Default</div>
                <div style="display:flex; gap:8px;">
                  <div class="wn-dlg-btn primary" id="wn-dlg-ok">OK</div>
                  <div class="wn-dlg-btn">Cancel</div>
                </div>
              </div>
            </div>
          </div>

          <!-- File Backstage Overlay (Matches o_file_backstage.png) -->
          <div class="wn-backstage" id="wn-backstage">
            <div class="wn-bs-nav">
              <div class="wn-bs-top">
                <div class="wn-bs-back">←</div>
                <div class="wn-bs-item active"><span>Home</span></div>
                <div class="wn-bs-item"><span>New</span></div>
                <div class="wn-bs-item"><span>Open</span></div>
                <div class="wn-bs-item"><span>Share</span></div>
                <div class="wn-bs-sep"></div>
                <div class="wn-bs-item"><span>Info</span></div>
                <div class="wn-bs-item"><span>Save</span></div>
                <div class="wn-bs-item"><span>Save As</span></div>
                <div class="wn-bs-item disabled"><span>History</span></div>
                <div class="wn-bs-item"><span>Print</span></div>
                <div class="wn-bs-item"><span>Export</span></div>
                <div class="wn-bs-item"><span>Close</span></div>
              </div>
              <div class="wn-bs-bot">
                <div class="wn-bs-sep"></div>
                <div class="wn-bs-item"><span>Account</span></div>
                <div class="wn-bs-item" id="wn-bs-options"><span>Options</span></div>
              </div>
            </div>
            <div class="wn-bs-main">
              <div class="wn-bs-sec-h">New</div>
              <div class="wn-bs-new-row">
                <div class="wn-bs-card">
                  <div class="wn-bs-thumb"></div>
                  <span>Blank document</span>
                </div>
                <div class="wn-bs-card">
                  <div class="wn-bs-thumb" style="border-top:16px solid #185ABD;"><span style="font-size:6px;color:#185ABD;margin-top:4px;">Take a tour</span></div>
                  <span>Welcome to Word</span>
                </div>
                <div class="wn-bs-card">
                  <div class="wn-bs-thumb"></div>
                  <span>Single spaced (blank)</span>
                </div>
              </div>
              <div class="wn-bs-tabs"><span class="active">Recent</span><span>Favorites</span></div>
              <div class="wn-bs-recent-row">
                <span class="wn-word-app-ico">${ICONS.wordLogo}</span>
                <div>
                  <div style="font-weight:600;" id="wn-bs-rec1">${filename.replace(' - Word', '')}</div>
                  <div class="wn-bs-recent-meta">D: » PROYEK » File Latihan Admin - Dhana</div>
                </div>
              </div>
              <div class="wn-bs-recent-row">
                <span class="wn-word-app-ico">${ICONS.wordLogo}</span>
                <div>
                  <div>Surat_Undangan_Rapat_Resmi.docx</div>
                  <div class="wn-bs-recent-meta">PT. ONE PIECE INDONESIA • Yesterday</div>
                </div>
              </div>
              <div class="wn-bs-recent-row">
                <span class="wn-word-app-ico">${ICONS.wordLogo}</span>
                <div>
                  <div>Template_Surat_Dinas_2027.docx</div>
                  <div class="wn-bs-recent-meta">PT. ONE PIECE INDONESIA • Archive</div>
                </div>
              </div>
            </div>
          </div>

          <!-- Word Options Dialog (Matches p_word_options_proofing.png & uia-options-proofing.json) -->
          <div class="wn-dlg-options" id="wn-dlg-options">
            <div class="wn-dlg-titlebar">
              <span>Word Options</span>
              <span class="wn-dlg-winbtns"><span>?</span><span>✕</span></span>
            </div>
            <div class="wn-opt-shell">
              <div class="wn-opt-cats" id="wn-opt-cats">
                <div class="wn-opt-cat active" id="wn-opt-cat-general">General</div>
                <div class="wn-opt-cat">Display</div>
                <div class="wn-opt-cat" id="wn-opt-cat-proofing">Proofing</div>
                <div class="wn-opt-cat">Save</div>
                <div class="wn-opt-cat">Language</div>
                <div class="wn-opt-cat">Accessibility</div>
                <div class="wn-opt-cat">Advanced</div>
                <div class="wn-opt-cat" id="wn-opt-cat-cust">Customize Ribbon</div>
                <div class="wn-opt-cat">Quick Access Toolbar</div>
                <div class="wn-opt-cat">Add-ins</div>
                <div class="wn-opt-cat">Trust Center</div>
              </div>
              <div class="wn-opt-pane">
                <!-- General tab placeholder -->
                <div id="wn-opt-pane-general">
                  <div class="wn-opt-hdr"><span style="font-weight:700;color:#185ABD;">General</span><span>Personalize your copy of Microsoft Office.</span></div>
                  <div class="wn-opt-sec">User Interface options</div>
                  <div class="wn-opt-row"><span class="wn-chk checked">✓</span><span>Show Mini Toolbar on selection</span></div>
                  <div class="wn-opt-row"><span class="wn-chk checked">✓</span><span>Show Quick Analysis options on selection</span></div>
                  <div class="wn-opt-row"><span class="wn-chk checked">✓</span><span>Enable Live Preview</span></div>
                  <div class="wn-opt-row" style="margin-top:4px;"><span>ScreenTip style:</span><span class="wn-dlg-combo" style="width:185px;">Show feature descriptions ${ICONS.chevDown}</span></div>
                  <div class="wn-opt-sec" style="margin-top:10px;">Personalize your copy of Microsoft Office</div>
                  <div class="wn-opt-row"><span>User name:</span><span class="wn-dlg-input" style="width:180px;">Admin Pusat</span></div>
                  <div class="wn-opt-row"><span>Initials:</span><span class="wn-dlg-input" style="width:65px;">AP</span></div>
                </div>
                <!-- Proofing tab (Matches p_word_options_proofing.png) -->
                <div id="wn-opt-pane-proofing" style="display:none;">
                  <div class="wn-opt-hdr"><span style="font-weight:700;color:#16A34A;font-size:12px;">abc✓</span><span>Change how Word corrects and formats your text.</span></div>
                  <div class="wn-opt-sec">AutoCorrect options</div>
                  <div class="wn-opt-row" style="justify-content:space-between; gap:4px;"><span style="font-size:9.8px;">Change how Word corrects text:</span><span class="wn-opt-btn-inline" style="white-space:nowrap;flex-shrink:0;">AutoCorrect Options...</span></div>
                  <div class="wn-opt-sec">When correcting spelling in Microsoft Office programs</div>
                  <div class="wn-opt-row"><span class="wn-chk checked">✓</span><span>Ignore words in UPPERCASE</span></div>
                  <div class="wn-opt-row"><span class="wn-chk checked">✓</span><span>Ignore words that contain numbers</span></div>
                  <div class="wn-opt-row"><span class="wn-chk checked">✓</span><span>Ignore Internet and file addresses</span></div>
                  <div class="wn-opt-row"><span class="wn-chk checked">✓</span><span>Flag repeated words</span></div>
                  <div class="wn-opt-row"><span class="wn-chk"></span><span>Suggest from main dictionary only</span></div>
                  <div class="wn-opt-row" style="margin-top:2px;"><span class="wn-opt-btn-inline">Custom Dictionaries...</span></div>
                  <div class="wn-opt-sec" style="margin-top:6px;">When correcting spelling and grammar in Word</div>
                  <div class="wn-opt-row" id="wn-row-chk-spell"><span class="wn-chk checked" id="wn-chk-spell">✓</span><span>Check spelling as you type</span></div>
                  <div class="wn-opt-row" id="wn-row-chk-gram"><span class="wn-chk checked" id="wn-chk-gram">✓</span><span>Mark grammar errors as you type</span></div>
                  <div class="wn-opt-row"><span class="wn-chk checked">✓</span><span>Frequently confused words</span></div>
                  <div class="wn-opt-row"><span class="wn-chk checked">✓</span><span>Check grammar with spelling</span></div>
                  <div class="wn-opt-row"><span class="wn-chk"></span><span>Show readability statistics</span></div>
                </div>
                <!-- Customize Ribbon tab (Matches x_dialog_customize_ribbon.png 1:1) -->
                <div id="wn-opt-pane-cust" style="display:none;">
                  <div class="wn-opt-hdr"><span style="font-weight:700;color:#185ABD;">Customize Ribbon</span><span>Customize the Ribbon and keyboard shortcuts.</span></div>
                  <div class="wn-cust-cols">
                    <div class="wn-cust-col">
                      <div class="wn-cust-lbl">Choose commands from:</div>
                      <div class="wn-dlg-combo" style="width:100%;height:19px;margin-bottom:4px;">Popular Commands ${ICONS.chevDown}</div>
                      <div class="wn-cust-list">
                        <div class="wn-cust-li">Add Table</div>
                        <div class="wn-cust-li">Align Left</div>
                        <div class="wn-cust-li">Bullets</div>
                        <div class="wn-cust-li">Center</div>
                        <div class="wn-cust-li">Copy</div>
                        <div class="wn-cust-li">Cut</div>
                        <div class="wn-cust-li">Find</div>
                        <div class="wn-cust-li">Font Color</div>
                      </div>
                    </div>
                    <div class="wn-cust-mid">
                      <span class="wn-opt-btn-inline disabled">Add &gt;&gt;</span>
                      <span class="wn-opt-btn-inline disabled">&lt;&lt; Remove</span>
                    </div>
                    <div class="wn-cust-col">
                      <div class="wn-cust-lbl">Customize the Ribbon:</div>
                      <div class="wn-dlg-combo" style="width:100%;height:19px;margin-bottom:4px;">Main Tabs ${ICONS.chevDown}</div>
                      <div class="wn-cust-list">
                        <div class="wn-cust-li"><span class="wn-chk checked">✓</span><span>Home</span></div>
                        <div class="wn-cust-li"><span class="wn-chk checked">✓</span><span>Insert</span></div>
                        <div class="wn-cust-li"><span class="wn-chk checked">✓</span><span>Design</span></div>
                        <div class="wn-cust-li"><span class="wn-chk checked">✓</span><span>Layout</span></div>
                        <div class="wn-cust-li"><span class="wn-chk checked">✓</span><span>References</span></div>
                        <div class="wn-cust-li"><span class="wn-chk checked">✓</span><span>Review</span></div>
                        <div class="wn-cust-li"><span class="wn-chk checked">✓</span><span>View</span></div>
                        <div class="wn-cust-li hl-row" id="wn-row-chk-dev"><span class="wn-chk" id="wn-chk-dev"></span><span>Developer</span></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="wn-opt-footer">
              <div class="wn-dlg-btn primary" id="wn-opt-ok">OK</div>
              <div class="wn-dlg-btn">Cancel</div>
            </div>
          </div>

          <!-- Ribbon Right-Click Context Menu (Matches w_ctx_ribbon_customize.png 1:1) -->
          <div class="wn-ctx-ribbon" id="wn-ctx-ribbon">
            <div class="wn-wm-menu-item"><span>Hide Quick Access Toolbar</span></div>
            <div class="wn-wm-menu-sep"></div>
            <div class="wn-wm-menu-item" id="wn-ctx-cust-ribbon"><span>Customize the Ribbon...</span></div>
            <div class="wn-wm-menu-item"><span>Collapse the Ribbon</span></div>
          </div>

          <!-- Content Control Properties Dialog (Matches z_dialog_cc_properties.png 1:1) -->
          <div class="wn-dlg-cc-props" id="wn-dlg-cc-props">
            <div class="wn-dlg-titlebar">
              <span>Content Control Properties</span>
              <span class="wn-dlg-winbtns"><span>?</span><span>✕</span></span>
            </div>
            <div class="wn-ccp-body">
              <div class="wn-opt-sec" style="margin-top:0;">General</div>
              <div class="wn-ccp-field"><span>Title:</span><span class="wn-dlg-input" style="width:196px;"></span></div>
              <div class="wn-ccp-field"><span>Tag:</span><span class="wn-dlg-input" style="width:196px;"></span></div>
              <div class="wn-ccp-field"><span>Show as:</span><span class="wn-dlg-combo" style="width:118px;">Bounding Box ${ICONS.chevDown}</span></div>
              <div class="wn-ccp-field disabled"><span>Use a style to format text</span></div>
              <div class="wn-opt-sec" style="margin-top:6px;">Locking</div>
              <div class="wn-opt-row"><span class="wn-chk"></span><span>Content control cannot be deleted</span></div>
              <div class="wn-opt-row"><span class="wn-chk"></span><span>Contents cannot be edited</span></div>
              <div class="wn-opt-sec" style="margin-top:6px;">Check Box Properties</div>
              <div class="wn-ccp-sym-row" id="wn-ccp-row-chk">
                <span class="wn-ccp-sym-lbl">Checked symbol:</span>
                <span class="wn-ccp-sym-box" id="wn-ccp-chk-preview">☒</span>
                <span class="wn-opt-btn-inline" id="wn-ccp-change-chk">Change...</span>
              </div>
              <div class="wn-ccp-sym-row" id="wn-ccp-row-unchk">
                <span class="wn-ccp-sym-lbl">Unchecked symbol:</span>
                <span class="wn-ccp-sym-box" id="wn-ccp-unchk-preview">☐</span>
                <span class="wn-opt-btn-inline" id="wn-ccp-change-unchk">Change...</span>
              </div>
              <div class="wn-dlg-footer" style="justify-content:flex-end; gap:8px; margin-top:10px;">
                <div class="wn-dlg-btn primary" id="wn-ccp-ok">OK</div>
                <div class="wn-dlg-btn">Cancel</div>
              </div>
            </div>
          </div>

          <!-- Symbol Dialog (Matches z2_dialog_symbol_wingdings2.png 1:1, 0% Emoji) -->
          <div class="wn-dlg-symbol" id="wn-dlg-symbol">
            <div class="wn-dlg-titlebar">
              <span>Symbol</span>
              <span class="wn-dlg-winbtns"><span>—</span><span>✕</span></span>
            </div>
            <div class="wn-sym-body">
              <div class="wn-sym-top"><span>Font:</span><span class="wn-dlg-combo" style="width:168px;">Wingdings 2 ${ICONS.chevDown}</span></div>
              <div class="wn-sym-grid">
                <span class="wn-sym-cell">§</span><span class="wn-sym-cell">¶</span><span class="wn-sym-cell">•</span><span class="wn-sym-cell">◇</span><span class="wn-sym-cell">◆</span><span class="wn-sym-cell">□</span><span class="wn-sym-cell">■</span><span class="wn-sym-cell">▲</span>
                <span class="wn-sym-cell">▼</span><span class="wn-sym-cell">→</span><span class="wn-sym-cell">↔</span><span class="wn-sym-cell">✕</span><span class="wn-sym-cell" title="Kode 80 (polos)">✓</span><span class="wn-sym-cell" title="Kode 81">☒</span><span class="wn-sym-cell" id="wn-sym-cell-82" title="Kode 82 (centang kotak)">☑</span><span class="wn-sym-cell">⊘</span>
                <span class="wn-sym-cell" id="wn-sym-cell-163" title="Kode 163 (kotak kosong)">☐</span><span class="wn-sym-cell">£</span><span class="wn-sym-cell">¥</span><span class="wn-sym-cell">©</span><span class="wn-sym-cell">®</span><span class="wn-sym-cell">™</span><span class="wn-sym-cell">±</span><span class="wn-sym-cell">≠</span>
              </div>
              <div class="wn-sym-rec-lbl">Recently used symbols:</div>
              <div class="wn-sym-rec">
                <span class="wn-sym-cell">☐</span><span class="wn-sym-cell">☑</span><span class="wn-sym-cell">€</span><span class="wn-sym-cell">£</span><span class="wn-sym-cell">¥</span><span class="wn-sym-cell">©</span><span class="wn-sym-cell">±</span><span class="wn-sym-cell">≠</span>
              </div>
              <div class="wn-sym-foot-info">
                <span id="wn-sym-name">Wingdings 2: <b id="wn-sym-name-code">82</b></span>
                <span class="wn-sym-code-wrap">Character code: <span class="wn-dlg-input" id="wn-sym-code-val" style="width:38px;justify-content:center;font-weight:700;">82</span></span>
              </div>
              <div class="wn-dlg-footer" style="justify-content:flex-end; gap:8px; margin-top:8px;">
                <div class="wn-dlg-btn primary" id="wn-sym-ok">OK</div>
                <div class="wn-dlg-btn">Cancel</div>
              </div>
            </div>
          </div>
        </div>

        <div id="wn-cursor-layer" data-qa-ignore="1">
          <div id="wn-cursor">${ICONS.cursorArrow}</div>
        </div>
      </div>

      <!-- Isolated Tutor Layer (outside camera zoom — never covers open menus!) -->
      <div id="wn-tutor-layer">
        <div id="wn-click-ring" data-qa-ignore="1"></div>
        <div id="wn-banner-box">
          <div class="wn-banner-chip" id="wn-banner-chip">TIPS WORD</div>
          <div class="wn-banner-badge" id="wn-banner-badge"><span>TIP</span><b>★</b></div>
          <div id="wn-banner-text"></div>
        </div>
        <div id="wn-stop-overlay" data-qa-ignore="1">
          <div class="wn-stop-scrim"></div>
          <div class="wn-stop-center" id="wn-stop-center">
            <svg viewBox="0 0 120 120" width="256" height="256" class="wn-stop-svg">
              <circle cx="60" cy="60" r="54" fill="rgba(220, 38, 38, 0.34)" stroke="rgba(220, 38, 38, 0.82)" stroke-width="5"/>
              <path d="M36 36 L84 84 M84 36 L36 84" stroke="rgba(255, 255, 255, 0.86)" stroke-width="14" stroke-linecap="round"/>
            </svg>
            <div class="wn-stop-pill" id="wn-stop-pill">STOP!</div>
          </div>
        </div>
        <div class="wn-watermark">${watermark}</div>
      </div>
    `;

    const E = getEngine();
    const elCam = document.getElementById('wn-camera');
    const elCur = document.getElementById('wn-cursor');
    const elRing = document.getElementById('wn-click-ring');
    const elBannerBox = document.getElementById('wn-banner-box');
    const elBannerText = document.getElementById('wn-banner-text');
    const elBannerBadge = document.getElementById('wn-banner-badge');
    const elBannerChip = document.getElementById('wn-banner-chip');
    const elStopOverlay = document.getElementById('wn-stop-overlay');
    const elStopCenter = document.getElementById('wn-stop-center');
    const elStopPill = document.getElementById('wn-stop-pill');

    function extractBannerMeta(html) {
      const plain = String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const numM = plain.match(/^(\d{1,2})\.\s+/);
      if (numM) {
        const n = numM[1].padStart(2, '0');
        return { tag: 'LANGKAH', num: n, chip: `LANGKAH ${n} • WORD` };
      }
      if (/^masalah\b/i.test(plain)) return { tag: 'MASALAH', num: '✕', chip: 'MASALAH UTAMA' };
      if (/^stop\b|bubar|gagal/i.test(plain)) return { tag: 'STOP', num: '!', chip: 'STOP MANUAL' };
      if (/^live\s*proof\b/i.test(plain)) return { tag: 'LIVE', num: '✓', chip: 'LIVE PROOF' };
      if (/^hasil\b|selesai|rapi|bersih/i.test(plain)) return { tag: 'HASIL', num: '✓', chip: 'HASIL RAPI' };
      return { tag: 'TIP WORD', num: '★', chip: 'TIPS WORD' };
    }

    const elTabs = Array.from(document.querySelectorAll('#wn-ribbon-tabs .wn-tab'));
    const elRibHome = document.getElementById('wn-rib-home');
    const elRibInsert = document.getElementById('wn-rib-insert');
    const elRibDesign = document.getElementById('wn-rib-design');
    const elRibLayout = document.getElementById('wn-rib-layout');
    const elRibRef = document.getElementById('wn-rib-references');
    const elRibDev = document.getElementById('wn-rib-developer');
    const elRibHf = document.getElementById('wn-rib-hf');
    const elRibTableLayout = document.getElementById('wn-rib-table-layout');
    const elTabDev = document.getElementById('wn-tab-dev');
    const elTabHf = document.getElementById('wn-tab-hf');
    const elTabTblDesign = document.getElementById('wn-tab-table-design');
    const elTabTblLayout = document.getElementById('wn-tab-table-layout');
    const elRulerStrip = document.getElementById('wn-ruler-strip');
    const elRulerNums = Array.from(document.querySelectorAll('#wn-ruler-ticks .wn-rnum'));
    const elSbPage = document.getElementById('wn-sb-page');
    const elSbWords = document.getElementById('wn-sb-words');
    const elSbZoom = document.getElementById('wn-sb-zoom');
    const elZoomThumb = document.getElementById('wn-zoom-thumb');

    // Controller state
    const camKeyframes = []; // { t, panX, panY, zoom } in 1x native space; final CSS scale = baseScale * zoom
    const cursorMoves = [];
    const cursorModes = [];
    const clickPulses = [];
    const banners = [];
    const sfxCues = [];
    let lastCursorMode = '';
    let lastBannerHtml = '';

    function createDirector({ duration = 30.0, bannerTheme = '', bannerShape = '' } = {}) {
      let urlBannerTheme = '';
      let urlBannerShape = '';
      try {
        if (typeof window !== 'undefined' && window.location && window.location.search) {
          const qs = new URLSearchParams(window.location.search);
          urlBannerTheme = qs.get('bannerTheme') || '';
          urlBannerShape = qs.get('bannerShape') || '';
        }
      } catch {
        // ignore invalid URL search
      }
      const resolvedTheme = String(urlBannerTheme || global.__bannerThemeOverride || bannerTheme || '').trim();
      const resolvedShape = String(urlBannerShape || global.__bannerShapeOverride || bannerShape || '').trim();
      if (elBannerBox) {
        Array.from(elBannerBox.classList)
          .filter((c) => c.startsWith('banner-theme-') || c.startsWith('banner-shape-'))
          .forEach((c) => elBannerBox.classList.remove(c));
        if (resolvedTheme && resolvedTheme !== 'classic-navy') {
          elBannerBox.classList.add(`banner-theme-${resolvedTheme}`);
        }
        if (resolvedShape && resolvedShape !== 'default-card') {
          elBannerBox.classList.add(`banner-shape-${resolvedShape}`);
        }
      }
      function addCamera(t, { panX = 0, panY = 0, zoom = 1.0 } = {}) {
        camKeyframes.push({ t: Number(t), x: Number(panX), y: Number(panY), scale: Number(zoom) });
      }
      function addCursorMove(start, end, fromX, fromY, toX, toY) {
        cursorMoves.push({ start, end, fromX, fromY, toX, toY });
      }
      function addCursorMode(start, end, mode = 'arrow') {
        cursorModes.push({ start, end, mode });
      }
      function addClick(at, x, y, { sfx = 'office-kit/mouse-click_1', vol = 0.22, dur = 0.65 } = {}) {
        clickPulses.push({ at, x, y, dur });
        if (sfx) sfxCues.push({ time: at, name: sfx, vol });
      }
      function addBanner(start, end, html) {
        banners.push({ start, end, html });
      }
      function addSfx(time, name, vol = 0.22) {
        sfxCues.push({ time, name, vol });
      }
      function commitSfx() {
        camKeyframes.sort((a, b) => a.t - b.t);
        cursorMoves.sort((a, b) => a.start - b.start);
        sfxCues.sort((a, b) => a.time - b.time);
        E.defineSfx(sfxCues);
      }

      const elBackstage = document.getElementById('wn-backstage');
      const elDlgOptions = document.getElementById('wn-dlg-options');
      const elOptCatGeneral = document.getElementById('wn-opt-cat-general');
      const elOptCatProofing = document.getElementById('wn-opt-cat-proofing');
      const elOptCatCust = document.getElementById('wn-opt-cat-cust');
      const elOptPaneGeneral = document.getElementById('wn-opt-pane-general');
      const elOptPaneProofing = document.getElementById('wn-opt-pane-proofing');
      const elOptPaneCust = document.getElementById('wn-opt-pane-cust');

      function setBackstage(visible) {
        if (elBackstage) elBackstage.style.display = visible ? 'flex' : 'none';
      }

      function setOptionsDialog(visible, category = 'General') {
        if (elDlgOptions) elDlgOptions.style.display = visible ? 'block' : 'none';
        if (!visible) return;
        const isProofing = category === 'Proofing';
        const isCust = category === 'Customize Ribbon';
        const isGen = !isProofing && !isCust;
        if (elOptCatGeneral) elOptCatGeneral.classList.toggle('active', isGen);
        if (elOptCatProofing) elOptCatProofing.classList.toggle('active', isProofing);
        if (elOptCatCust) elOptCatCust.classList.toggle('active', isCust);
        if (elOptPaneGeneral) elOptPaneGeneral.style.display = isGen ? 'block' : 'none';
        if (elOptPaneProofing) elOptPaneProofing.style.display = isProofing ? 'block' : 'none';
        if (elOptPaneCust) elOptPaneCust.style.display = isCust ? 'block' : 'none';
      }

      function setStopOverlay(visible, text = 'STOP!', progress = 1, topPx = 620) {
        if (!elStopOverlay) return;
        elStopOverlay.style.opacity = visible ? '1' : '0';
        if (!visible) return;
        if (elStopPill && elStopPill.textContent !== text) elStopPill.textContent = text;
        if (elStopCenter) {
          elStopCenter.style.marginTop = `${Number(topPx)}px`;
          const p = Math.max(0, Math.min(1, Number(progress)));
          const s = p < 0.6 ? E.lerp(1.55, 0.94, E.easeOutCubic(p / 0.6)) : E.lerp(0.94, 1.0, (p - 0.6) / 0.4);
          elStopCenter.style.transform = `scale(${s.toFixed(3)})`;
        }
      }

      function setHeaderFooterTab(visible) {
        if (elTabHf) elTabHf.style.display = visible ? 'inline-flex' : 'none';
      }

      function setDeveloperTab(visible) {
        if (elTabDev) elTabDev.style.display = visible ? 'inline-flex' : 'none';
      }

      function setTableTabs(visible) {
        if (elTabTblDesign) elTabTblDesign.style.display = visible ? 'inline-flex' : 'none';
        if (elTabTblLayout) elTabTblLayout.style.display = visible ? 'inline-flex' : 'none';
      }

      function setRibbonTab(name) {
        elTabs.forEach((el) => el.classList.toggle('active', el.dataset.tab === name));
        elRibHome.style.display = name === 'Home' ? 'flex' : 'none';
        if (elRibInsert) elRibInsert.style.display = name === 'Insert' ? 'flex' : 'none';
        if (elRibDesign) elRibDesign.style.display = name === 'Design' ? 'flex' : 'none';
        elRibLayout.style.display = name === 'Layout' ? 'flex' : 'none';
        if (elRibRef) elRibRef.style.display = name === 'References' ? 'flex' : 'none';
        if (elRibDev) elRibDev.style.display = name === 'Developer' ? 'flex' : 'none';
        if (elRibHf) elRibHf.style.display = name === 'Header & Footer' ? 'flex' : 'none';
        if (elRibTableLayout) elRibTableLayout.style.display = name === 'Table Layout' ? 'flex' : 'none';
      }

      function setRulerOrientation(landscape) {
        elRulerStrip.style.width = landscape ? '496px' : '420px';
        elRulerNums.forEach((el) => {
          const cm = Number(el.dataset.cm);
          el.style.display = cm <= (landscape ? 22 : 15) ? 'inline' : 'none';
        });
      }

      function setStatus({ page = 'Page 2 of 3', words = '161 words', zoom = '95%', thumbLeft = 36 } = {}) {
        elSbPage.textContent = page;
        elSbWords.textContent = words;
        elSbZoom.textContent = zoom;
        elZoomThumb.style.left = `${thumbLeft}px`;
      }

      function update(t) {
        const rig = E.cameraRig(t, camKeyframes.length ? camKeyframes : [{ t: 0, x: 0, y: 0, scale: 1 }]);
        const effScale = baseScale * rig.scale;
        elCam.style.transform = `translate3d(${(rig.x * baseScale).toFixed(1)}px, ${(rig.y * baseScale).toFixed(1)}px, 0) scale(${effScale.toFixed(4)})`;

        let cx = 270;
        let cy = 300;
        if (cursorMoves.length) {
          cx = cursorMoves[0].fromX;
          cy = cursorMoves[0].fromY;
          for (const m of cursorMoves) {
            if (t >= m.start && t <= m.end) {
              const p = E.easeInOutCubic(E.prog(t, m.start, m.end));
              cx = E.lerp(m.fromX, m.toX, p);
              cy = E.lerp(m.fromY, m.toY, p);
              break;
            } else if (t > m.end) {
              cx = m.toX;
              cy = m.toY;
            }
          }
        }
        elCur.style.left = `${cx.toFixed(1)}px`;
        elCur.style.top = `${cy.toFixed(1)}px`;

        let mode = 'arrow';
        for (const r of cursorModes) {
          if (t >= r.start && t < r.end) { mode = r.mode; break; }
        }
        if (lastCursorMode !== mode) {
          elCur.innerHTML = mode === 'ibeam' ? ICONS.cursorIBeam : ICONS.cursorArrow;
          elCur.style.marginLeft = mode === 'ibeam' ? '-11px' : '-4px';
          elCur.style.marginTop = mode === 'ibeam' ? '-11px' : '-2px';
          lastCursorMode = mode;
        }

        // Tutor click ring in screen space (1080x1920)
        let activeClick = null;
        for (const cp of clickPulses) {
          if (t >= cp.at && t <= cp.at + cp.dur) { activeClick = cp; break; }
        }
        if (activeClick) {
          const p = E.prog(t, activeClick.at, activeClick.at + activeClick.dur);
          const sc = E.lerp(0.68, 1.32, E.easeOutCubic(Math.min(1, p * 1.45)));
          const op = p < 0.15 ? E.prog(p, 0, 0.15) : (p < 0.72 ? 1 : 1 - E.prog(p, 0.72, 1));
          const sx = (rig.x * baseScale) + activeClick.x * effScale;
          const sy = (rig.y * baseScale) + activeClick.y * effScale;
          elRing.style.left = `${sx.toFixed(1)}px`;
          elRing.style.top = `${sy.toFixed(1)}px`;
          elRing.style.opacity = op.toFixed(3);
          elRing.style.transform = `scale(${sc.toFixed(3)})`;
        } else {
          elRing.style.opacity = '0';
        }

        // Tutor instruction banner (strict safe zone, outside camera)
        let actB = null;
        for (const b of banners) {
          if (t >= b.start && t < b.end) { actB = b; break; }
        }
        if (actB) {
          const pIn = E.easeOutCubic(E.prog(t, actB.start, actB.start + 0.18));
          const pOut = 1 - E.prog(t, actB.end - 0.15, actB.end);
          elBannerBox.style.opacity = Math.min(pIn, pOut).toFixed(3);
          if (lastBannerHtml !== actB.html) {
            elBannerText.innerHTML = actB.html;
            const meta = extractBannerMeta(actB.html);
            if (elBannerBadge) elBannerBadge.innerHTML = `<span>${meta.tag}</span><b>${meta.num}</b>`;
            if (elBannerChip) elBannerChip.textContent = meta.chip;
            lastBannerHtml = actB.html;
          }
        } else {
          elBannerBox.style.opacity = '0';
        }
      }

      return {
        duration,
        addCamera,
        addCursorMove,
        addCursorMode,
        addClick,
        addBanner,
        addSfx,
        commitSfx,
        setBackstage,
        setOptionsDialog,
        setStopOverlay,
        setDeveloperTab,
        setHeaderFooterTab,
        setTableTabs,
        setRibbonTab,
        setRulerOrientation,
        setStatus,
        update,
        ICONS,
      };
    }

    return { createDirector, ICONS };
  }

  global.OfficeWordNative = { mountWordNative, ICONS };
})(window);
