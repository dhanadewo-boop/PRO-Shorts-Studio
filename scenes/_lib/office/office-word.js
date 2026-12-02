/**
 * PRO-Shorts-Studio — Full-Screen 9:16 Word Builder (scenes/_lib/office/office-word.js)
 *
 * Mounts an authentic, edge-to-edge 1080x1920 Microsoft Word workspace inside `#office-camera`,
 * complete with Blue Ribbon (switchable Home & View with Show -> Ruler checkbox),
 * Horizontal Ruler + Left Tab Stop (`∟`) markers, crisp A4 Page, Pointer/I-Beam Cursor,
 * Status Bar, and Safe-Zone Instruction Step Banner.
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
    rulerVisible = true,
    pageHtml = '',
  } = {}) {
    const root = typeof stageEl === 'string' ? document.querySelector(stageEl) : stageEl;
    if (!root) throw new Error('mountWord: stage container not found');

    const tabs = ['File', 'Home', 'Insert', 'Design', 'Layout', 'References', 'Mailings', 'Review', 'View'];
    const tabsHtml = tabs
      .map((name) => `<div class="xl-tab-item${name === activeTabName ? ' active' : ''}" data-tab="${name}">${name}</div>`)
      .join('');

    const rulerNums = [];
    for (let i = 1; i <= 14; i++) rulerNums.push(`<span class="wd-ruler-num" data-cm="${i}">${i}</span>`);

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
          <div class="xl-ribbon-tabs" id="wd-ribbon-tabs" style="gap: 18px; font-size: 18px;">${tabsHtml}</div>

          <!-- Word Ribbon: Home Toolbar -->
          <div class="xl-ribbon-bar" id="wd-ribbon-home" style="display: ${activeTabName === 'View' ? 'none' : 'flex'};">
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

          <!-- Word Ribbon: View Toolbar (Authentic Microsoft Word View -> Show -> Ruler!) -->
          <div class="xl-ribbon-bar" id="wd-ribbon-view" style="display: ${activeTabName === 'View' ? 'flex' : 'none'};">
            <div class="xl-rib-group">
              <div class="xl-rib-controls">
                <div class="xl-btn-big"><span style="font-size:24px">📖</span><span>Read<br>Mode</span></div>
                <div class="xl-btn-big" style="background:#EFF6FF; outline:1.5px solid #93C5FD; color:#185ABD;"><span style="font-size:24px">📄</span><span>Print<br>Layout</span></div>
                <div class="xl-btn-big"><span style="font-size:24px">🌐</span><span>Web<br>Layout</span></div>
              </div>
              <div class="xl-rib-label">Views</div>
            </div>
            <div class="xl-rib-group" id="wd-group-show" style="min-width: 242px;">
              <div class="xl-rib-controls" style="flex-direction:column; align-items:flex-start; gap:5px; padding-left:4px;">
                <div id="wd-chk-ruler" style="display:flex; align-items:center; gap:9px; padding:3px 10px 3px 6px; border-radius:6px; font-size:16px; font-weight:700; color:#1B1A19;">
                  <span id="wd-chk-ruler-box" style="width:18px; height:18px; border-radius:3px; border:2px solid #605E5C; background:#FFFFFF; display:inline-flex; align-items:center; justify-content:center; font-size:13px; font-weight:900; color:#FFFFFF;"></span>
                  <span>Ruler</span>
                </div>
                <div style="display:flex; align-items:center; gap:9px; padding:1px 6px; font-size:15px; font-weight:600; color:#605E5C;">
                  <span style="width:18px; height:18px; border-radius:3px; border:1.5px solid #8A8886; background:#FFFFFF; display:inline-block;"></span>
                  <span>Gridlines</span>
                </div>
                <div style="display:flex; align-items:center; gap:9px; padding:1px 6px; font-size:15px; font-weight:600; color:#605E5C;">
                  <span style="width:18px; height:18px; border-radius:3px; border:1.5px solid #8A8886; background:#FFFFFF; display:inline-block;"></span>
                  <span>Navigation Pane</span>
                </div>
              </div>
              <div class="xl-rib-label">Show</div>
            </div>
            <div class="xl-rib-group">
              <div class="xl-rib-controls">
                <div class="xl-btn-big"><span style="font-size:24px">🔍</span><span>Zoom</span></div>
                <div class="xl-btn-big"><span style="font-size:22px; font-weight:900; color:#185ABD;">100%</span><span>100%</span></div>
                <div class="xl-btn-big"><span style="font-size:24px">📑</span><span>One<br>Page</span></div>
              </div>
              <div class="xl-rib-label">Zoom</div>
            </div>
          </div>

          <!-- Authentic Horizontal Ruler with Tab Selector & Tab Stop -->
          <div class="wd-ruler-wrap" id="wd-ruler-wrap" style="display: ${rulerVisible ? 'flex' : 'none'};">
            <div id="wd-tab-selector" title="Left Tab" style="position:absolute; left:14px; top:8px; width:28px; height:28px; background:#FFFFFF; border:1px solid #B3B0AD; border-radius:3px; display:flex; align-items:center; justify-content:center;">
              <span style="width:10px; height:10px; border-left:3px solid #1B1A19; border-bottom:3px solid #1B1A19; display:block;"></span>
            </div>
            <div class="wd-ruler-bar" id="wd-ruler-bar">
              <div class="wd-ruler-margin-l"></div>
              <div class="wd-ruler-margin-r"></div>
              <div class="wd-ruler-ticks" id="wd-ruler-ticks">${rulerNums.join('')}</div>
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

    const elRibbonHome = document.getElementById('wd-ribbon-home');
    const elRibbonView = document.getElementById('wd-ribbon-view');
    const elRulerWrap = document.getElementById('wd-ruler-wrap');
    const elChkRuler = document.getElementById('wd-chk-ruler');
    const elChkRulerBox = document.getElementById('wd-chk-ruler-box');
    const elTabStop = document.getElementById('wd-tab-stop-1');
    const elGuideLine = document.getElementById('wd-guide-line');
    const elTabs = Array.from(document.querySelectorAll('#wd-ribbon-tabs .xl-tab-item'));

    function setActiveTab(tabName) {
      elTabs.forEach((el) => {
        el.classList.toggle('active', el.dataset.tab === tabName);
      });
      const isView = tabName === 'View';
      elRibbonHome.style.display = isView ? 'none' : 'flex';
      elRibbonView.style.display = isView ? 'flex' : 'none';
    }

    function setRulerCheckbox(checked, lit = false) {
      elChkRulerBox.style.background = checked ? '#185ABD' : '#FFFFFF';
      elChkRulerBox.style.borderColor = checked ? '#185ABD' : '#605E5C';
      elChkRulerBox.textContent = checked ? '✓' : '';
      elChkRuler.style.background = lit ? '#DBEAFE' : 'transparent';
      elChkRuler.style.outline = lit ? '2px solid #185ABD' : 'none';
    }

    function setRulerVisible(visible, progress = 1) {
      if (!visible) {
        elRulerWrap.style.display = 'none';
        elRulerWrap.style.height = '0px';
        elRulerWrap.style.opacity = '0';
        return;
      }
      elRulerWrap.style.display = 'flex';
      elRulerWrap.style.height = `${(44 * progress).toFixed(1)}px`;
      elRulerWrap.style.opacity = `${Math.min(1, progress * 1.2).toFixed(3)}`;
    }

    function setTabStop({ visible = false, leftPx = 335, lit = false, showGuide = false } = {}) {
      elTabStop.style.opacity = visible ? '1' : '0';
      elTabStop.style.left = `${leftPx}px`;
      elTabStop.classList.toggle('lit', Boolean(lit));
      elGuideLine.style.opacity = showGuide ? '0.85' : '0';
      elGuideLine.style.left = `${leftPx}px`;
    }

    function getTabCenter(tabName) {
      const el = elTabs.find((t) => t.dataset.tab === tabName);
      if (!el) return { cx: 800, cy: 84 };
      const r = el.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    }

    function getRulerCheckboxCenter() {
      // Measure while View ribbon is temporarily visible if needed
      const prevHome = elRibbonHome.style.display;
      const prevView = elRibbonView.style.display;
      elRibbonHome.style.display = 'none';
      elRibbonView.style.display = 'flex';
      const r = elChkRulerBox.getBoundingClientRect();
      elRibbonHome.style.display = prevHome;
      elRibbonView.style.display = prevView;
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    }

    // Ruler bar is 960px wide centered in 1080px -> left = 60px; margin-l = 56px; margin-r = 56px -> ticks span 848px
    // 14 ticks spaced across 848px: tick i (1..14) sits at leftPx inside .wd-ruler-bar:
    function getCmLeftPx(cm = 5) {
      // Exact linear mapping matching flex space-between across 1..14 inside 56..904px
      const t = (cm - 1) / 13;
      return Math.round(62 + t * (848 - 12));
    }

    // Ruler canvas Y = 62 + 44 + 112 + 22 = 240; Ruler bar left = (1080 - 960)/2 = 60px
    function getRulerPoint(leftPx = 335) {
      return { cx: 60 + leftPx, cy: 240 };
    }

    return {
      setActiveTab,
      setRulerCheckbox,
      setRulerVisible,
      setTabStop,
      getTabCenter,
      getRulerCheckboxCenter,
      getCmLeftPx,
      getRulerPoint,
      pageEl: document.getElementById('wd-page'),
    };
  }

  global.OfficeWord = { mountWord };
})(window);
