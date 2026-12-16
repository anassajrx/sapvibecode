/* Draws a parsed iFlow model as SVG in the style of the SAP CPI designer. */
(function () {
  const CATS = {
    event:     { color: '#2b7d2b', bg: '#eaf6ea', label: 'Events' },
    end:       { color: '#bb0000', bg: '#fdecec', label: 'End events' },
    error:     { color: '#bb0000', bg: '#fdecec', label: 'Error handling' },
    transform: { color: '#0a6ed1', bg: '#eaf3fc', label: 'Transformation' },
    script:    { color: '#d0620a', bg: '#fdf1e6', label: 'Scripts' },
    mapping:   { color: '#7a3fc7', bg: '#f3ecfb', label: 'Mappings' },
    routing:   { color: '#b26b00', bg: '#fff5e0', label: 'Routing' },
    call:      { color: '#18794e', bg: '#e7f5ee', label: 'External calls' },
    process:   { color: '#c0306a', bg: '#fcebf2', label: 'Process calls' },
    persist:   { color: '#5b6b7c', bg: '#eef1f4', label: 'Persistence' },
    unknown:   { color: '#6a6d70', bg: '#f2f2f2', label: 'Other' },
  };

  const TYPES = {
    start: { cat: 'event' }, timerStart: { cat: 'event', icon: 'clock' }, messageStart: { cat: 'event', icon: 'mail' },
    errorStart: { cat: 'error', icon: 'bolt' }, timerEvent: { cat: 'event', icon: 'clock' }, intermediateEvent: { cat: 'event' },
    end: { cat: 'end' }, messageEnd: { cat: 'end', icon: 'mailFill' }, errorEnd: { cat: 'end', icon: 'bolt' },
    terminateEnd: { cat: 'end', icon: 'dot' }, escalationEnd: { cat: 'end', icon: 'up' },
    contentModifier: { cat: 'transform', icon: 'pencil' }, converter: { cat: 'transform', icon: 'convert' },
    xmlModifier: { cat: 'transform', icon: 'tag' }, encoder: { cat: 'transform', icon: 'lock' },
    groovy: { cat: 'script', icon: 'script' }, javascript: { cat: 'script', icon: 'script' },
    xslt: { cat: 'mapping', icon: 'map' }, messageMapping: { cat: 'mapping', icon: 'map' },
    router: { cat: 'routing' }, multicast: { cat: 'routing' }, join: { cat: 'routing' },
    splitter: { cat: 'routing', icon: 'split' }, gather: { cat: 'routing', icon: 'merge' }, filter: { cat: 'routing', icon: 'filter' },
    requestReply: { cat: 'call', icon: 'swap' }, send: { cat: 'call', icon: 'send' }, contentEnricher: { cat: 'call', icon: 'plus' },
    processCall: { cat: 'process', icon: 'call' }, loopingProcessCall: { cat: 'process', icon: 'call' },
    writeVariables: { cat: 'persist', icon: 'db' }, datastore: { cat: 'persist', icon: 'db' },
    exceptionSubprocess: { cat: 'error' }, unknown: { cat: 'unknown', icon: 'gear' },
  };

  const ICONS = {
    pencil: 'M3 13l1-4 7-7 3 3-7 7-4 1z M10 3l3 3',
    script: 'M6 2.5c-2 0-2 1-2 2V6c0 1-1 2-2 2 1 0 2 1 2 2v1.5c0 1 0 2 2 2 M10 2.5c2 0 2 1 2 2V6c0 1 1 2 2 2-1 0-2 1-2 2v1.5c0 1 0 2-2 2',
    map: 'M1.5 3.5h4 M1.5 8h4 M1.5 12.5h4 M10.5 3.5h4 M10.5 8h4 M10.5 12.5h4 M5.5 3.5l5 4.5 M5.5 8l5 4.5',
    convert: 'M2 5.5h11 M10 2.5l3 3-3 3 M14 10.5H3 M6 7.5l-3 3 3 3',
    tag: 'M5 4L1.5 8 5 12 M11 4l3.5 4-3.5 4 M9.5 2.5l-3 11',
    lock: 'M4 7h8v7H4z M5.5 7V5a2.5 2.5 0 0 1 5 0v2',
    filter: 'M2 3h12l-5 6v5l-2-1V9z',
    split: 'M1.5 8h5 M6.5 8l7-5 M6.5 8l7 5 M6.5 8h7',
    merge: 'M2.5 3l7 5-7 5 M2.5 8h7 M9.5 8h4.5',
    swap: 'M2 5.5h11 M10 2.5l3 3-3 3 M14 10.5H3 M6 7.5l-3 3 3 3',
    send: 'M2 8l12-6-4 12-2-5z M8 9l6-7',
    plus: 'M8 3v10 M3 8h10',
    call: 'M2 3h7v10H2z M6 8h8 M11 5l3 3-3 3',
    db: 'M3 4c0-2.3 10-2.3 10 0v8c0 2.3-10 2.3-10 0z M3 4c0 2.3 10 2.3 10 0 M3 8c0 2.3 10 2.3 10 0',
    gear: 'M8 5.2a2.8 2.8 0 1 0 .01 0z M8 1v2.2 M8 12.8V15 M1 8h2.2 M12.8 8H15 M3 3l1.6 1.6 M11.4 11.4L13 13 M13 3l-1.6 1.6 M4.6 11.4L3 13',
    clock: 'M8 2a6 6 0 1 0 .01 0z M8 4.5V8l2.5 1.8',
    mail: 'M2 4h12v8H2z M2 4l6 5 6-5',
    server: 'M3 1.5h10v4H3z M3 6.5h10v4H3z M5 3.5h1.5 M5 8.5h1.5 M2 13.5h12',
    up: 'M8 3v10 M4 7l4-4 4 4',
  };
  const FILLED = { mailFill: 'M2 4h12v8H2z', bolt: 'M9.5 1L3 9.2h4.2L6 15l7-8.4H8.6z', dot: 'M8 3a5 5 0 1 0 .01 0z' };

  const ADAPTER_COLORS = {
    HTTP: '#0a6ed1', HTTPS: '#0a6ed1', HCIOData: '#7a3fc7', OData: '#7a3fc7', ProcessDirect: '#18794e',
    SOAP: '#c0306a', SFTP: '#b26b00', FTP: '#b26b00', IDOC: '#d0620a', Mail: '#00838f', JMS: '#5b6b7c',
    AMQP: '#5b6b7c', AS2: '#795548', SuccessFactors: '#e65100', RFC: '#d0620a', XI: '#8d6e63', JDBC: '#455a64',
  };
  const ADAPTER_NAMES = { HCIOData: 'OData', IDOC: 'IDoc', HCIOData_V4: 'OData V4' };
  const adapterName = a => ADAPTER_NAMES[a] || a.replace(/^sap:/, '');
  const adapterColor = a => ADAPTER_COLORS[a] || ADAPTER_COLORS[adapterName(a)] || '#6a6d70';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f = n => Math.round(n * 10) / 10;

  function icon(name, x, y, size, color) {
    const s = size / 16;
    if (FILLED[name]) {
      return `<path d="${FILLED[name]}" transform="translate(${f(x)},${f(y)}) scale(${s})" fill="${color}" stroke="none"/>` +
        (name === 'mailFill' ? `<path d="M2 4l6 5 6-5" transform="translate(${f(x)},${f(y)}) scale(${s})" fill="none" stroke="#fff" stroke-width="${1.4 / s}"/>` : '');
    }
    if (!ICONS[name]) return '';
    return `<path d="${ICONS[name]}" transform="translate(${f(x)},${f(y)}) scale(${s})" fill="none" stroke="${color}" stroke-width="${1.5 / s}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  function soft(t) { return esc(t).replace(/([_.\-\/])/g, '$1<wbr/>'); }
  function fo(x, y, w, h, html, cls) {
    return `<foreignObject x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"><div xmlns="http://www.w3.org/1999/xhtml" class="${cls}">${html}</div></foreignObject>`;
  }

  /* ---------- geometry ---------- */
  function geomOf(node, shape) {
    if (!shape) return null;
    if (node && /Event$/.test(node.tag)) return { kind: 'circle', cx: shape.x + shape.w / 2, cy: shape.y + shape.h / 2, r: shape.w / 2, ...shape };
    if (node && /Gateway$/.test(node.tag)) return { kind: 'diamond', cx: shape.x + shape.w / 2, cy: shape.y + shape.h / 2, ...shape };
    return { kind: 'rect', ...shape };
  }
  function inside(g, p) {
    if (g.kind === 'circle') return Math.hypot(p.x - g.cx, p.y - g.cy) <= g.r + 0.01;
    if (g.kind === 'diamond') return Math.abs(p.x - g.cx) / (g.w / 2) + Math.abs(p.y - g.cy) / (g.h / 2) <= 1.001;
    return p.x >= g.x - 0.01 && p.x <= g.x + g.w + 0.01 && p.y >= g.y - 0.01 && p.y <= g.y + g.h + 0.01;
  }
  function boundary(g, inPt, outPt) {
    let a = 0, b = 1;
    for (let i = 0; i < 30; i++) {
      const m = (a + b) / 2;
      const p = { x: inPt.x + (outPt.x - inPt.x) * m, y: inPt.y + (outPt.y - inPt.y) * m };
      if (inside(g, p)) a = m; else b = m;
    }
    return { x: inPt.x + (outPt.x - inPt.x) * b, y: inPt.y + (outPt.y - inPt.y) * b };
  }
  function clip(points, gs, gt) {
    const pts = points.map(p => ({ ...p }));
    if (pts.length < 2) return pts;
    if (gs) {
      let i = 0;
      while (i < pts.length - 1 && inside(gs, pts[i + 1])) i++;
      if (i < pts.length - 1 && inside(gs, pts[i])) { const b = boundary(gs, pts[i], pts[i + 1]); pts.splice(0, i + 1, b); }
    }
    if (gt) {
      let j = pts.length - 1;
      while (j > 0 && inside(gt, pts[j - 1])) j--;
      if (j > 0 && inside(gt, pts[j])) { const b = boundary(gt, pts[j], pts[j - 1]); pts.splice(j, pts.length - j, b); }
    }
    return pts;
  }
  function pathLen(pts) { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); return l; }
  function pointAt(pts, d) {
    for (let i = 1; i < pts.length; i++) {
      const sl = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (d <= sl || i === pts.length - 1) {
        const t = sl ? Math.min(1, d / sl) : 0;
        return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t, dx: (pts[i].x - pts[i - 1].x) / (sl || 1), dy: (pts[i].y - pts[i - 1].y) / (sl || 1) };
      }
      d -= sl;
    }
    return { ...pts[0], dx: 1, dy: 0 };
  }
  const d = pts => 'M' + pts.map(p => f(p.x) + ' ' + f(p.y)).join(' L');

  /* ---------- styles embedded in the SVG (so exports keep them) ---------- */
  const STYLE = `
  .pool-body{fill:#fff;stroke:#8396a8;stroke-width:1.2}
  .pool-head{fill:#e9f0f7;stroke:#8396a8;stroke-width:1.2}
  .pool.local .pool-head{fill:#f3edfb}
  .pool-name{font:600 12px "Segoe UI",Arial,sans-serif;fill:#223548}
  .pool-kind{font:italic 10px "Segoe UI",Arial,sans-serif;fill:#6a7b8c}
  .recv .box{fill:#fbfcfd;stroke:#8396a8;stroke-width:1.2}
  .recv-cap{font:10px "Segoe UI",Arial,sans-serif;fill:#6a7b8c;text-anchor:middle}
  .sub .box{fill:rgba(187,0,0,.03);stroke:#c0392b;stroke-dasharray:6 4;stroke-width:1.3}
  .sub-name{font:600 11px "Segoe UI",Arial,sans-serif;fill:#a12a20}
  .node,.recv,.sub,.edge{cursor:pointer}
  .node .box{stroke-width:1.4;transition:stroke-width .12s}
  .node:hover .box,.recv:hover .box{stroke-width:2.6}
  .sel .box{stroke-width:3.2!important;filter:drop-shadow(0 0 6px rgba(10,110,209,.55))}
  .line{fill:none}
  .seq .line{stroke:#32363a;stroke-width:1.4}
  .msg .line{stroke-width:1.7;stroke-dasharray:7 5}
  .edge:hover .line{stroke-width:3}
  .edge.sel .line{stroke-width:3.2}
  .hit{fill:none;stroke:transparent;stroke-width:14}
  .route-lbl{font:600 10.5px "Segoe UI",Arial,sans-serif;fill:#8a5a00;paint-order:stroke;stroke:#fff;stroke-width:4px;stroke-linejoin:round}
  .chip-txt{font:600 10.5px "Segoe UI",Arial,sans-serif;fill:#fff;text-anchor:middle;dominant-baseline:central}
  .badge-txt{font:10px "Segoe UI",Arial,sans-serif;fill:#fff;dominant-baseline:central}
  .loop-mark{font:bold 13px Arial,sans-serif;text-anchor:middle}
  .lbl{width:100%;height:100%;display:flex;align-items:center;justify-content:center;text-align:center;font:11px/1.18 "Segoe UI",Arial,sans-serif;color:#1d2d3e;overflow:hidden;overflow-wrap:anywhere;box-sizing:border-box;padding:0 3px}
  .lbl-below{width:100%;height:100%;text-align:center;font:10.5px/1.15 "Segoe UI",Arial,sans-serif;color:#32363a;overflow:hidden;word-break:break-word;text-shadow:0 0 2px #fff,0 0 2px #fff,0 0 3px #fff}
  .animate .seq .line{stroke-dasharray:9 6;animation:march 0.9s linear infinite}
  .animate .msg .line{animation:march 0.7s linear infinite}
  .animate .node.t-start circle.box,.animate .node.t-timerStart circle.box,.animate .node.t-messageStart circle.box{animation:pulse 1.6s ease-in-out infinite}
  @keyframes march{to{stroke-dashoffset:-15}}
  @keyframes pulse{50%{stroke-width:5}}
  .dimmed .node:not(.hl),.dimmed .edge:not(.hl),.dimmed .recv:not(.hl){opacity:.15}
  .hl .box{stroke-width:3!important}
  `;

  function render(model, ctx) {
    const nodes = model.nodes, shapes = model.shapes;
    const out = { defs: [], pools: [], recv: [], subs: [], edges: [], msg: [], nodes: [] };
    const markerColors = new Set();

    // bounds
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of shapes.values()) { minX = Math.min(minX, s.x); minY = Math.min(minY, s.y); maxX = Math.max(maxX, s.x + s.w); maxY = Math.max(maxY, s.y + s.h + 40); }
    for (const pts of model.edges.values()) for (const p of pts) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
    if (!isFinite(minX)) { minX = minY = 0; maxX = maxY = 100; }
    const M = 60;
    const offset = { x: M - minX, y: M - minY };
    const size = { w: maxX - minX + 2 * M, h: maxY - minY + 2 * M };

    const geom = id => geomOf(nodes.get(id), shapes.get(id));
    const center = id => { const s = shapes.get(id); return s ? { x: s.x + s.w / 2, y: s.y + s.h / 2 } : null; };

    // pools & receivers
    for (const p of model.participants) {
      const s = shapes.get(p.id);
      if (!s) continue;
      if (p.processRef) {
        const proc = model.processById.get(p.processRef);
        const local = proc && proc.kind === 'local';
        const maxChars = Math.max(4, Math.floor((s.h - 12) / 7));
        let name = p.name.trim() || (proc && proc.name.trim()) || p.id;
        if (name.length > maxChars) name = name.slice(0, maxChars - 1) + '…';
        out.pools.push(`<g class="pool ${local ? 'local' : 'main'}" data-pool="${esc(p.processRef)}">
          <rect class="pool-body" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}"/>
          <rect class="pool-head" x="${s.x}" y="${s.y}" width="28" height="${s.h}"/>
          <text class="pool-name" transform="translate(${s.x + 18},${s.y + s.h / 2}) rotate(-90)" text-anchor="middle">${esc(name)}</text>
          <text class="pool-kind" x="${s.x + 36}" y="${s.y + 14}">${local ? 'Local Integration Process' : 'Integration Process'}</text>
        </g>`);
      } else {
        const sender = /Sender/i.test(p.iflType);
        out.recv.push(`<g class="recv" data-id="${esc(p.id)}" data-kind="participant">
          <title>${esc((sender ? 'Sender: ' : 'Receiver: ') + p.name)}</title>
          <rect class="box" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="6"/>
          <text class="recv-cap" x="${s.x + s.w / 2}" y="${s.y + 15}">${sender ? 'Sender' : 'Receiver'}</text>
          ${icon('server', s.x + s.w / 2 - 15, s.y + 24, 30, sender ? '#2b7d2b' : '#0a6ed1')}
          ${fo(s.x + 3, s.y + 60, s.w - 6, s.h - 64, `<b>${soft(p.name)}</b>`, 'lbl')}
        </g>`);
      }
    }

    // nodes
    for (const n of nodes.values()) {
      const s = shapes.get(n.id);
      if (!s) continue;
      const t = TYPES[n.type] || TYPES.unknown;
      const c = CATS[t.cat];
      const title = `<title>${esc(n.typeLabel + (n.name.trim() ? ': ' + n.name.trim() : ''))}</title>`;
      const attrs = `class="node t-${n.type}" data-id="${esc(n.id)}" data-kind="node"`;
      if (n.tag === 'subProcess') {
        out.subs.push(`<g class="sub" data-id="${esc(n.id)}" data-kind="node">${title}
          <rect class="box" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="10"/>
          ${icon('bolt', s.x + 8, s.y + 6, 13, '#bb0000')}
          <text class="sub-name" x="${s.x + 25}" y="${s.y + 17}">${esc(n.name.trim() || n.typeLabel)}</text></g>`);
      } else if (/Event$/.test(n.tag)) {
        const r = s.w / 2, cx = s.x + r, cy = s.y + s.h / 2;
        const isEnd = n.tag === 'endEvent';
        const sw = isEnd ? 3.4 : 1.8;
        const ic = t.icon ? icon(t.icon, cx - r * 0.55, cy - r * 0.55, r * 1.1, c.color) : '';
        out.nodes.push(`<g ${attrs}>${title}
          <circle class="box" cx="${cx}" cy="${cy}" r="${r - sw / 2}" fill="${c.bg}" stroke="${c.color}" style="stroke-width:${sw}"/>${ic}
          ${n.name.trim() ? fo(cx - 70, s.y + s.h + 3, 140, 30, esc(n.name.trim()), 'lbl-below') : ''}</g>`);
      } else if (/Gateway$/.test(n.tag)) {
        const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
        const inner = n.type === 'router'
          ? `<path d="M${cx - 7} ${cy - 7}L${cx + 7} ${cy + 7}M${cx + 7} ${cy - 7}L${cx - 7} ${cy + 7}" stroke="${c.color}" stroke-width="2.6" stroke-linecap="round"/>`
          : `<path d="M${cx} ${cy - 9}V${cy + 9}M${cx - 9} ${cy}H${cx + 9}" stroke="${c.color}" stroke-width="2.6" stroke-linecap="round"/>`;
        out.nodes.push(`<g ${attrs}>${title}
          <path class="box" d="M${cx} ${s.y}L${s.x + s.w} ${cy}L${cx} ${s.y + s.h}L${s.x} ${cy}Z" fill="${c.bg}" stroke="${c.color}"/>${inner}
          ${n.name.trim() ? fo(cx - 70, s.y + s.h + 3, 140, 30, esc(n.name.trim()), 'lbl-below') : ''}</g>`);
      } else {
        let badge = '';
        const badgeText = ctx.badgeFor(n);
        if (badgeText) {
          const w = Math.min(Math.max(s.w, 60) + 40, badgeText.length * 5.9 + 22);
          const bx = s.x + s.w / 2 - w / 2, by = s.y + s.h + 3;
          badge = `<g class="badge"><rect x="${f(bx)}" y="${by}" width="${f(w)}" height="15" rx="7.5" fill="${c.color}"/>
            <text class="badge-txt" x="${f(bx + 8)}" y="${by + 7.5}">${esc(badgeText.length * 5.9 + 22 > w ? badgeText.slice(0, Math.floor((w - 22) / 5.9)) + '…' : badgeText)}</text></g>`;
        }
        const loopMark = n.type === 'loopingProcessCall' || n.loop
          ? `<text class="loop-mark" x="${s.x + s.w / 2}" y="${s.y + s.h - 3}" fill="${c.color}">↻</text>` : '';
        out.nodes.push(`<g ${attrs}>${title}
          <rect class="box" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="7" fill="${c.bg}" stroke="${c.color}"/>
          <rect x="${s.x}" y="${s.y}" width="${s.w}" height="4" rx="2" fill="${c.color}"/>
          ${icon(t.icon || 'gear', s.x + 5, s.y + 7, 14, c.color)}
          ${fo(s.x + 3, s.y + 10, s.w - 6, s.h - (loopMark ? 22 : 12), soft(n.name.trim() || n.typeLabel), 'lbl')}${loopMark}${badge}</g>`);
      }
    }

    // sequence flows
    for (const fl of model.seqFlows) {
      let pts = model.edges.get(fl.id);
      if (!pts || pts.length < 2) { const a = center(fl.source), b = center(fl.target); if (!a || !b) continue; pts = [a, b]; }
      pts = clip(pts, geom(fl.source), geom(fl.target));
      let extra = '';
      const src = nodes.get(fl.source);
      if (src && /Gateway$/.test(src.tag)) {
        if (fl.name) {
          const p = pointAt(pts, Math.min(28, pathLen(pts) / 2));
          const horiz = Math.abs(p.dx) >= Math.abs(p.dy);
          let txt = fl.name;
          if (horiz) {
            // keep the label within the first straight run so it doesn't run under the next step
            const room = Math.max(24, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) - 10);
            const maxC = Math.max(3, Math.floor(room / 6));
            if (txt.length > maxC) txt = txt.slice(0, maxC - 1) + '…';
          }
          const lx = horiz ? pts[0].x + 4 : p.x + 6;
          extra += `<text class="route-lbl" x="${f(lx)}" y="${f(p.y + (horiz ? -6 : 4))}">${esc(txt)}</text>`;
        }
        if (fl.isDefault) {
          const p = pointAt(pts, 9);
          const nx = -p.dy, ny = p.dx;
          extra += `<path d="M${f(p.x - 5 * nx - 3 * p.dx)} ${f(p.y - 5 * ny - 3 * p.dy)}L${f(p.x + 5 * nx + 3 * p.dx)} ${f(p.y + 5 * ny + 3 * p.dy)}" stroke="#32363a" stroke-width="1.6"/>`;
        }
      }
      out.edges.push(`<g class="edge seq" data-id="${esc(fl.id)}" data-kind="seq" data-src="${esc(fl.source)}" data-tgt="${esc(fl.target)}">
        <title>${esc((fl.name ? 'Route: ' + fl.name : 'Sequence flow') + (fl.condition ? '\nCondition: ' + fl.condition : fl.isDefault ? '\n(default route)' : ''))}</title>
        <path class="hit" d="${d(pts)}"/><path class="line" d="${d(pts)}" marker-end="url(#arr-seq)"/>${extra}</g>`);
    }

    // message flows
    for (const m of model.msgFlows) {
      let pts = model.edges.get(m.id);
      if (!pts || pts.length < 2) { const a = center(m.source), b = center(m.target); if (!a || !b) continue; pts = [a, b]; }
      pts = clip(pts, geom(m.source), geom(m.target));
      const col = adapterColor(m.adapter);
      markerColors.add(col);
      const mid = pointAt(pts, pathLen(pts) / 2);
      const label = adapterName(m.adapter);
      const w = label.length * 6.4 + 16;
      out.msg.push(`<g class="edge msg" data-id="${esc(m.id)}" data-kind="msg" data-src="${esc(m.source)}" data-tgt="${esc(m.target)}">
        <title>${esc(label + ' channel' + (m.name ? ' "' + m.name + '"' : ''))}</title>
        <path class="hit" d="${d(pts)}"/>
        <path class="line" d="${d(pts)}" stroke="${col}" marker-end="url(#arr-${col.slice(1)})" marker-start="url(#dot-${col.slice(1)})"/>
        <rect x="${f(mid.x - w / 2)}" y="${f(mid.y - 9)}" width="${f(w)}" height="18" rx="9" fill="${col}" stroke="#fff" stroke-width="1.5"/>
        <text class="chip-txt" x="${f(mid.x)}" y="${f(mid.y)}">${esc(label)}</text></g>`);
    }

    // markers
    out.defs.push(`<marker id="arr-seq" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M0 0L10 5L0 10z" fill="#32363a"/></marker>`);
    for (const col of markerColors) {
      const k = col.slice(1);
      out.defs.push(`<marker id="arr-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="11" markerHeight="11" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1 1L9 5L1 9" fill="none" stroke="${col}" stroke-width="1.6"/></marker>
        <marker id="dot-${k}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse"><circle cx="5" cy="5" r="3.6" fill="#fff" stroke="${col}" stroke-width="1.6"/></marker>`);
    }

    const content = `<g transform="translate(${f(offset.x)},${f(offset.y)})">
      ${out.pools.join('')}${out.subs.join('')}${out.recv.join('')}${out.edges.join('')}${out.msg.join('')}${out.nodes.join('')}</g>`;
    return { defs: `<style>${STYLE}</style>${out.defs.join('')}`, content, offset, size };
  }

  window.IFlowRenderer = { render, CATS, TYPES, adapterName, adapterColor, esc };
})();
