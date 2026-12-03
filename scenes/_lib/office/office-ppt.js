/**
 * PRO-Shorts-Studio — Full-Screen 9:16 PowerPoint Builder (scenes/_lib/office/office-ppt.js)
 *
 * Mounts an authentic, edge-to-edge 1080x1920 Microsoft PowerPoint workspace inside `#office-camera`,
 * complete with Orange-Red Ribbon, Slide Thumbnail Strip, crisp 16:9 Slide Canvas with Smart Guides
 * & Selection Handles, Pointer Cursor, Status Bar, and Safe-Zone Instruction Step Banner.
 */
(function initOfficePpt(global) {
  'use strict';

  const POINTER_SVG = `
    <svg viewBox="0 0 44 44" width="44" height="44" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 6 L10 34 L17.5 27 L23 38 L28 35.5 L22.5 24.5 L33 24.5 Z"
            fill="#FFFFFF" stroke="#1B1A19" stroke-width="3" stroke-linejoin="round" />
    </svg>
  `;

  function mountPpt(stageEl, {
    filename = 'Laporan_Bulanan_OnePiece.pptx',
    avatar = 'DH',
    watermark = 'Tutor by Dhana',
    activeTabName = 'Home',
    activeSlide = 2,
    slideHtml = '',
  } = {}) {
    const root = typeof stageEl === 'string' ? document.querySelector(stageEl) : stageEl;
    if (!root) throw new Error('mountPpt: stage container not found');

    const tabs = ['File', 'Home', 'Insert', 'Design', 'Transitions', 'Animations', 'Slide Show', 'View'];
    const tabsHtml = tabs
      .map((name) => `<div class="xl-tab-item${name === activeTabName ? ' active' : ''}">${name}</div>`)
      .join('');

    const thumbs = [
      { n: 1, title: 'Cover Laporan', accent: '#12355B' },
      { n: 2, title: 'Ringkasan KPI', accent: '#C43E1C' },
      { n: 3, title: 'Grafik Omset',  accent: '#107C41' },
      { n: 4, title: 'Target Bulan',  accent: '#2563EB' },
    ];
    const thumbsHtml = thumbs
      .map(
        (th) => `
        <div class="ppt-thumb${th.n === activeSlide ? ' active' : ''}">
          <div class="ppt-thumb-num">${th.n}</div>
          <div style="height:10px; width:72%; border-radius:4px; background:${th.accent};"></div>
          <div style="font-size:14px; font-weight:800; color:#334155;">${th.title}</div>
          <div style="display:flex; gap:6px;">
            <div style="flex:1; height:18px; border-radius:4px; background:#E2E8F0;"></div>
            <div style="flex:1; height:18px; border-radius:4px; background:#E2E8F0;"></div>
          </div>
        </div>`
      )
      .join('');

    root.innerHTML = `
      <div id="office-camera">
        <div class="xl-app ppt-app" data-qa-ignore="1">
          <!-- Title Bar -->
          <div class="xl-titlebar">
            <div class="xl-tb-left">
              <div class="xl-app-icon">P</div>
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

          <!-- PowerPoint Ribbon Toolbar -->
          <div class="xl-ribbon-bar">
            <div class="xl-rib-group">
              <div class="xl-rib-controls">
                <div class="xl-btn-big"><span style="font-size:24px">🖼️</span><span>New<br/>Slide</span></div>
                <div class="xl-btn-big"><span style="font-size:24px">🗂️</span><span>Layout</span></div>
              </div>
              <div class="xl-rib-label">Slides</div>
            </div>
            <div class="xl-rib-group">
              <div class="xl-rib-controls" style="flex-direction:column; align-items:flex-start; gap:6px;">
                <div style="display:flex; gap:6px;">
                  <span class="xl-btn-chip" style="width:146px; justify-content:space-between;">Segoe UI <small>▾</small></span>
                  <span class="xl-btn-chip" style="width:52px;">24</span>
                </div>
                <div style="display:flex; gap:6px;">
                  <span class="xl-btn-icon"><b>B</b></span>
                  <span class="xl-btn-icon"><i>I</i></span>
                  <span class="xl-btn-icon"><u>U</u></span>
                  <span class="xl-btn-icon"><b>S</b></span>
                  <span class="xl-btn-icon" style="border-bottom:4px solid #C43E1C;">A</span>
                </div>
              </div>
              <div class="xl-rib-label">Font</div>
            </div>
            <div class="xl-rib-group">
              <div class="xl-rib-controls">
                <div class="xl-btn-big" id="ppt-btn-arrange">
                  <span style="font-size:25px">📐</span>
                  <span>Arrange<br/>&amp; Align ▾</span>
                </div>
                <div class="xl-btn-big" id="ppt-btn-morph">
                  <span style="font-size:25px">✨</span>
                  <span>Morph<br/>Transition</span>
                </div>
              </div>
              <div class="xl-rib-label">Drawing &amp; Align</div>
            </div>
          </div>

          <!-- Top Horizontal Slide Thumbnail Strip -->
          <div class="ppt-strip">${thumbsHtml}</div>

          <!-- Main 16:9 Slide Canvas Workspace -->
          <div class="ppt-workspace">
            <div class="ppt-slide-canvas" id="ppt-slide-canvas">
              <div class="ppt-smart-guide-h" id="ppt-guide-h" style="top: 170px;"></div>
              ${slideHtml}
            </div>
          </div>

          <!-- Status Bar -->
          <div class="xl-status-bar">
            <span>Slide ${activeSlide} of 4 &nbsp;·&nbsp; Indonesian &nbsp;·&nbsp; Accessibility: Good to go</span>
            <span>Notes &nbsp;·&nbsp; ⊞ &nbsp; 📺 &nbsp; ───●─── &nbsp; 100%</span>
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

    const elGuideH = document.getElementById('ppt-guide-h');
    const elBtnArrange = document.getElementById('ppt-btn-arrange');
    const pptAppEl = root.querySelector('.ppt-app');
    const menus = global.OfficeMenus ? global.OfficeMenus.mountMenuSystem(pptAppEl) : null;

    function setSmartGuideH(visible, topPx = 170) {
      elGuideH.style.opacity = visible ? '0.9' : '0';
      elGuideH.style.top = `${topPx}px`;
    }

    function setArrangeLit(lit) {
      if (elBtnArrange) elBtnArrange.classList.toggle('lit', Boolean(lit));
    }

    function getArrangeCenter() {
      const r = elBtnArrange.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    }

    return {
      setSmartGuideH,
      setArrangeLit,
      getArrangeCenter,
      menus,
      canvasEl: document.getElementById('ppt-slide-canvas'),
    };
  }

  global.OfficePpt = { mountPpt };
})(window);
