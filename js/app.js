/* UI: file loading, pan/zoom, selection, details panel, summary, export. */
(function () {
  const { esc, CATS, TYPES, adapterName, adapterColor } = window.IFlowRenderer;
  const $ = s => document.querySelector(s);
  const svg = $('#canvas');
  const viewport = $('#viewport');
  const defs = $('#defs');
  const SECRET = /token|password|passwd|secret|api.?key|private.?key|client.?secret/i;

  const state = { files: {}, iflows: [], current: null, model: null, layout: null, view: { x: 0, y: 0, k: 1 }, params: {}, selected: null, matches: [], matchIdx: -1 };
  const textCache = new Map();
  const text = key => {
    if (!textCache.has(key)) textCache.set(key, new TextDecoder().decode(state.files[key]));
    return textCache.get(key);
  };

  /* ---------- loading ---------- */
  async function handleFileList(list) {
    const files = {};
    for (const file of list) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (ZipReader.isZip(bytes)) {
        try { Object.assign(files, await ZipReader.read(bytes)); }
        catch (e) { return showError(file.name + ': ' + e.message); }
      } else files[file.webkitRelativePath || file.name] = bytes;
    }
    openFiles(files);
  }

  function openFiles(files) {
    state.files = files; textCache.clear();
    state.iflows = Object.keys(files).filter(k => /\.iflw$/i.test(k) ||
      (/\.(xml|bpmn)$/i.test(k) && /BPMN\/20100524\/MODEL/.test(text(k).slice(0, 2000))));
    if (!state.iflows.length) return showError('No iFlow found. Upload an exported iFlow .zip, a package .zip, or the .iflw file itself.');
    const sel = $('#iflowSelect');
    sel.innerHTML = state.iflows.map((k, i) => `<option value="${i}">${esc(k.split('/').pop())}</option>`).join('');
    sel.hidden = state.iflows.length < 2;
    loadIflow(state.iflows[0]);
  }

  const rootOf = path => { const i = path.indexOf('src/main/resources/'); return i >= 0 ? path.slice(0, i) : path.slice(0, path.lastIndexOf('/') + 1); };
  function findFile(rel) {
    const root = rootOf(state.current || '');
    if (state.files[root + rel]) return root + rel;
    const base = rel.split('/').pop();
    return Object.keys(state.files).find(k => k.startsWith(root) && k.endsWith('/' + rel)) ||
      Object.keys(state.files).find(k => k.endsWith('/' + rel) || k === rel) ||
      Object.keys(state.files).find(k => k.startsWith(root) && k.split('/').pop() === base) || null;
  }

  function loadIflow(path) {
    state.current = path;
    let model;
    try { model = IFlowParser.parse(text(path)); } catch (e) { return showError(e.message); }
    state.model = model;
    const pp = findFile('src/main/resources/parameters.prop') || findFile('parameters.prop');
    state.params = pp ? IFlowParser.parseProperties(text(pp)) : {};
    const meta = findFile('metainfo.prop');
    state.description = meta ? (IFlowParser.parseProperties(text(meta)).description || '') : '';
    state.layout = IFlowRenderer.render(model, { badgeFor });
    defs.innerHTML = state.layout.defs;
    viewport.innerHTML = state.layout.content;
    $('#empty').hidden = true;
    $('#app').classList.add('loaded');
    closeDetails();
    renderSummary();
    requestAnimationFrame(fit);
  }

  function badgeFor(n) {
    if (n.type === 'groovy' || n.type === 'javascript') return n.props.script || '';
    if (n.type === 'xslt' || n.type === 'messageMapping') return n.props.mappingname || (n.props.mappinguri || '').split('/').pop();
    if ((n.type === 'processCall' || n.type === 'loopingProcessCall') && state.model) {
      const p = state.model.processById.get(n.props.processId);
      return p ? '→ ' + p.name.trim() : '';
    }
    if (n.type === 'splitter' && n.props.splitExprValue) return n.props.splitExprValue;
    return '';
  }

  function showError(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(showError.t); showError.t = setTimeout(() => { t.hidden = true; }, 7000);
  }

  /* ---------- pan & zoom ---------- */
  function apply() {
    const v = state.view;
    viewport.setAttribute('transform', `translate(${v.x},${v.y}) scale(${v.k})`);
    $('#zoomLbl').textContent = Math.round(v.k * 100) + '%';
  }
  function fit() {
    if (!state.layout) return;
    const r = svg.getBoundingClientRect(), s = state.layout.size;
    const k = Math.min(r.width / s.w, r.height / s.h, 1.4);
    state.view = { k, x: (r.width - s.w * k) / 2, y: (r.height - s.h * k) / 2 };
    apply();
  }
  function zoomToBox(b, maxK = 1.3) {
    const r = svg.getBoundingClientRect(), o = state.layout.offset;
    const k = Math.min(r.width / (b.w + 240), r.height / (b.h + 240), maxK);
    state.view = { k, x: r.width / 2 - (b.x + o.x + b.w / 2) * k, y: r.height / 2 - (b.y + o.y + b.h / 2) * k };
    viewport.style.transition = 'transform .35s'; apply();
    setTimeout(() => { viewport.style.transition = ''; }, 400);
  }
  function zoomBy(f, cx, cy) {
    const r = svg.getBoundingClientRect(), v = state.view;
    if (cx == null) { cx = r.width / 2; cy = r.height / 2; }
    const k = Math.min(4, Math.max(0.03, v.k * f));
    v.x = cx - (cx - v.x) * (k / v.k); v.y = cy - (cy - v.y) * (k / v.k); v.k = k; apply();
  }
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0 && !e.shiftKey && Math.abs(e.deltaX) < 1) zoomBy(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top);
    else { state.view.x -= e.deltaX; state.view.y -= e.deltaY; apply(); }
  }, { passive: false });
  let drag = null;
  svg.addEventListener('pointerdown', e => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, vx: state.view.x, vy: state.view.y, moved: false }; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; svg.classList.add('panning'); }
    if (drag.moved) { state.view.x = drag.vx + dx; state.view.y = drag.vy + dy; apply(); }
  });
  svg.addEventListener('pointerup', e => {
    if (!drag) return;
    const moved = drag.moved; drag = null; svg.classList.remove('panning');
    if (moved) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const g = el && el.closest('[data-id]');
    if (g) select(g.dataset.id, g.dataset.kind); else { closeDetails(); clearHighlight(); }
  });

  /* ---------- selection & details ---------- */
  function markSelected(id) {
    viewport.querySelectorAll('.sel').forEach(n => n.classList.remove('sel'));
    if (id) viewport.querySelectorAll(`[data-id="${CSS.escape(id)}"]`).forEach(n => n.classList.add('sel'));
  }
  function select(id, kind) {
    const m = state.model;
    state.selected = id; markSelected(id);
    let html = '';
    if (kind === 'node') html = nodeDetails(m.nodes.get(id));
    else if (kind === 'msg') html = msgDetails(m.msgFlows.find(f => f.id === id));
    else if (kind === 'seq') html = seqDetails(m.seqFlows.find(f => f.id === id));
    else if (kind === 'participant') html = participantDetails(m.participantById.get(id));
    if (!html) return;
    $('#detailsBody').innerHTML = html;
    $('#app').classList.add('details-open');
    $('#details').scrollTop = 0;
  }
  function closeDetails() { $('#app').classList.remove('details-open'); state.selected = null; markSelected(null); }

  const resolve = v => String(v || '').replace(/\{\{([^}]+)\}\}/g, (all, k) => (k in state.params ? (SECRET.test(k) ? '••••••' : state.params[k]) : all));
  function val(key, v) {
    if (v == null || v === '') return '<span class="muted">(empty)</span>';
    if (SECRET.test(key)) return '<span class="secret">•••••• (hidden)</span>';
    const r = resolve(v);
    const pill = /\{\{[^}]+\}\}/.test(v) ? ` <span class="param" title="Externalized parameter">param</span>` : '';
    return `<code>${esc(v)}</code>${pill}${r !== v ? `<div class="resolved">= ${esc(r)}</div>` : ''}`;
  }
  const kv = rows => `<table class="kv">${rows.filter(Boolean).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('')}</table>`;
  function typeHeader(n, label, cat) {
    const c = CATS[cat] || CATS.unknown;
    return `<div class="d-type" style="--c:${c.color};--bg:${c.bg}">${esc(label)}</div>`;
  }
  function rawProps(p) {
    const keys = Object.keys(p).sort();
    if (!keys.length) return '';
    return `<details class="raw"><summary>All properties (${keys.length})</summary>${kv(keys.map(k => [k, val(k, p[k])]))}</details>`;
  }
  function codeBlock(path, lang) {
    if (!path) return `<p class="muted">The file is not in the uploaded package. Upload the whole iFlow .zip to see the code.</p>`;
    const src = text(path);
    return `<div class="code-head"><span>${esc(path.split('/').slice(-2).join('/'))}</span><button class="btn-xs" data-copy="${esc(path)}">Copy</button></div>
      <pre class="code"><code>${highlight(src, lang)}</code></pre>`;
  }
  function highlight(src, lang) {
    const e = esc(src);
    if (lang === 'xml') return e.replace(/(&lt;\/?)([\w:.-]+)/g, '$1<span class="k">$2</span>').replace(/([\w:-]+)=(&quot;.*?&quot;)/g, '<span class="a">$1</span>=<span class="s">$2</span>');
    const re = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|(&quot;(?:[^&]|&(?!quot;))*?&quot;|&#39;(?:[^&]|&(?!#39;))*?&#39;)|\b(def|import|return|if|else|for|while|new|class|static|void|try|catch|finally|throw|in|null|true|false|as|String|int|boolean)\b/g;
    return e.replace(re, (m, c, s, k) => c ? `<span class="c">${c}</span>` : s ? `<span class="s">${s}</span>` : `<span class="k">${k}</span>`);
  }
  function tableHtml(value, positional) {
    const rows = IFlowParser.parseTable(value);
    if (!rows) return value ? `<code>${esc(value)}</code>` : '<span class="muted">(none)</span>';
    if (!rows.length) return '<span class="muted">(none)</span>';
    if (positional) {
      const head = ['Name', 'Data type', 'Type', 'Value', 'Scope'];
      return `<table class="grid"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((c, i) => `<td>${i === 3 && SECRET.test(r[0].value) ? '••••••' : esc(resolve(c.value))}</td>`).join('')}</tr>`).join('')}</table>`;
    }
    const cols = ['Action', 'Name', 'Type', 'Datatype', 'Value', 'Default'];
    return `<table class="grid"><tr>${cols.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => {
      const g = id => (r.find(c => c.id === id) || {}).value || '';
      return `<tr>${cols.map(h => `<td>${h === 'Value' && SECRET.test(g('Name')) ? '<span class="secret">••••••</span>' : esc(h === 'Value' ? resolve(g(h)) : g(h))}</td>`).join('')}</tr>`;
    }).join('')}</table>`;
  }

  function nodeDetails(n) {
    if (!n) return '';
    const m = state.model, t = TYPES[n.type] || TYPES.unknown, p = n.props;
    const proc = m.processById.get(n.processId);
    let h = `${typeHeader(n, n.typeLabel, t.cat)}<h2>${esc(n.name.trim() || n.typeLabel)}</h2>
      ${kv([['ID', `<code>${esc(n.id)}</code>`], ['Process', proc ? `<a href="#" data-pool="${esc(proc.id)}">${esc(proc.name.trim())}</a>` : '-'],
        n.parentSub ? ['Inside', esc((m.nodes.get(n.parentSub) || {}).name || n.parentSub)] : null,
        n.variant.version ? ['Version', esc(n.variant.version)] : null])}`;
    const sec = (title, body) => `<h3>${title}</h3>${body}`;
    switch (n.type) {
      case 'groovy': case 'javascript':
        h += sec('Script', kv([['File', `<code>${esc(p.script || '')}</code>`], ['Function', esc(p.scriptFunction || 'processData (default)')],
          p.scriptBundleId ? ['Script collection', esc(p.scriptBundleId)] : null]));
        h += codeBlock(p.script ? findFile('src/main/resources/script/' + p.script) : null, 'groovy');
        break;
      case 'xslt': case 'messageMapping': {
        const rel = (p.mappinguri || '').replace(/^dir:\/\/mapping\/\w+\//, '');
        h += sec('Mapping', kv([['Name', esc(p.mappingname || '')], ['Resource', `<code>${esc(rel)}</code>`], ['Output', esc(p.mappingoutputformat || '')]]));
        if (n.type === 'xslt') h += codeBlock(rel ? findFile(rel) : null, 'xml');
        break;
      }
      case 'contentModifier':
        h += sec('Message header', tableHtml(p.headerTable));
        h += sec('Exchange properties', tableHtml(p.propertyTable));
        h += sec('Message body', p.wrapContent ? `<div class="muted small">Type: ${esc(p.bodyType)}</div><pre class="code"><code>${esc(p.wrapContent)}</code></pre>` : '<span class="muted">(unchanged)</span>');
        break;
      case 'writeVariables':
        h += sec('Variables', tableHtml(p.variable, true));
        break;
      case 'router': {
        const outs = m.seqFlows.filter(f => f.source === n.id);
        h += sec('Routes', outs.map(f => `<div class="route ${f.isDefault ? 'def' : ''}"><b>${esc(f.name || f.id)}</b>${f.isDefault ? ' <span class="pill">default</span>' : ''}
          <div class="small muted">${f.isDefault ? 'Taken when no other condition matches' : esc(f.props.expressionType === 'NonXML' ? 'Non-XML (Camel Simple)' : 'XML (XPath)')}</div>
          ${f.condition ? `<code class="block">${esc(f.condition)}</code>` : ''}
          <div class="small">→ ${esc(nameOf(f.target))}</div></div>`).join('') || '<span class="muted">No routes</span>');
        h += kv([['Raise error if no route matches', esc(p.throwException || 'false')]]);
        break;
      }
      case 'processCall': case 'loopingProcessCall': {
        const target = m.processById.get(p.processId);
        h += sec('Calls', target ? `<button class="btn" data-pool="${esc(target.id)}">Show “${esc(target.name.trim())}”</button>` : `<code>${esc(p.processId || '')}</code>`);
        if (n.loop) h += kv([['Loop while', `<code>${esc(n.loop.condition)}</code>`], ['Max iterations', esc(n.loop.max)]]);
        break;
      }
      case 'splitter':
        h += sec('Split', kv([['Expression type', esc(p.exprType || '')], ['Expression', `<code>${esc(p.splitExprValue || '')}</code>`], ['Parallel', esc(p.ParallelProcessing || '')], ['Streaming', esc(p.Streaming || '')]]));
        break;
      case 'requestReply': case 'send': case 'contentEnricher': {
        const ch = m.msgFlows.filter(f => f.source === n.id || f.target === n.id);
        h += sec('Channels', ch.map(channelSummary).join('') || '<span class="muted">No channel connected</span>');
        break;
      }
      case 'timerStart':
        h += sec('Schedule', val('scheduleKey', p.scheduleKey));
        break;
    }
    const ins = m.seqFlows.filter(f => f.target === n.id).map(f => nameOf(f.source));
    const outs = m.seqFlows.filter(f => f.source === n.id).map(f => nameOf(f.target));
    if (ins.length || outs.length) h += sec('Connections', kv([ins.length ? ['From', ins.map(esc).join('<br>')] : null, outs.length ? ['To', outs.map(esc).join('<br>')] : null]));
    return h + rawProps(p);
  }
  function nameOf(id) {
    const m = state.model, n = m.nodes.get(id);
    if (n) return (n.name.trim() || n.typeLabel);
    const p = m.participantById.get(id);
    return p ? p.name : id;
  }
  function addressOf(f) {
    const p = f.props;
    const a = p.address || p.httpAddressWithoutQuery || p.urlPath || p.host || p.path || '';
    return a + (p.httpAddressQuery ? '?' + p.httpAddressQuery : '');
  }
  function channelSummary(f) {
    const col = adapterColor(f.adapter), p = f.props;
    return `<div class="channel" style="--c:${col}"><div><span class="chip">${esc(adapterName(f.adapter))}</span> <b>${esc(f.name)}</b> <span class="muted small">${esc(f.direction)}</span></div>
      ${kv([['Address', val('address', addressOf(f))], p.resourcePath ? ['Resource', `<code>${esc(p.resourcePath)}</code>`] : null,
        p.operation ? ['Operation', esc(p.operation)] : null, p.httpMethod ? ['Method', esc(p.httpMethod)] : null,
        p.queryOptions ? ['Query', `<code>${esc(p.queryOptions)}</code>`] : null,
        p.authenticationMethod ? ['Auth', esc(p.authenticationMethod) + (p.credentialName || p.alias ? ' · ' + esc(resolve(p.credentialName || p.alias)) : '')] : null,
        [f.direction === 'Sender' ? 'Sender' : 'Receiver', esc(nameOf(f.direction === 'Sender' ? f.source : f.target))]])}</div>`;
  }
  function msgDetails(f) {
    if (!f) return '';
    const v = IFlowParser.variant(f.props.cmdVariantUri);
    return `<div class="d-type" style="--c:${adapterColor(f.adapter)};--bg:#fff">${esc(adapterName(f.adapter))} adapter</div><h2>${esc(f.name || f.id)}</h2>
      ${channelSummary(f)}${kv([['Transport', esc(f.props.TransportProtocol || v.tp || '')], ['Message protocol', esc(f.props.MessageProtocol || v.mp || '')], ['Version', esc(v.version || '')]])}
      ${rawProps(f.props)}`;
  }
  function seqDetails(f) {
    if (!f) return '';
    return `<div class="d-type" style="--c:#32363a;--bg:#f2f2f2">${f.name ? 'Route' : 'Sequence flow'}</div><h2>${esc(f.name || 'Sequence flow')}</h2>
      ${kv([['From', esc(nameOf(f.source))], ['To', esc(nameOf(f.target))], f.isDefault ? ['Default route', 'yes'] : null,
        f.condition ? ['Condition', `<code class="block">${esc(f.condition)}</code>`] : null,
        f.props.expressionType ? ['Expression type', esc(f.props.expressionType)] : null])}`;
  }
  function participantDetails(p) {
    if (!p) return '';
    const ch = state.model.msgFlows.filter(f => f.source === p.id || f.target === p.id);
    return `<div class="d-type" style="--c:#0a6ed1;--bg:#eaf3fc">${/Sender/i.test(p.iflType) ? 'Sender' : 'Receiver'} system</div><h2>${esc(p.name)}</h2>
      <h3>Channels</h3>${ch.map(channelSummary).join('') || '<span class="muted">None</span>'}`;
  }

  /* ---------- highlight / search ---------- */
  function highlightIds(ids) {
    clearHighlight();
    if (!ids.length) return;
    svg.classList.add('dimmed');
    for (const id of ids) viewport.querySelectorAll(`[data-id="${CSS.escape(id)}"]`).forEach(n => n.classList.add('hl'));
  }
  function clearHighlight() { svg.classList.remove('dimmed'); viewport.querySelectorAll('.hl').forEach(n => n.classList.remove('hl')); }
  function focusNode(id) {
    const s = state.model.shapes.get(id);
    if (s) zoomToBox(s, 1.2);
    const kind = state.model.nodes.has(id) ? 'node' : 'participant';
    select(id, kind);
  }
  $('#search').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    if (!state.model || !q) { state.matches = []; clearHighlight(); $('#searchCount').textContent = ''; return; }
    const m = state.model;
    state.matches = [...m.nodes.values()].filter(n => (n.name + ' ' + n.typeLabel + ' ' + (n.props.script || '') + ' ' + (n.props.mappingname || '')).toLowerCase().includes(q)).map(n => n.id)
      .concat(m.participants.filter(p => !p.processRef && p.name.toLowerCase().includes(q)).map(p => p.id));
    state.matchIdx = -1;
    $('#searchCount').textContent = state.matches.length ? state.matches.length + ' found' : 'none';
    highlightIds(state.matches);
  });
  $('#search').addEventListener('keydown', e => {
    if (e.key === 'Enter' && state.matches.length) { state.matchIdx = (state.matchIdx + 1) % state.matches.length; focusNode(state.matches[state.matchIdx]); }
    if (e.key === 'Escape') { e.target.value = ''; e.target.dispatchEvent(new Event('input')); }
  });

  /* ---------- summary sidebar ---------- */
  function renderSummary() {
    const m = state.model;
    const name = (state.current || '').split('/').pop().replace(/\.iflw$/i, '');
    const nodes = [...m.nodes.values()];
    const byType = {};
    for (const n of nodes) (byType[n.typeLabel] = byType[n.typeLabel] || { n: 0, cat: (TYPES[n.type] || TYPES.unknown).cat, ids: [] }).n++, byType[n.typeLabel].ids.push(n.id);
    const typeRows = Object.entries(byType).sort((a, b) => b[1].n - a[1].n).map(([label, o]) =>
      `<li class="type-row" data-ids="${esc(o.ids.join(','))}"><span class="dot" style="background:${CATS[o.cat].color}"></span>${esc(label)}<span class="count">${o.n}</span></li>`).join('');
    const procs = m.processes.map(p => `<li class="link" data-pool="${esc(p.id)}"><span class="dot" style="background:${p.kind === 'local' ? '#7a3fc7' : '#0a6ed1'}"></span>${esc(p.name.trim() || p.id)}<span class="count">${nodes.filter(n => n.processId === p.id).length}</span></li>`).join('');
    const channels = m.msgFlows.map(f => `<li class="link" data-node="${esc(f.direction === 'Sender' ? f.target : f.source)}"><span class="chip" style="background:${adapterColor(f.adapter)}">${esc(adapterName(f.adapter))}</span>${esc(nameOf(f.direction === 'Sender' ? f.source : f.target))}</li>`).join('');
    const scriptSteps = nodes.filter(n => n.props.script);
    const used = new Set(scriptSteps.map(n => n.props.script));
    const root = rootOf(state.current);
    const allScripts = Object.keys(state.files).filter(k => k.startsWith(root) && /\/script\/[^/]+\.(groovy|gsh|js)$/i.test(k)).map(k => k.split('/').pop());
    const orphans = allScripts.filter(s => !used.has(s));
    const scripts = [...used].map(s => {
      const ids = scriptSteps.filter(n => n.props.script === s).map(n => n.id);
      const missing = !findFile('src/main/resources/script/' + s);
      return `<li class="link" data-node="${esc(ids[0])}" title="${esc(ids.map(nameOf).join(', '))}"><span class="dot" style="background:${CATS.script.color}"></span>${esc(s)}${ids.length > 1 ? `<span class="count">×${ids.length}</span>` : ''}${missing && Object.keys(state.files).length > 1 ? '<span class="warn" title="File not in package">!</span>' : ''}</li>`;
    }).join('');
    const params = new Set();
    (text(state.current).match(/\{\{[^}]+\}\}/g) || []).forEach(p => params.add(p.slice(2, -2)));
    $('#summary').innerHTML = `
      <div class="iflow-name">${esc(name)}</div>
      ${state.description ? `<div class="muted small">${esc(state.description)}</div>` : ''}
      <div class="stats"><div><b>${nodes.filter(n => !/Event$|Gateway$|subProcess/.test(n.tag)).length}</b>steps</div><div><b>${m.processes.length}</b>processes</div><div><b>${m.msgFlows.length}</b>channels</div><div><b>${used.size}</b>scripts</div></div>
      <h4>Processes</h4><ul>${procs}</ul>
      <h4>Step types <span class="hint">click to highlight</span></h4><ul>${typeRows}</ul>
      ${channels ? `<h4>Channels</h4><ul>${channels}</ul>` : ''}
      ${scripts ? `<h4>Scripts used</h4><ul>${scripts}</ul>` : ''}
      ${orphans.length ? `<h4>Unused scripts</h4><ul class="muted">${orphans.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
      ${params.size ? `<h4>Externalized parameters</h4><ul class="params">${[...params].map(k => `<li><code>${esc(k)}</code>${k in state.params ? `<span class="pv">${SECRET.test(k) ? '••••••' : esc(state.params[k])}</span>` : ''}</li>`).join('')}</ul>` : ''}`;
  }

  /* ---------- global click delegation for links in panels ---------- */
  document.addEventListener('click', e => {
    const pool = e.target.closest('[data-pool]');
    if (pool && !e.target.closest('#canvas')) {
      e.preventDefault();
      const part = state.model.poolOfProcess.get(pool.dataset.pool);
      const s = part && state.model.shapes.get(part.id);
      if (s) { zoomToBox(s, 1); highlightIds([...state.model.nodes.values()].filter(n => n.processId === pool.dataset.pool).map(n => n.id)); setTimeout(clearHighlight, 1600); }
      return;
    }
    const node = e.target.closest('[data-node]');
    if (node) { focusNode(node.dataset.node); return; }
    const tr = e.target.closest('.type-row');
    if (tr) {
      const on = !tr.classList.contains('on');
      document.querySelectorAll('.type-row.on').forEach(x => x.classList.remove('on'));
      if (on) { tr.classList.add('on'); highlightIds(tr.dataset.ids.split(',')); } else clearHighlight();
      return;
    }
    const copy = e.target.closest('[data-copy]');
    if (copy) { navigator.clipboard.writeText(text(copy.dataset.copy)).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1200); }); }
  });

  /* ---------- toolbar ---------- */
  $('#fileInput').addEventListener('change', e => { if (e.target.files.length) handleFileList(e.target.files); e.target.value = ''; });
  $('#emptyFile').addEventListener('change', e => { if (e.target.files.length) handleFileList(e.target.files); e.target.value = ''; });
  $('#demoBtn').addEventListener('click', () => openFiles(window.DEMO_FILES()));
  $('#emptyDemo').addEventListener('click', () => openFiles(window.DEMO_FILES()));
  $('#iflowSelect').addEventListener('change', e => loadIflow(state.iflows[+e.target.value]));
  $('#fitBtn').addEventListener('click', fit);
  $('#zoomIn').addEventListener('click', () => zoomBy(1.25));
  $('#zoomOut').addEventListener('click', () => zoomBy(0.8));
  $('#closeDetails').addEventListener('click', closeDetails);
  $('#animBtn').addEventListener('click', e => { svg.classList.toggle('animate'); e.currentTarget.classList.toggle('on'); });
  // ---- SVG export: real SVG text instead of HTML labels, serialized as strict XML
  const measureCtx = document.createElement('canvas').getContext('2d');
  function wrapText(text, maxW, font) {
    measureCtx.font = font;
    const fits = t => measureCtx.measureText(t).width <= maxW;
    const tokens = text.replace(/\s+/g, ' ').trim().split(' ');
    const lines = []; let cur = '';
    const pushWord = w => {
      // split over-long words at _ . - / and, as a last resort, by characters
      if (fits(w)) return [w];
      const parts = w.split(/(?<=[_.\-\/])/); const out = []; let acc = '';
      for (const p of parts) {
        if (fits(acc + p)) { acc += p; continue; }
        if (acc) out.push(acc);
        acc = '';
        for (const ch of p) { if (fits(acc + ch)) acc += ch; else { if (acc) out.push(acc); acc = ch; } }
      }
      if (acc) out.push(acc);
      return out;
    };
    for (const tk of tokens) {
      const pieces = pushWord(tk);
      for (let k = 0; k < pieces.length; k++) {
        const pc = pieces[k], sep = k === 0 && cur ? ' ' : '';
        if (cur && fits(cur + sep + pc)) cur += sep + pc;
        else { if (cur) lines.push(cur); cur = pc; }
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function labelsToText(root) {
    const NS = 'http://www.w3.org/2000/svg';
    root.querySelectorAll('foreignObject').forEach(fo => {
      const x = +fo.getAttribute('x'), y = +fo.getAttribute('y'), w = +fo.getAttribute('width'), h = +fo.getAttribute('height');
      const div = fo.firstElementChild; if (!div) { fo.remove(); return; }
      const below = div.classList.contains('lbl-below');
      const size = below ? 10.5 : 11, lh = size * (below ? 1.15 : 1.18);
      const bold = !!div.querySelector('b');
      const font = `${bold ? '600 ' : ''}${size}px "Segoe UI", Arial, sans-serif`;
      let lines = wrapText(div.textContent || '', Math.max(10, w - 6), font);
      const max = Math.max(1, Math.floor(h / lh));
      if (lines.length > max) { lines = lines.slice(0, max); lines[max - 1] = lines[max - 1].replace(/.?$/, '…'); }
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('font-family', 'Segoe UI, Arial, sans-serif');
      t.setAttribute('font-size', size);
      if (bold) t.setAttribute('font-weight', '600');
      t.setAttribute('fill', below ? '#32363a' : '#1d2d3e');
      if (below) { t.setAttribute('stroke', '#fff'); t.setAttribute('stroke-width', '3'); t.setAttribute('stroke-linejoin', 'round'); t.setAttribute('paint-order', 'stroke'); }
      const top = below ? y + size * 0.95 : y + (h - lines.length * lh) / 2 + size * 0.9;
      lines.forEach((ln, k) => {
        const sp = document.createElementNS(NS, 'tspan');
        sp.setAttribute('x', (x + w / 2).toFixed(1));
        sp.setAttribute('y', (top + k * lh).toFixed(1));
        sp.textContent = ln; t.appendChild(sp);
      });
      fo.replaceWith(t);
    });
  }
  function buildExportSvg() {
    const s = state.layout.size, W = Math.round(s.w), H = Math.round(s.h);
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('width', W); el.setAttribute('height', H); el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    el.innerHTML = `<defs>${state.layout.defs}</defs><rect width="100%" height="100%" fill="#f7f9fb"/>${state.layout.content}`;
    labelsToText(el);
    el.querySelectorAll('.sel,.hl').forEach(n => n.classList.remove('sel', 'hl'));
    el.querySelectorAll('.hit').forEach(n => n.remove()); // invisible click targets
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(el);
  }
  window.__buildExportSvg = () => state.layout && buildExportSvg();
  $('#exportBtn').addEventListener('click', () => {
    if (!state.layout) return;
    const out = buildExportSvg();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([out], { type: 'image/svg+xml' }));
    a.download = (state.current || 'iflow').split('/').pop().replace(/\.\w+$/, '') + '.svg';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'f') fit();
    if (e.key === '+' || e.key === '=') zoomBy(1.25);
    if (e.key === '-') zoomBy(0.8);
    if (e.key === 'Escape') { closeDetails(); clearHighlight(); }
    if (e.key === '/') { e.preventDefault(); $('#search').focus(); }
  });
  window.addEventListener('resize', () => { if (state.layout && !state.selected) fit(); });

  /* drag & drop */
  let dragDepth = 0;
  window.addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; $('#app').classList.add('dragging'); });
  window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#app').classList.remove('dragging'); } });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => { e.preventDefault(); dragDepth = 0; $('#app').classList.remove('dragging'); if (e.dataTransfer.files.length) handleFileList(e.dataTransfer.files); });

  if (!('DecompressionStream' in window)) showError('This browser cannot unzip files. Upload the .iflw directly or use a recent Chrome, Edge, Firefox or Safari.');
  if (location.hash === '#demo') openFiles(window.DEMO_FILES());
})();
