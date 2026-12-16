/* SAP CPI iFlow (.iflw) parser: BPMN 2.0 + SAP ifl:property extensions -> plain model. */
(function () {
  const NS = {
    bpmn2: 'http://www.omg.org/spec/BPMN/20100524/MODEL',
    bpmndi: 'http://www.omg.org/spec/BPMN/20100524/DI',
    dc: 'http://www.omg.org/spec/DD/20100524/DC',
    di: 'http://www.omg.org/spec/DD/20100524/DI',
    ifl: 'http:///com.sap.ifl.model/Ifl.xsd',
  };
  const NODE_TAGS = new Set([
    'startEvent', 'endEvent', 'intermediateCatchEvent', 'intermediateThrowEvent', 'boundaryEvent',
    'callActivity', 'serviceTask', 'task', 'scriptTask', 'sendTask', 'receiveTask',
    'exclusiveGateway', 'parallelGateway', 'inclusiveGateway', 'eventBasedGateway', 'subProcess',
  ]);

  const kids = (el, ns, name) => Array.from(el ? el.children : []).filter(c => c.namespaceURI === ns && (!name || c.localName === name));
  const kid = (el, ns, name) => kids(el, ns, name)[0] || null;

  function props(el) {
    const o = {};
    const ext = kid(el, NS.bpmn2, 'extensionElements');
    if (!ext) return o;
    for (const p of kids(ext, NS.ifl, 'property')) {
      let k = null, v = '';
      for (const c of p.children) {
        if (c.localName === 'key') k = c.textContent;
        else if (c.localName === 'value') v = c.textContent;
      }
      if (k != null) o[k] = v;
    }
    return o;
  }

  function variant(uri) {
    const r = {};
    if (!uri) return r;
    for (const part of uri.split('/')) {
      const i = part.indexOf('::');
      if (i > 0) r[part.slice(0, i)] = part.slice(i + 2);
    }
    return r;
  }

  const prettify = s => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/Json/g, 'JSON').replace(/Xml/g, 'XML').replace(/Csv/g, 'CSV');

  /* Returns { type, label } for a flow node. */
  function classify(tag, p, defTag) {
    const v = variant(p.cmdVariantUri);
    const cname = v.cname || '';
    const at = p.activityType || '';
    const sub = p.subActivityType || '';
    const t = (type, label) => ({ type, label });
    if (tag === 'startEvent') {
      if (defTag === 'timerEventDefinition') return t('timerStart', 'Timer Start Event');
      if (defTag === 'errorEventDefinition') return t('errorStart', 'Error Start Event');
      if (defTag === 'messageEventDefinition') return t('messageStart', 'Message Start Event');
      return t('start', 'Start Event');
    }
    if (tag === 'endEvent') {
      if (defTag === 'messageEventDefinition' || cname === 'MessageEndEvent') return t('messageEnd', 'Message End Event');
      if (defTag === 'errorEventDefinition') return t('errorEnd', 'Error End Event');
      if (defTag === 'terminateEventDefinition') return t('terminateEnd', 'Terminate Message Event');
      if (defTag === 'escalationEventDefinition') return t('escalationEnd', 'Escalation End Event');
      return t('end', 'End Event');
    }
    if (tag === 'intermediateCatchEvent' || tag === 'intermediateThrowEvent' || tag === 'boundaryEvent') {
      if (defTag === 'timerEventDefinition') return t('timerEvent', 'Timer Event');
      return t('intermediateEvent', prettify(cname || tag));
    }
    if (tag === 'exclusiveGateway' || tag === 'inclusiveGateway') return t('router', 'Router');
    if (tag === 'parallelGateway') {
      if (/join/i.test(cname + at)) return t('join', 'Join');
      if (/sequential/i.test(cname + at)) return t('multicast', 'Sequential Multicast');
      return t('multicast', 'Parallel Multicast');
    }
    if (tag === 'subProcess') return t('exceptionSubprocess', /ErrorEvent/.test(cname + at) ? 'Exception Subprocess' : 'Subprocess');
    if (at === 'Script' || /Script$/.test(cname)) {
      return /javascript/i.test(sub + cname) ? t('javascript', 'JavaScript') : t('groovy', 'Groovy Script');
    }
    if (at === 'Enricher') return t('contentModifier', 'Content Modifier');
    if (at === 'ProcessCallElement') {
      return (sub === 'LoopingProcess' || cname === 'LoopingProcess') ? t('loopingProcessCall', 'Looping Process Call') : t('processCall', 'Process Call');
    }
    if (at === 'Mapping') {
      if (/XSLT/i.test(sub + cname)) return t('xslt', 'XSLT Mapping');
      if (/MessageMapping/i.test(sub + cname)) return t('messageMapping', 'Message Mapping');
      if (/OperationMapping/i.test(sub + cname)) return t('messageMapping', 'Operation Mapping');
      return t('xslt', prettify(sub || cname || 'Mapping'));
    }
    if (at === 'Variables') return t('writeVariables', 'Write Variables');
    if (at === 'Splitter') return t('splitter', prettify(p.splitType || cname || 'Splitter'));
    if (at === 'Gather') return t('gather', 'Gather');
    if (at === 'XmlModifier') return t('xmlModifier', 'XML Modifier');
    if (/Converter/i.test(at + cname)) return t('converter', prettify(cname || at));
    if (/Encoder/i.test(at + cname)) return t('encoder', prettify(cname || at));
    if (/Decoder/i.test(at + cname)) return t('encoder', prettify(cname || at));
    if (/Filter/i.test(at + cname)) return t('filter', 'Filter');
    if (/DBstorage|DataStore|Persist/i.test(at + cname)) return t('datastore', prettify(cname || at));
    if (at === 'ExternalCall' || cname === 'ExternalCall') return t('requestReply', 'Request Reply');
    if (at === 'Send' || cname === 'Send') return t('send', 'Send');
    if (/Enricher|PollEnrich/i.test(at + cname)) return t('contentEnricher', prettify(cname || at));
    if (/Validator/i.test(at + cname)) return t('converter', prettify(cname || at));
    return t('unknown', prettify(cname || at || tag));
  }

  function parse(xmlText) {
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const err = doc.getElementsByTagName('parsererror')[0];
    if (err) throw new Error('XML parse error: ' + err.textContent.slice(0, 200));
    const root = doc.documentElement;
    if (root.namespaceURI !== NS.bpmn2 || root.localName !== 'definitions') {
      throw new Error('This file is not a BPMN/iFlow document (root element is <' + root.nodeName + '>).');
    }

    const model = {
      iflowProps: {}, participants: [], processes: [], nodes: new Map(),
      seqFlows: [], msgFlows: [], shapes: new Map(), edges: new Map(),
    };

    const collab = kid(root, NS.bpmn2, 'collaboration');
    if (collab) {
      model.iflowProps = props(collab);
      for (const p of kids(collab, NS.bpmn2, 'participant')) {
        const pp = props(p);
        model.participants.push({
          id: p.getAttribute('id'),
          name: p.getAttribute('name') || '',
          iflType: p.getAttributeNS(NS.ifl, 'type') || pp['ifl:type'] || '',
          processRef: p.getAttribute('processRef') || null,
          props: pp,
        });
      }
      for (const m of kids(collab, NS.bpmn2, 'messageFlow')) {
        const pp = props(m);
        const v = variant(pp.cmdVariantUri);
        model.msgFlows.push({
          id: m.getAttribute('id'), name: m.getAttribute('name') || '',
          source: m.getAttribute('sourceRef'), target: m.getAttribute('targetRef'),
          props: pp,
          adapter: pp.ComponentType || (v.cname || '').replace(/^sap:/, '') || 'Channel',
          direction: pp.direction || v.direction || '',
        });
      }
    }

    function walk(container, processId, parentSub) {
      for (const el of container.children) {
        if (el.namespaceURI !== NS.bpmn2) continue;
        const tag = el.localName;
        if (tag === 'sequenceFlow') {
          const cond = kid(el, NS.bpmn2, 'conditionExpression');
          model.seqFlows.push({
            id: el.getAttribute('id'), name: el.getAttribute('name') || '',
            source: el.getAttribute('sourceRef'), target: el.getAttribute('targetRef'),
            props: props(el), condition: cond ? cond.textContent.trim() : null,
            processId, isDefault: false,
          });
          continue;
        }
        if (!NODE_TAGS.has(tag)) continue;
        const own = props(el);
        const defEl = Array.from(el.children).find(c => c.namespaceURI === NS.bpmn2 && /EventDefinition$/.test(c.localName));
        const defProps = defEl ? props(defEl) : {};
        const all = Object.assign({}, defProps, own);
        const cls = classify(tag, all, defEl ? defEl.localName : null);
        const node = {
          id: el.getAttribute('id'), name: el.getAttribute('name') || '', tag,
          type: cls.type, typeLabel: cls.label, props: all, processId, parentSub,
          defaultFlow: el.getAttribute('default') || null,
          variant: variant(all.cmdVariantUri),
        };
        const loop = kid(el, NS.bpmn2, 'standardLoopCharacteristics');
        if (loop) {
          const lc = kid(loop, NS.bpmn2, 'loopCondition');
          node.loop = { max: loop.getAttribute('loopMaximum'), condition: lc ? lc.textContent.trim() : '' };
        }
        model.nodes.set(node.id, node);
        if (tag === 'subProcess') walk(el, processId, node.id);
      }
    }

    for (const pr of kids(root, NS.bpmn2, 'process')) {
      const pp = props(pr);
      const cname = variant(pp.cmdVariantUri).cname || '';
      const proc = {
        id: pr.getAttribute('id'), name: pr.getAttribute('name') || '', props: pp,
        kind: cname === 'LocalIntegrationProcess' || pp.processType === 'directCall' ? 'local' : 'main',
      };
      model.processes.push(proc);
      walk(pr, proc.id, null);
    }

    for (const n of model.nodes.values()) {
      if (n.defaultFlow) {
        const f = model.seqFlows.find(s => s.id === n.defaultFlow);
        if (f) f.isDefault = true;
      }
    }

    for (const s of doc.getElementsByTagNameNS(NS.bpmndi, 'BPMNShape')) {
      const b = kid(s, NS.dc, 'Bounds');
      if (!b) continue;
      model.shapes.set(s.getAttribute('bpmnElement'), {
        x: +b.getAttribute('x'), y: +b.getAttribute('y'), w: +b.getAttribute('width'), h: +b.getAttribute('height'),
      });
    }
    for (const e of doc.getElementsByTagNameNS(NS.bpmndi, 'BPMNEdge')) {
      const pts = kids(e, NS.di, 'waypoint').map(w => ({ x: +w.getAttribute('x'), y: +w.getAttribute('y') }));
      model.edges.set(e.getAttribute('bpmnElement'), pts);
    }

    model.processById = new Map(model.processes.map(p => [p.id, p]));
    model.participantById = new Map(model.participants.map(p => [p.id, p]));
    model.poolOfProcess = new Map(model.participants.filter(p => p.processRef).map(p => [p.processRef, p]));
    return model;
  }

  /* Parses the escaped <row><cell> tables used by Content Modifier / Write Variables. */
  function parseTable(value) {
    if (!value || value.indexOf('<row') < 0) return null;
    const doc = new DOMParser().parseFromString('<root>' + value + '</root>', 'application/xml');
    if (doc.getElementsByTagName('parsererror')[0]) return null;
    return Array.from(doc.documentElement.getElementsByTagName('row')).map(r =>
      Array.from(r.getElementsByTagName('cell')).map(c => ({ id: c.getAttribute('id'), value: c.textContent })));
  }

  /* Java .properties parser (handles \: \= escapes and line continuations). */
  function parseProperties(text) {
    const out = {};
    const lines = text.replace(/\r/g, '').split('\n');
    let buf = '';
    for (let line of lines) {
      line = buf + line.replace(/^\s+/, '');
      if (/(^|[^\\])(\\\\)*\\$/.test(line)) { buf = line.slice(0, -1); continue; }
      buf = '';
      if (!line || line[0] === '#' || line[0] === '!') continue;
      let i = 0, key = '';
      for (; i < line.length; i++) {
        const c = line[i];
        if (c === '\\') { key += unesc(line[++i]); continue; }
        if (c === '=' || c === ':' || c === ' ') break;
        key += c;
      }
      let rest = line.slice(i + 1).replace(/^\s*/, '');
      let val = '';
      for (let j = 0; j < rest.length; j++) {
        if (rest[j] === '\\') { val += unesc(rest[++j]); continue; }
        val += rest[j];
      }
      out[key] = val;
    }
    return out;
    function unesc(c) { return c === 'n' ? '\n' : c === 't' ? '\t' : c === undefined ? '' : c; }
  }

  window.IFlowParser = { parse, parseTable, parseProperties, variant };
})();
