/* bitterlesson.bio: renders every chart and table from data/scores.json. */
(function () {
  'use strict';

  const SVG = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    setAttrs(node, attrs);
    append(node, children);
    return node;
  }
  function sv(tag, attrs, children) {
    const node = document.createElementNS(SVG, tag);
    setAttrs(node, attrs);
    append(node, children);
    return node;
  }
  function setAttrs(node, attrs) {
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'text') node.textContent = v;
      else if (k === 'class') node.setAttribute('class', v);
      else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
  }
  function append(node, children) {
    [].concat(children || []).forEach((c) => {
      if (c == null) return;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
  }


  /* ---------- Central dogma icons for the field tabs ---------- */
  const DOGMA_ICONS = {
    dna: `<svg class="dogma-icon" viewBox="0 0 64 64" aria-hidden="true"><path d="M8 20C20 20 20 44 32 44S44 20 56 20" fill="none" stroke="#7C5CD6" stroke-width="3.5" stroke-linecap="round"/><path d="M8 44C20 44 20 20 32 20S44 44 56 44" fill="none" stroke="#4C8BD4" stroke-width="3.5" stroke-linecap="round"/><g stroke="#B8B9B0" stroke-width="2.5" stroke-linecap="round"><path d="M14 24V40M21 30V34M43 30V34M50 24V40"/></g></svg>`,
    rna: `<svg class="dogma-icon" viewBox="0 0 64 64" aria-hidden="true"><path d="M6 32C14 18 22 18 30 32S46 46 58 32" fill="none" stroke="#3E9E6A" stroke-width="3.5" stroke-linecap="round"/><g stroke="#3E9E6A" stroke-width="2.5" stroke-linecap="round" opacity=".55"><path d="M12 25V17M20 21V13M28 28V20M36 37V45M44 41V49M52 38V46"/></g></svg>`,
    protein: `<svg class="dogma-icon" viewBox="0 0 64 64" aria-hidden="true"><g stroke="#111311" stroke-width="1.6"><circle cx="24" cy="22" r="9" fill="#E8795A"/><circle cx="38" cy="18" r="8" fill="#F2A65A"/><circle cx="44" cy="32" r="9" fill="#E8795A"/><circle cx="30" cy="36" r="9" fill="#F2C35A"/><circle cx="18" cy="38" r="7" fill="#F2A65A"/><circle cx="36" cy="47" r="7" fill="#E8795A"/></g></svg>`
  };

  const DOGMA_QUESTIONS = {
    dna: 'Can LLMs score variants better than AlphaGenome, or generate genomes better than Evo 2?',
    rna: 'Can LLMs predict perturbation effects better than leading virtual cell models, or fold RNA better than dedicated RNA structure models?',
    protein: 'Can LLMs fold proteins better than AlphaFold, or dock better than Chai-1?'
  };

  /* ---------- Tabs (shared by frontier and tracks) ---------- */
  function makeTabs(container, items, initialId, onPick, render, between) {
    const buttons = items.map((item) => {
      const b = el('button', {
        class: 'tab', role: 'tab', type: 'button', id: `${container.id}-${item.id}`,
        'aria-controls': container.nextElementSibling ? container.nextElementSibling.id : null,
        text: render ? null : item.label,
        onclick: () => select(item.id, true)
      });
      if (render) b.innerHTML = render(item);
      return b;
    });
    function select(id, focus) {
      buttons.forEach((b, i) => {
        const on = items[i].id === id;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      onPick(items.find((i) => i.id === id));
    }
    container.addEventListener('keydown', (e) => {
      const i = buttons.indexOf(document.activeElement);
      if (i < 0) return;
      let j = null;
      if (e.key === 'ArrowRight') j = (i + 1) % buttons.length;
      else if (e.key === 'ArrowLeft') j = (i - 1 + buttons.length) % buttons.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = buttons.length - 1;
      if (j == null) return;
      e.preventDefault();
      select(items[j].id, true);
    });
    buttons.forEach((b, i) => {
      if (i && between) { const sep = el('span', { class: 'dogma-arrow', 'aria-hidden': 'true' }); sep.innerHTML = between(items[i - 1], items[i]); container.appendChild(sep); }
      container.appendChild(b);
    });
    select(items.some((i) => i.id === initialId) ? initialId : items[0].id, false);
  }

  /* ---------- Frontier chart ---------- */
  const decimalDate = (ym) => {
    const [y, m] = String(ym).split('-').map(Number);
    return y + ((m || 1) - 1) / 12 + 1 / 24;
  };

  function drawFrontier(field, data) {
    const svg = $('frontier-chart');
    svg.textContent = '';
    $('frontier-title').textContent = field.title;

    const [x0, x1] = data.benchmarks.xRange;
    const L = 90, R = 740, T = 40, B = 470;
    const { min: y0, max: y1, step } = field.y;
    const X = (t) => +(L + (t - x0) / (x1 - x0) * (R - L)).toFixed(1);
    const Y = (v) => +(B - (v - y0) / (y1 - y0) * (B - T)).toFixed(1);
    const yDecimals = Math.max(1, (String(step).split('.')[1] || '').length);

    const P = field.points
      .map((p) => ({ ...p, m: data.models[p.model] }))
      .filter((p) => p.m && p.m.released)
      .map((p) => ({ x: X(decimalDate(p.m.released)), y: Y(p.score), n: p.m.name, id: p.model, v: p.score, d: p.m.released }))
      .sort((a, b) => a.x - b.x);

    const spec = field.thresholds.find((t) => t.specialist);
    const g = sv('g', {});
    if (spec) g.appendChild(sv('rect', { x: L, y: T, width: R - L, height: Math.max(0, Y(spec.value) - T), fill: '#FBE9DF' }));
    g.appendChild(sv('text', { x: L + 14, y: T + 32, 'font-size': 22, fill: '#9A3412', text: '?' }));
    g.appendChild(sv('line', { x1: L, x2: L, y1: T, y2: B, stroke: '#111311' }));
    g.appendChild(sv('line', { x1: L, x2: R, y1: B, y2: B, stroke: '#111311' }));

    for (let v = y0; v <= y1 + 1e-9; v += step) {
      g.appendChild(sv('line', { x1: L - 8, x2: L, y1: Y(v), y2: Y(v), stroke: '#111311' }));
      g.appendChild(sv('text', { x: L - 14, y: Y(v) + 6, 'font-size': 18, fill: '#111311', 'text-anchor': 'end', text: v.toFixed(yDecimals) }));
    }
    for (let t = Math.ceil(x0); t <= x1; t++) {
      g.appendChild(sv('line', { x1: X(t), x2: X(t), y1: B, y2: B + 8, stroke: '#111311' }));
      g.appendChild(sv('text', { x: X(t), y: B + 30, 'font-size': 18, fill: '#111311', 'text-anchor': 'middle', text: String(t) }));
    }
    field.thresholds.forEach((t) => {
      g.appendChild(sv('line', { x1: L, x2: R, y1: Y(t.value), y2: Y(t.value), stroke: t.specialist ? '#C2410C' : '#8C9CF5', 'stroke-width': 1.5, 'stroke-dasharray': '3 4' }));
      g.appendChild(sv('text', { x: L + 10, y: Y(t.value) - 8, 'font-size': 19, fill: t.specialist ? '#9A3412' : '#4A4C46', text: t.label }));
    });

    g.appendChild(sv('polyline', { points: P.map((p) => `${p.x},${p.y}`).join(' '), fill: 'none', stroke: '#2D4BF0', 'stroke-width': 2.5 }));

    // The newest five get labels in the right gutter with leader lines; older ones are labelled in place.
    const nIn = Math.max(0, P.length - 5);
    const labels = P.slice(0, nIn).map((p) => ({ x: p.x, y: p.y - 16, n: p.n, a: 'middle' }));
    let prev = -1e9;
    P.slice(nIn).sort((a, b) => a.y - b.y).forEach((p) => {
      const ly = Math.max(p.y, prev + 32); prev = ly;
      g.appendChild(sv('polyline', { points: `${p.x},${p.y} ${R + 12},${p.y} ${R + 38},${ly}`, fill: 'none', stroke: '#8C9CF5', 'stroke-width': 1.3 }));
      const lab = (data.models[p.id] || {}).lab;
      if (lab && data.labs[lab]) g.appendChild(sv('image', { href: data.labs[lab].logo, x: R + 44, y: +(ly - 10).toFixed(1), width: 20, height: 20 }));
      labels.push({ x: R + 70, y: ly + 6, n: p.n, a: 'start' });
    });
    P.forEach((p) => {
      const c = sv('circle', { class: 'pt', cx: p.x, cy: p.y, r: 7, fill: '#2D4BF0', stroke: '#FBFBF8', 'stroke-width': 2 });
      c.appendChild(sv('title', { text: `${p.n} (${p.d}): ${p.v}` }));
      g.appendChild(c);
    });
    labels.forEach((l) => g.appendChild(sv('text', { x: l.x, y: +l.y.toFixed(1), 'font-size': 19, 'font-weight': 700, fill: '#111311', stroke: '#FBFBF8', 'stroke-width': 5, 'paint-order': 'stroke', 'stroke-linejoin': 'round', 'text-anchor': l.a, text: l.n })));

    g.appendChild(sv('text', { x: (L + R) / 2, y: 540, 'font-size': 20, fill: '#111311', 'text-anchor': 'middle', text: 'Release date' }));
    g.appendChild(sv('text', { x: 24, y: (T + B) / 2, 'font-size': 20, fill: '#111311', 'text-anchor': 'middle', transform: `rotate(-90 24 ${(T + B) / 2})`, text: field.metric }));
    svg.appendChild(g);

    const first = P[0], last = P[P.length - 1];
    svg.setAttribute('aria-label', first && last
      ? `${field.title}: ${field.metric} of general models over time, from ${first.v} for ${first.n} to ${last.v} for ${last.n}${spec ? `, against a specialist level of ${spec.value}` : ''}.`
      : field.title);
  }

  const modelName = (models, id) => (models[id] || {}).name || id;

  /* ---------- Percent of best specialist, derived from a benchmark's rows ---------- */
  function percentOfSpecialist(ev, models) {
    const num = (s) => parseFloat(String(s));
    const vals = (rows) => rows.map((r) => num(r.score));
    const spec = ev.rows.filter((r) => (models[r.model] || {}).type === 'specialist');
    const gen = ev.rows.filter((r) => (models[r.model] || {}).type !== 'specialist');
    if (!spec.length || !gen.length) return null;
    let pct;
    if (/^%/.test(ev.unit)) pct = Math.max(...vals(gen));
    else if (ev.lowerIsBetter) pct = Math.min(...vals(spec)) / Math.min(...vals(gen)) * 100;
    else pct = Math.max(...vals(gen)) / Math.max(...vals(spec)) * 100;
    return Math.max(0, Math.min(100, Math.round(pct)));
  }

  /* ---------- Benchmarks: field tabs, then a list or sub-tabs ---------- */
  const STATUS = { classic: 'Classic', current: 'Current', new: 'New', proposed: 'Open call' };
  const pill = (s) => el('span', { class: `pill pill-${s}`, text: STATUS[s] || s });

  function logo(models, labs, id, cls) {
    const lab = labs && (models[id] || {}).lab;
    return lab && labs[lab] ? el('img', { class: cls || 'logo', src: labs[lab].logo, alt: '', title: labs[lab].name, width: 20, height: 20 }) : null;
  }

  const pctNow = (ev, models) => percentOfSpecialist(ev, models);

  function renderSet(ev, set, models, labs) {
    const num = (s) => parseFloat(String(s));
    const vals = set.rows.map((r) => num(r.score));
    const top = Math.max(...vals), low = Math.min(...vals);
    const rows = set.rows.map((r, i) => {
      const m = models[r.model] || { name: r.model, type: 'general' };
      const w = set.lowerIsBetter ? low / num(r.score) * 100 : num(r.score) / top * 100;
      return el('tr', {}, [
        el('td', { class: 'rank', text: String(i + 1) }),
        el('td', { class: 'who-cell' }, [el('span', { class: 'who' }, [logo(models, labs, r.model) || el('span', { class: 'logo-gap' }), m.name])]),
        el('td', { class: 'bar-cell' }, [el('div', { class: `bar-line ${m.type}`, role: 'img', 'aria-label': `${m.name}, ${m.type} model, ${r.score}` }, [
          el('div', { class: 'bar-track' }, [el('div', { class: 'bar-fill', style: { width: Math.max(2, Math.min(100, w)).toFixed(1) + '%' } })]),
          el('span', { class: 'bar-val', text: String(r.score) })
        ])])
      ]);
    });
    const pct = pctNow(set, models);
    return {
      info: el('div', { class: 'track-info' }, [
        el('p', { class: 'track-blurb', text: ev.blurb }),
        el('dl', { class: 'track-meta' }, [
          el('dt', { text: 'Benchmark' }), el('dd', {}, [`${set.name}, ${set.year} `, pill(set.status)]),
          el('dt', { text: 'Metric' }), el('dd', { text: set.metric }),
          pct != null ? el('dt', { text: 'Gap' }) : null,
          pct != null ? el('dd', { text: `Best general model reaches ${pct}% of the best specialist` }) : null,
          el('dt', { text: 'Specialist to beat' }), el('dd', { class: 'sp', text: set.beat.map((id) => modelName(models, id)).join(', ') })
        ])
      ]),
      table: el('div', { class: 'track-table' }, [el('table', {}, [
        el('thead', {}, [el('tr', {}, [el('th', { class: 'rank', text: '#' }), el('th', { text: 'Model' }), el('th', { class: 'bar-head' }, [set.unit, el('span', { class: 'legend' }, [el('span', { class: 'sw general' }), 'General', el('span', { class: 'sw specialist' }), 'Specialist'])])])]),
        el('tbody', {}, rows)
      ])])
    };
  }

  /* A task tab: the blurb and benchmark switch go top left, the ranked bars run full width below. */
  function renderEval(ev, models, labs) {
    const infoCol = el('div', { class: 'bm-info' });
    const bars = el('div', { class: 'bm-bars' });
    let segRow = null, infoSlot = null;
    const show = (i) => {
      const parts = renderSet(ev, ev.benchmarks[i], models, labs);
      if (infoSlot) infoCol.replaceChild(parts.info, infoSlot); else infoCol.appendChild(parts.info);
      infoSlot = parts.info;
      bars.textContent = '';
      bars.appendChild(parts.table);
      if (segRow) [...segRow.querySelectorAll('button')].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    };
    if (ev.benchmarks.length > 1) {
      segRow = el('div', { class: 'seg', role: 'group', 'aria-label': 'Benchmark' }, [
        el('span', { class: 'seg-label', text: 'Benchmark' }),
        ...ev.benchmarks.map((s, i) => el('button', { type: 'button', text: s.name, onclick: () => show(i) }))
      ]);
      infoCol.appendChild(segRow);
    }
    show(0);
    return { infoCol, bars };
  }

  function drawField(field, data, params) {
    $('field-blurb').textContent = field.blurb || '';
    $('field-blurb').hidden = !field.blurb;
    const body = $('field-body');
    body.textContent = '';

    const tabs = el('div', { class: 'tabs subtabs', role: 'tablist', 'aria-label': `${field.label} benchmarks`, id: 'eval-tabs' });
    const title = el('h3', { class: 'task-title', id: 'task-title' });
    const infoHolder = el('div', { class: 'bm-info-holder' });
    const chartCol = el('div', { class: 'bm-chart' }, [
      title,
      el('div', { class: 'frontier-panel' }, [
        el('div', { class: 'frontier-title', id: 'frontier-title' }),
        sv('svg', { id: 'frontier-chart', viewBox: '0 24 1000 524', role: 'img' })
      ]),
      el('p', { class: 'chart-note', text: 'Each general model is scored at release, zero-shot, with no biology tools. Dotted lines mark what a given score means in practice.' })
    ]);
    const barsHolder = el('div', { class: 'bm-bars-holder', id: 'eval-panel', role: 'tabpanel' });

    body.appendChild(tabs);
    body.appendChild(el('div', { class: 'bm-top' }, [infoHolder, chartCol]));
    body.appendChild(barsHolder);

    makeTabs(tabs, field.evals, params.get('eval'), (ev) => {
      title.textContent = ev.title || ev.label;
      const parts = renderEval(ev, data.models, data.labs);
      infoHolder.textContent = '';
      infoHolder.appendChild(parts.infoCol);
      barsHolder.textContent = '';
      barsHolder.appendChild(parts.bars);
      drawFrontier(ev.chart || field.chart, data);
    });

    const call = $('field-call');
    call.textContent = '';
    if (field.call) append(call, [el('a', { href: 'https://github.com/bitterlessonbio/bitterlessonbio/issues', text: 'Suggest a benchmark' })]);
  }

  /* ---------- Boot ---------- */
  fetch('data/scores.json', { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((data) => {
      const params = new URLSearchParams(location.search);
      // Central dogma order, DNA to RNA to protein; protein stays the default view.
      const order = ['dna', 'rna', 'protein'];
      const fields = data.benchmarks.fields.slice().sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      makeTabs($('field-tabs'), fields, params.get('field') || 'protein', (f) => drawField(f, data, params),
        (f) => `${DOGMA_ICONS[f.id] || ''}<span class="dogma-label">${f.label}</span><span class="dogma-sub">${(f.evals || []).length} categories</span>${DOGMA_QUESTIONS[f.id] ? `<span class="dogma-q" role="tooltip">${DOGMA_QUESTIONS[f.id]}</span>` : ''}`,
        (a, b) => `<svg viewBox="0 0 60 16" width="60" height="16"><path d="M2 8H54M48 3l6 5-6 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><span>${a.id === 'dna' ? 'transcription' : 'translation'}</span>`);
    })
    .catch((err) => {
      console.error(err);
      document.querySelector('main').prepend(el('div', { class: 'load-error wrap', text: `Couldn't load data/scores.json (${err.message}). If you opened the file directly, serve the folder instead, e.g. "python3 -m http.server".` }));
    });
})();
