/**
 * PRO-Shorts-Studio — Full-Screen 9:16 Word Builder (scenes/_lib/office/office-word.js)
 *
 * Mounts an authentic, edge-to-edge 1080x1920 Microsoft Word workspace inside `#office-camera`,
 * complete with Blue Ribbon Home, Horizontal Ruler + Tab Stop markers, crisp A4 Page,
 * Pointer Cursor, Status Bar, and Safe-Zone Instruction Step Banner.
 */
(function initOfficeWord(global) {
  'use strict';

  const POINTER_SVG = `
    <svg viewBox="0 0 44 44" width="44" height="44" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 6 L10 34 L17.5 27 L23 38 L28 35.5 L22.5 24.5 L33 24.5 Z"
            fill="#FFFFFF" stroke="#1B1A19" stroke-width="3" stroke-linejoin="round" />
    </svg>
  `;

  function mountWord(stageEl, {
    filename = 'Surat_Keterangan_OnePiece.docx',
    avatar = 'DH',
    watermark = 'Tutor by Dhana',
    activeTabName = 'Home',
    pageHtml = '',
  } = {}) {
    const root = typeof stageEl === 'string' ? document.querySelector(stageEl) : stageEl;
    if (!root) throw new Error('mountWord: stage container not found');

    const tabs = ['File', 'Home', 'Insert', 'Design', 'Layout', 'References', 'Mailings', 'Review'];
    const tabsHtml = tabs
      .map((name) => `<div class="xl-tab-item${name === activeTabName ? ' active' : ''}">${name}</div>`)
      .join('');

    const rulerNums = [];
    for (let i = 1; i <= 14; i++) rulerNums.push(`<span>${i}</span>`);

    root.innerHTML = `
      <div id="office-camera">
        <div class="xl-app wd-app" data-qa-ignore="1">
          <!-- Title Bar -->
          <div class="xl-titlebar">
            <div class="xl-tb-left">
              <div class="xl-app-icon">W</div>
              <div class="xl-autosave">AutoSave <span class="xl-toggle"></span></div>
              <div class="xl-filename">${filename}<span>• Saved</span></div>
            </div>
            <div class="xl-tb-right">
              <div class="xl-search-pill">🔍 Search</div>
              <div class="xl-avatar">${avatar}</div>
            </div>
          </div>

          <!-- Ribbon Tabs -->
          <div class="xl-ribbon-tabs">${tabsHtml}</div>

          <!-- Word Ribbon Home Toolbar -->
          <div class="xl-ribbon-bar">
            <div class="xl-rib-group">
              <div class="xl-rib-controls">
                <div class="xl-btn-big"><span style="font-size:26px">📋</span><span>Paste</span></div>
              </div>
              <div class="xl-rib-label">Clipboard</div>
            </div>
            <div class="xl-rib-group">
              <div class="xl-rib-controls" style="flex-direction:column; align-items:flex-start; gap:6px;">
                <div style="display:flex; gap:6px;">
                  <span class="xl-btn-chip" style="width:168px; justify-content:space-between;">Times New Roman <small>▾</small></span>
                  <span class="xl-btn-chip" style="width:50px;">12</span>
                </div>
                <div style="display:flex; gap:6px;">
                  <span class="xl-btn-icon"><b>B</b></span>
                  <span class="xl-btn-icon"><i>I</i></span>
                  <span class="xl-btn-icon"><u>U</u></span>
                  <span class="xl-btn-icon" style="border-bottom:4px solid #FDE047;">ab</span>
                  <span class="xl-btn-icon" style="border-bottom:4px solid #DC2626;">A</span>
                </div>
              </div>
              <div class="xl-rib-label">Font</div>
            </div>
            <div class="xl-rib-group">
              <div class="xl-rib-controls" style="flex-direction:column; gap:6px;">
                <div style="display:flex; gap:8px;">
                  <span class="xl-btn-icon">•≡</span>
                  <span class="xl-btn-icon">1≡</span>
                  <span class="xl-btn-icon" id="wd-btn-pilcrow">¶</span>
                </div>
                <div style="display:flex; gap:8px;">
                  <span class="xl-btn-icon" style="background:#EFF6FF; color:#185ABD;">≡</span>
                  <span class="xl-btn-icon">≣</span>
                  <span class="xl-btn-icon">⇕</span>
                </div>
              </div>
              <div class="xl-rib-label">Paragraph</div>
            </div>
            <div class="xl-rib-group">
              <div class="xl-rib-controls">
                <div class="wd-style-chip active"><span>AaBbCc</span><small>Normal</small></div>
                <div class="wd-style-chip"><b>AaBb</b><small>Heading 1</small></div>
              </div>
              <div class="xl-rib-label">Styles</div>
            </div>
          </div>

          <!-- Authentic Horizontal Ruler with Tab Stop -->
          <div class="wd-ruler-wrap">
            <div class="wd-ruler-bar" id="wd-ruler-bar">
              <div class="wd-ruler-margin-l"></div>
              <div class="wd-ruler-margin-r"></div>
              <div class="wd-ruler-ticks">${rulerNums.join('')}</div>
              <div class="wd-tab-stop" id="wd-tab-stop-1" style="left: 335px;"></div>
            </div>
          </div>

          <!-- A4 Document Workspace -->
          <div class="wd-workspace">
            <div class="wd-page" id="wd-page">
              <div class="wd-guide-line" id="wd-guide-line" style="left: 335px;"></div>
              ${pageHtml}
            </div>
          </div>

          <!-- Status Bar -->
          <div class="xl-status-bar">
            <span>Page 1 of 1 &nbsp;·&nbsp; 68 words &nbsp;·&nbsp; Indonesian</span>
            <span>📖 &nbsp; 📄 &nbsp; ───●─── &nbsp; 100%</span>
          </div>
        </div>

        <div id="office-cursor-layer" data-qa-ignore="1">
          <div id="office-click-ring"></div>
          <div id="office-cursor">${POINTER_SVG}</div>
        </div>
      </div>

      <div id="office-banner-layer">
        <div id="office-banner-box">
          <div id="office-banner-text"></div>
        </div>
        <div class="office-watermark">${watermark}</div>
      </div>
    `;

    const elTabStop = document.getElementById('wd-tab-stop-1');
    const elGuideLine = document.getElementById('wd-guide-line');

    function setTabStop({ visible = false, leftPx = 335, lit = false, showGuide = false } = {}) {
      elTabStop.style.opacity = visible ? '1' : '0';
      elTabStop.style.left = `${leftPx}px`;
      elTabStop.classList.toggle('lit', Boolean(lit));
      elGuideLine.style.opacity = showGuide ? '0.85' : '0';
      elGuideLine.style.left = `${leftPx}px`;
    }

    // Ruler canvas Y = 62 + 44 + 112 + 22 = 240; Ruler bar left = (1080 - 960)/2 = 60px
    function getRulerPoint(leftPx = 335) {
      return { cx: 60 + leftPx, cy: 240 };
    }

    return {
      setTabStop,
      getRulerPoint,
      pageEl: document.getElementById('wd-page'),
    };
  }

  global.OfficeWord = { mountWord };
})(window);
