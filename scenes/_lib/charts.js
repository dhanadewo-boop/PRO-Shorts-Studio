/**
 * PRO-Shorts-Studio — Deterministic SVG Chart Primitives (scenes/_lib/charts.js)
 * Pure frame-exact SVG rendering driven by time `t` (zero requestAnimationFrame, zero external deps).
 */
(function initStudioCharts(global) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  function prog(t, start, end) {
    if (end <= start) return t >= start ? 1 : 0;
    const x = (t - start) / (end - start);
    return x < 0 ? 0 : x > 1 ? 1 : x;
  }

  function easeOutCubic(x) {
    return 1 - Math.pow(1 - x, 3);
  }

  /**
   * Renders an animated vertical bar chart into an <svg> element.
   * items: [{ label, value, color?, highlight? }]
   */
  function renderBarChart(svg, items, t, start, end, opts = {}) {
    if (!svg || !items?.length) return;
    const width = opts.width || 720;
    const height = opts.height || 260;
    const padX = opts.padX ?? 24;
    const padTop = opts.padTop ?? 32;
    const padBottom = opts.padBottom ?? 38;
    const maxVal = opts.maxVal || Math.max(...items.map((d) => Number(d.value) || 0), 1);

    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.innerHTML = '';

    const chartW = width - padX * 2;
    const chartH = height - padTop - padBottom;
    const gap = opts.gap ?? 18;
    const barW = Math.max(18, (chartW - gap * (items.length - 1)) / items.length);

    // Subtle baseline
    svg.appendChild(
      svgEl('line', {
        x1: padX,
        y1: padTop + chartH,
        x2: width - padX,
        y2: padTop + chartH,
        stroke: 'rgba(148,163,184,0.25)',
        'stroke-width': 2,
      })
    );

    items.forEach((item, idx) => {
      const stagger = idx * (opts.stagger ?? 0.08);
      const p = easeOutCubic(prog(t, start + stagger, end + stagger));
      const h = Math.max(2, (Number(item.value || 0) / maxVal) * chartH * p);
      const x = padX + idx * (barW + gap);
      const y = padTop + chartH - h;
      const fill = item.color || (item.highlight ? '#4ade80' : '#38bdf8');

      svg.appendChild(
        svgEl('rect', {
          x: x.toFixed(1),
          y: y.toFixed(1),
          width: barW.toFixed(1),
          height: h.toFixed(1),
          rx: 10,
          fill,
          opacity: item.highlight === false ? 0.65 : 0.95,
        })
      );

      if (opts.showValues !== false && p > 0.15) {
        const valText = svgEl('text', {
          x: (x + barW / 2).toFixed(1),
          y: Math.max(18, y - 10).toFixed(1),
          'text-anchor': 'middle',
          fill: '#f8fafc',
          'font-size': 15,
          'font-weight': 800,
          'font-family': 'JetBrains Mono, Consolas, monospace',
          opacity: p.toFixed(2),
        });
        const shown = Math.round(Number(item.value || 0) * p);
        valText.textContent = opts.formatValue ? opts.formatValue(shown, item) : String(shown);
        svg.appendChild(valText);
      }

      const lbl = svgEl('text', {
        x: (x + barW / 2).toFixed(1),
        y: (padTop + chartH + 26).toFixed(1),
        'text-anchor': 'middle',
        fill: '#94a3b8',
        'font-size': 14,
        'font-weight': 700,
        'font-family': 'Inter, Segoe UI, sans-serif',
      });
      lbl.textContent = item.label || '';
      svg.appendChild(lbl);
    });
  }

  /**
   * Renders a smooth progressive SVG line + area chart.
   * values: number[]
   */
  function renderLineChart(svg, values, t, start, end, opts = {}) {
    if (!svg || !values || values.length < 2) return;
    const width = opts.width || 720;
    const height = opts.height || 240;
    const padX = opts.padX ?? 22;
    const padY = opts.padY ?? 24;
    const color = opts.color || '#4ade80';
    const maxV = opts.maxVal || Math.max(...values, 1);
    const minV = opts.minVal ?? Math.min(...values, 0);
    const span = Math.max(1, maxV - minV);

    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.innerHTML = '';

    const pts = values.map((v, i) => ({
      x: padX + (i / (values.length - 1)) * (width - padX * 2),
      y: height - padY - ((v - minV) / span) * (height - padY * 2),
    }));

    const p = easeOutCubic(prog(t, start, end));
    const dLine = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
    const clipId = `lc_${opts.id || 'main'}`;

    const defs = svgEl('defs');
    const cp = svgEl('clipPath', { id: clipId });
    cp.appendChild(svgEl('rect', { x: 0, y: 0, width: (width * p).toFixed(1), height }));
    defs.appendChild(cp);
    svg.appendChild(defs);

    const g = svgEl('g', { 'clip-path': `url(#${clipId})` });
    const dArea = `${dLine} L${pts[pts.length - 1].x.toFixed(1)},${height - padY} L${pts[0].x.toFixed(1)},${height - padY} Z`;
    g.appendChild(svgEl('path', { d: dArea, fill: color, opacity: 0.16 }));
    g.appendChild(
      svgEl('path', {
        d: dLine,
        fill: 'none',
        stroke: color,
        'stroke-width': opts.strokeWidth || 4.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      })
    );
    pts.forEach((pt) => {
      g.appendChild(svgEl('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 5.5, fill: '#0b141a', stroke: color, 'stroke-width': 3 }));
    });
    svg.appendChild(g);
  }

  /**
   * Renders a circular progress / credit-limit gauge (0..100%).
   */
  function renderGauge(svg, pctTarget, t, start, end, opts = {}) {
    if (!svg) return;
    const size = opts.size || 200;
    const stroke = opts.stroke || 16;
    const r = (size - stroke) / 2;
    const cx = size / 2;
    const cy = size / 2;
    const circ = 2 * Math.PI * r;
    const p = easeOutCubic(prog(t, start, end));
    const curPct = Math.max(0, Math.min(100, Number(pctTarget || 0) * p));
    const color = opts.color || (curPct >= 90 ? '#f87171' : curPct >= 75 ? '#fbbf24' : '#4ade80');

    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.innerHTML = '';

    svg.appendChild(
      svgEl('circle', {
        cx,
        cy,
        r,
        fill: 'none',
        stroke: 'rgba(148,163,184,0.18)',
        'stroke-width': stroke,
      })
    );
    svg.appendChild(
      svgEl('circle', {
        cx,
        cy,
        r,
        fill: 'none',
        stroke: color,
        'stroke-width': stroke,
        'stroke-linecap': 'round',
        'stroke-dasharray': circ.toFixed(2),
        'stroke-dashoffset': (circ * (1 - curPct / 100)).toFixed(2),
        transform: `rotate(-90 ${cx} ${cy})`,
      })
    );
    const label = svgEl('text', {
      x: cx,
      y: cy + 12,
      'text-anchor': 'middle',
      fill: color,
      'font-size': Math.round(size * 0.22),
      'font-weight': 800,
      'font-family': 'JetBrains Mono, Consolas, monospace',
    });
    label.textContent = `${Math.round(curPct)}%`;
    svg.appendChild(label);
  }

  global.StudioCharts = { renderBarChart, renderLineChart, renderGauge };
})(window);
