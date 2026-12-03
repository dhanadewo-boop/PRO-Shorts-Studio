/**
 * PRO-Shorts-Studio — Full-Screen 9:16 Excel Builder (scenes/_lib/office/office-excel.js)
 *
 * Mounts an authentic, edge-to-edge 1080x1920 Microsoft Excel workspace inside `#office-camera`,
 * complete with Ribbon Home, Formula Bar, 24+ row grid, active green selector + fill handle,
 * native modal dialog, sheet tabs (`Latihan | Jawaban | Langkah`), and Excel Cross Cursor.
 */
(function initOfficeExcel(global) {
  'use strict';

  const EXCEL_CROSS_SVG = `
    <svg viewBox="0 0 44 44" width="44" height="44" xmlns="http://www.w3.org/2000/svg">
      <path d="M17 4 H27 V17 H40 V27 H27 V40 H17 V27 H4 V17 H17 Z"
            fill="#FFFFFF" stroke="#1B1A19" stroke-width="3.2" stroke-linejoin="round" />
    </svg>
  `;

  function colLetter(idx) {
    return String.fromCharCode(65 + idx);
  }

  function mountExcel(stageEl, {
    filename = 'Latihan_Admin_OnePiece.xlsx',
    avatar = 'DH',
    watermark = 'Tutor by Dhana',
    colWidths = [300, 140, 160, 160, 160, 110], // sum + 50px rowHdr = 1080px
    rowCount = 26,
    sheetTabs = ['Latihan', 'Jawaban', 'Langkah'],
    activeTab = 0,
    ribbonPreset = 'styles',
  } = {}) {
    const root = typeof stageEl === 'string' ? document.querySelector(stageEl) : stageEl;
    if (!root) throw new Error('mountExcel: stage container not found');

    const colHeaders = colWidths.map((w, i) => `<th id="xl-ch-${i}" style="width:${w}px">${colLetter(i)}</th>`).join('');
    let bodyRows = '';
    for (let r = 1; r <= rowCount; r++) {
      let tds = `<td class="row-hdr" id="xl-rh-${r}">${r}</td>`;
      for (let c = 0; c < colWidths.length; c++) {
        tds += `<td id="xl-c-${c}-${r}"></td>`;
      }
      bodyRows += `<tr id="xl-r-${r}">${tds}</tr>`;
    }

    const tabsHtml = sheetTabs
      .map((name, i) => `<div class="xl-sheet-tab${i === activeTab ? ' active' : ''}">${name}</div>`)
      .join('');

    const rightRibbonGroups = ribbonPreset === 'editing'
      ? `
            <div class="xl-rib-group">
              <div class="xl-rib-controls">
                <div class="xl-btn-big" id="xl-btn-insert">
                  <span style="font-size:24px">➕</span>
                  <span>Insert ▾</span>
                </div>
                <div class="xl-btn-big" id="xl-btn-delete">
                  <span style="font-size:24px; color:#DC2626;">🗑️</span>
                  <span>Delete ▾</span>
                </div>
              </div>
              <div class="xl-rib-label">Cells</div>
            </div>
            <div class="xl-rib-group">
              <div class="xl-rib-controls">
                <div class="xl-btn-big" id="xl-btn-sort">
                  <span style="font-size:24px">⇅</span>
                  <span>Sort &amp;<br/>Filter ▾</span>
                </div>
                <div class="xl-btn-big" id="xl-btn-find">
                  <span style="font-size:24px">🔍</span>
                  <span>Find &amp;<br/>Select ▾</span>
                </div>
              </div>
              <div class="xl-rib-label">Editing</div>
            </div>
      `
      : `
            <div class="xl-rib-group">
              <div class="xl-rib-controls">
                <div class="xl-btn-big" id="xl-btn-cf">
                  <div class="xl-cf-badge">
                    <i style="background:#FCA5A5"></i><i style="background:#86EFAC"></i>
                    <i style="background:#FDE047"></i><i style="background:#93C5FD"></i>
                  </div>
                  <span>Conditional<br/>Formatting</span>
                </div>
                <div class="xl-btn-big">
                  <span style="font-size:24px">📊</span>
                  <span>Format as<br/>Table</span>
                </div>
              </div>
              <div class="xl-rib-label">Styles</div>
            </div>
      `;

    root.innerHTML = `
      <div id="office-camera">
        <div class="xl-app" data-qa-ignore="1">
          <!-- Title Bar -->
          <div class="xl-titlebar">
            <div class="xl-tb-left">
              <div class="xl-app-icon">X</div>
              <div class="xl-autosave">AutoSave <span class="xl-toggle"></span></div>
              <div class="xl-filename">${filename}<span>• Saved</span></div>
            </div>
            <div class="xl-tb-right">
              <div class="xl-search-pill">🔍 Search (Alt + Q)</div>
              <div class="xl-avatar">${avatar}</div>
            </div>
          </div>

          <!-- Ribbon Tabs -->
          <div class="xl-ribbon-tabs">
            <div class="xl-tab-item" id="xl-tab-file">File</div>
            <div class="xl-tab-item active" id="xl-tab-home">Home</div>
            <div class="xl-tab-item" id="xl-tab-insert">Insert</div>
            <div class="xl-tab-item" id="xl-tab-pagelayout">Page Layout</div>
            <div class="xl-tab-item" id="xl-tab-formulas">Formulas</div>
            <div class="xl-tab-item" id="xl-tab-data">Data</div>
            <div class="xl-tab-item" id="xl-tab-review">Review</div>
            <div class="xl-tab-item" id="xl-tab-view">View</div>
          </div>

          <!-- Ribbon Toolbar (supports Home & Data tab switching) -->
          <div class="xl-ribbon-bar" id="xl-ribbon-bar">
            <div class="xl-rib-group">
              <div class="xl-rib-controls">
                <div class="xl-btn-big"><span style="font-size:26px">📋</span><span>Paste</span></div>
              </div>
              <div class="xl-rib-label">Clipboard</div>
            </div>
            <div class="xl-rib-group">
              <div class="xl-rib-controls" style="flex-direction:column; align-items:flex-start; gap:6px;">
                <div style="display:flex; gap:6px;">
                  <span class="xl-btn-chip" style="width:142px; justify-content:space-between;">Calibri <small>▾</small></span>
                  <span class="xl-btn-chip" style="width:54px;">11</span>
                </div>
                <div style="display:flex; gap:6px;">
                  <span class="xl-btn-icon"><b>B</b></span>
                  <span class="xl-btn-icon"><i>I</i></span>
                  <span class="xl-btn-icon"><u>U</u></span>
                  <span class="xl-btn-icon">⊞</span>
                  <span class="xl-btn-icon" style="border-bottom:4px solid #FACC15;">🪣</span>
                  <span class="xl-btn-icon" style="border-bottom:4px solid #DC2626;">A</span>
                </div>
              </div>
              <div class="xl-rib-label">Font</div>
            </div>
            <div class="xl-rib-group">
              <div class="xl-rib-controls" style="flex-direction:column; gap:6px;">
                <div style="display:flex; gap:6px;">
                  <span class="xl-btn-icon">≡</span>
                  <span class="xl-btn-icon">≣</span>
                  <span class="xl-btn-icon">ab↩</span>
                </div>
                <div style="display:flex; gap:6px;">
                  <span class="xl-btn-chip" style="font-size:14px;">Merge &amp; Center</span>
                </div>
              </div>
              <div class="xl-rib-label">Alignment</div>
            </div>
            ${rightRibbonGroups}
          </div>

          <!-- Formula Bar -->
          <div class="xl-formulabar">
            <div class="xl-namebox mono" id="xl-namebox">A1</div>
            <div class="xl-fx-mark">fx</div>
            <div class="xl-fx-input mono" id="xl-fx-input"></div>
          </div>

          <!-- Grid Workspace -->
          <div class="xl-grid-wrap" id="xl-grid-wrap">
            <table class="xl-table">
              <thead>
                <tr>
                  <th style="width:50px"></th>
                  ${colHeaders}
                </tr>
              </thead>
              <tbody>${bodyRows}</tbody>
            </table>
            <div class="xl-active-cell" id="xl-active-cell"></div>
            <div class="xl-selection-box" id="xl-selection-box"></div>
            <div class="xl-dialog" id="xl-dialog">
              <div class="xl-dialog-hdr">
                <span id="xl-dialog-title">Conditional Formatting</span>
                <span>✕</span>
              </div>
              <div class="xl-dialog-body" id="xl-dialog-body"></div>
            </div>
          </div>

          <!-- Bottom Sheet Tabs (Latihan | Jawaban | Langkah) -->
          <div class="xl-sheet-bar">
            <span style="color:#8A8886; font-size:18px; margin-right:8px;">◀ ▶</span>
            ${tabsHtml}
            <span style="margin-left:8px; width:28px; height:28px; border-radius:50%; border:1.5px solid #8A8886; display:inline-flex; align-items:center; justify-content:center; font-weight:700; color:#605E5C;">+</span>
          </div>

          <!-- Status Bar -->
          <div class="xl-status-bar">
            <span>Ready &nbsp;·&nbsp; Accessibility: Good to go</span>
            <span>⊞ &nbsp; ▤ &nbsp; ───●─── &nbsp; 100%</span>
          </div>
        </div>

        <!-- Cursor Layer inside camera so cursor tracks zoomed cells accurately -->
        <div id="office-cursor-layer" data-qa-ignore="1">
          <div id="office-click-ring"></div>
          <div id="office-cursor">${EXCEL_CROSS_SVG}</div>
        </div>
      </div>

      <!-- Instruction Step Banner (OUTSIDE camera zoom — strictly checked by QA safe-zone!) -->
      <div id="office-banner-layer">
        <div id="office-banner-box">
          <div id="office-banner-text"></div>
        </div>
        <div class="office-watermark">${watermark}</div>
      </div>
    `;

    // Precompute column X offsets (grid top offset = 62 + 44 + 112 + 54 = 272px; th height = 38px; td height = 52px)
    const GRID_TOP_Y = 272;
    const TH_H = 38;
    const ROW_H = 52;
    const colLefts = [];
    let accX = 50;
    for (let i = 0; i < colWidths.length; i++) {
      colLefts.push(accX);
      accX += colWidths[i];
    }

    const elNameBox = document.getElementById('xl-namebox');
    const elFxInput = document.getElementById('xl-fx-input');
    const elActiveCell = document.getElementById('xl-active-cell');
    const elSelBox = document.getElementById('xl-selection-box');
    const elDialog = document.getElementById('xl-dialog');
    const elDialogTitle = document.getElementById('xl-dialog-title');
    const elDialogBody = document.getElementById('xl-dialog-body');
    const elBtnCf = document.getElementById('xl-btn-cf');
    const elBtnDelete = document.getElementById('xl-btn-delete');
    const elBtnFind = document.getElementById('xl-btn-find');
    const elRibbonBar = document.getElementById('xl-ribbon-bar');
    const homeRibbonHtml = elRibbonBar ? elRibbonBar.innerHTML : '';
    const dataRibbonHtml = `
      <div class="xl-rib-group">
        <div class="xl-rib-controls">
          <div class="xl-btn-big" id="xl-btn-getdata"><span style="font-size:24px">🗄️</span><span>Get<br/>Data ▾</span></div>
          <div class="xl-btn-big" id="xl-btn-refresh"><span style="font-size:24px">🔄</span><span>Refresh<br/>All</span></div>
        </div>
        <div class="xl-rib-label">Get &amp; Transform</div>
      </div>
      <div class="xl-rib-group">
        <div class="xl-rib-controls">
          <div class="xl-btn-big" id="xl-btn-dsort"><span style="font-size:24px">⇅</span><span>Sort</span></div>
          <div class="xl-btn-big" id="xl-btn-dfilter"><span style="font-size:24px">🔽</span><span>Filter</span></div>
        </div>
        <div class="xl-rib-label">Sort &amp; Filter</div>
      </div>
      <div class="xl-rib-group">
        <div class="xl-rib-controls">
          <div class="xl-btn-big" id="xl-btn-t2c"><span style="font-size:24px">📑</span><span>Text to<br/>Columns</span></div>
          <div class="xl-btn-big" id="xl-btn-flash"><span style="font-size:24px">⚡</span><span>Flash<br/>Fill</span></div>
          <div class="xl-btn-big" id="xl-btn-dedup"><span style="font-size:24px">🧹</span><span>Remove<br/>Duplicates</span></div>
          <div class="xl-btn-big" id="xl-btn-dv">
            <span style="font-size:23px; display:inline-flex; align-items:center; gap:2px;"><b style="color:#107C41;">✓</b><b style="color:#DC2626;">⊘</b></span>
            <span>Data<br/>Validation ▾</span>
          </div>
        </div>
        <div class="xl-rib-label">Data Tools</div>
      </div>
    `;
    let currentRibbonTab = 'Home';

    function setRibbonTab(tabName) {
      const target = String(tabName || 'Home');
      if (target === currentRibbonTab) return;
      currentRibbonTab = target;
      root.querySelectorAll('.xl-tab-item').forEach((el) => {
        el.classList.toggle('active', el.textContent.trim().toLowerCase() === target.toLowerCase());
      });
      if (elRibbonBar) {
        elRibbonBar.innerHTML = target.toLowerCase() === 'data' ? dataRibbonHtml : homeRibbonHtml;
      }
    }

    function getTabCenter(tabName) {
      const id = `xl-tab-${String(tabName || 'home').toLowerCase().replace(/\s+/g, '')}`;
      const el = document.getElementById(id);
      if (!el) return { cx: 430, cy: 84 };
      const r = el.getBoundingClientRect();
      return { cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2) };
    }

    const xlAppEl = root.querySelector('.xl-app');
    const menus = global.OfficeMenus ? global.OfficeMenus.mountMenuSystem(xlAppEl) : null;

    let prevActiveCol = -1;
    let prevActiveRow = -1;

    function getCellRect(colIdx, rowNum) {
      const x = colLefts[colIdx];
      const w = colWidths[colIdx];
      const y = GRID_TOP_Y + TH_H + (rowNum - 1) * ROW_H;
      return { x, y, w, h: ROW_H, cx: x + w / 2, cy: y + ROW_H / 2, handleX: x + w, handleY: y + ROW_H };
    }

    function setCell(colIdx, rowNum, html, { bg = '', color = '', align = '', bold = false, mono = false, size = '', overflow = false } = {}) {
      const el = document.getElementById(`xl-c-${colIdx}-${rowNum}`);
      if (!el) return;
      el.innerHTML = html;
      el.style.background = bg || '#FFFFFF';
      el.style.color = color || '#1B1A19';
      el.style.textAlign = align || 'left';
      el.style.fontWeight = bold ? '800' : '600';
      el.style.fontFamily = mono ? 'var(--font-mono)' : 'var(--font-office)';
      el.style.overflow = overflow ? 'visible' : 'hidden';
      el.style.position = overflow ? 'relative' : 'static';
      el.style.zIndex = overflow ? '18' : 'auto';
      if (size) el.style.fontSize = size;
    }

    function mergeRowBanner(rowNum, html, { bg = '#12355B', color = '#FFFFFF', size = '22px', align = 'center' } = {}) {
      const first = document.getElementById(`xl-c-0-${rowNum}`);
      if (!first) return;
      first.colSpan = colWidths.length;
      for (let c = 1; c < colWidths.length; c++) {
        const extra = document.getElementById(`xl-c-${c}-${rowNum}`);
        if (extra) extra.style.display = 'none';
      }
      setCell(0, rowNum, html, { bg, color, bold: true, align, size });
    }

    function setActiveCell(colIdx, rowNum, formulaText = '', visible = true) {
      if (prevActiveCol >= 0) {
        const oldCh = document.getElementById(`xl-ch-${prevActiveCol}`);
        if (oldCh) oldCh.classList.remove('col-active');
      }
      if (prevActiveRow >= 1) {
        const oldRh = document.getElementById(`xl-rh-${prevActiveRow}`);
        if (oldRh) oldRh.classList.remove('row-active');
      }
      if (!visible) {
        elActiveCell.style.opacity = '0';
        prevActiveCol = -1;
        prevActiveRow = -1;
        return;
      }
      const ch = document.getElementById(`xl-ch-${colIdx}`);
      const rh = document.getElementById(`xl-rh-${rowNum}`);
      if (ch) ch.classList.add('col-active');
      if (rh) rh.classList.add('row-active');
      prevActiveCol = colIdx;
      prevActiveRow = rowNum;

      const r = getCellRect(colIdx, rowNum);
      elActiveCell.style.opacity = '1';
      elActiveCell.style.left = `${r.x}px`;
      elActiveCell.style.top = `${TH_H + (rowNum - 1) * ROW_H}px`;
      elActiveCell.style.width = `${r.w}px`;
      elActiveCell.style.height = `${ROW_H}px`;
      elNameBox.textContent = `${colLetter(colIdx)}${rowNum}`;
      elFxInput.textContent = formulaText;
    }

    function setSelectionRange(c1, r1, c2, r2, visible = true) {
      if (!visible) {
        elSelBox.style.opacity = '0';
        return;
      }
      const minC = Math.min(c1, c2);
      const maxC = Math.max(c1, c2);
      const minR = Math.min(r1, r2);
      const maxR = Math.max(r1, r2);
      const left = colLefts[minC];
      const right = colLefts[maxC] + colWidths[maxC];
      const top = TH_H + (minR - 1) * ROW_H;
      const height = (maxR - minR + 1) * ROW_H;
      elSelBox.style.opacity = '1';
      elSelBox.style.left = `${left}px`;
      elSelBox.style.top = `${top}px`;
      elSelBox.style.width = `${right - left}px`;
      elSelBox.style.height = `${height}px`;
    }

    function showDialog({ visible = false, title = '', bodyHtml = '', opacity = 1 } = {}) {
      if (!visible) {
        elDialog.style.opacity = '0';
        return;
      }
      elDialogTitle.textContent = title;
      elDialogBody.innerHTML = bodyHtml;
      elDialog.style.opacity = String(opacity);
    }

    function setRibbonCfLit(lit) {
      if (elBtnCf) elBtnCf.classList.toggle('lit', Boolean(lit));
    }

    function setRibbonBtnLit(btnId, lit) {
      const el = document.getElementById(btnId);
      if (el) el.classList.toggle('lit', Boolean(lit));
    }

    function getRibbonBtnCenter(btnId) {
      const el = document.getElementById(btnId);
      if (!el) return { cx: 540, cy: 162 };
      const r = el.getBoundingClientRect();
      return { cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2) };
    }

    function getRibbonCfCenter() {
      if (!elBtnCf) return { cx: 540, cy: 162 };
      const r = elBtnCf.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    }

    return {
      colLetter,
      getCellRect,
      setCell,
      mergeRowBanner,
      setActiveCell,
      setSelectionRange,
      showDialog,
      setRibbonCfLit,
      setRibbonBtnLit,
      getRibbonBtnCenter,
      getRibbonCfCenter,
      setRibbonTab,
      getTabCenter,
      menus,
    };
  }

  global.OfficeExcel = { mountExcel };
})(window);
