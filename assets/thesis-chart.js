// Thesis figure: the best general model against the whole field of specialist protein predictors.
//
// Panel: the 47-assay PG-LLM subset (23 human stability, 24 activity assays, 45 proteins),
// three fixed draws of 50 variants each, zero-shot, text only, no tools.
// Every score is on this panel, so they are comparable to each other but NOT to
// full 217-assay ProteinGym numbers.
//
// LLM and specialist scores: PG-LLM leaderboard (Arora et al., 2026, proteingymllm.com),
// rescored on this panel. GPT-6.3 Astra (released 2026-12-11): local run, xhigh effort, 141 of 141 draws.
// Claude Opus 4.8 and Opus 5 are scored on their available draws (138 and 129 of 141).
(function () {
  const fig = document.getElementById('thesis-fig');
  if (!fig) return;

  // [name, release date, overall, stability, activity, lab]
  // GPT-5 and GPT-5.4 were supplied as a single activity figure, so their three score slots repeat it.
  const models = [
    ['GPT-5', '2025-08-07', 0.293, 0.293, 0.293, 'openai'],
    ['Gemini 3.1 Pro', '2026-02-19', 0.386, 0.378, 0.393, 'google'],
    ['GPT-5.4 mini', '2026-03-17', 0.324, 0.348, 0.299, 'openai'],
    ['GPT-5.4 nano', '2026-03-17', 0.279, 0.306, 0.251, 'openai'],
    ['Gemini 3.1 Flash-Lite', '2026-05-07', 0.206, 0.198, 0.212, 'google'],
    ['Claude Opus 4.7', '2026-04-16', 0.382, 0.409, 0.356, 'anthropic'],
    ['GPT-5.5', '2026-04-24', 0.394, 0.392, 0.395, 'openai'],
    ['Gemini 3.5 Flash', '2026-05-19', 0.405, 0.435, 0.374, 'google'],
    ['Claude Opus 4.8', '2026-05-28', 0.434, 0.480, 0.388, 'anthropic'],
    ['GLM-5.2', '2026-06-16', 0.261, 0.276, 0.244, 'zai'],
    ['GPT-5.6 Sol', '2026-07-09', 0.471, 0.487, 0.455, 'openai'],
    ['Kimi K3', '2026-07-16', 0.359, 0.366, 0.351, 'moonshot'],
    ['Gemini 3.6 Flash', '2026-07-21', 0.401, 0.424, 0.378, 'google'],
    ['Claude Opus 5', '2026-07-24', 0.499, 0.523, 0.476, 'anthropic'],
    ['Grok 4.6', '2026-08-12', 0.383, 0.386, 0.379, 'xai'],
    ['Gemini 3.7 Flash', '2026-08-13', 0.414, 0.426, 0.401, 'google'],
    ['Gemini 3.8 Flash', '2026-09-02', 0.434, 0.465, 0.401, 'google'],
    ['GPT-6.3 Astra', '2026-12-11', 0.616, 0.708, 0.525, 'openai']
  ];

  // All 95 specialist predictors on the same panel, best to worst.
  const fields = {
    overall: [0.588,0.579,0.572,0.564,0.561,0.559,0.557,0.553,0.552,0.550,0.546,0.546,0.545,0.545,0.542,0.538,0.535,0.535,0.531,0.531,0.529,0.528,0.527,0.527,0.525,0.524,0.520,0.520,0.519,0.519,0.517,0.516,0.515,0.513,0.512,0.511,0.508,0.508,0.507,0.506,0.503,0.500,0.500,0.496,0.495,0.493,0.493,0.482,0.480,0.479,0.471,0.470,0.462,0.461,0.461,0.459,0.458,0.453,0.452,0.452,0.448,0.447,0.445,0.437,0.436,0.436,0.436,0.432,0.427,0.419,0.416,0.413,0.413,0.412,0.411,0.406,0.399,0.398,0.395,0.393,0.391,0.389,0.366,0.361,0.346,0.345,0.319,0.302,0.270,0.262,0.243,0.241,0.203,0.129,0.113],
    stability: [0.658,0.653,0.649,0.647,0.646,0.643,0.634,0.609,0.608,0.603,0.595,0.592,0.586,0.582,0.577,0.576,0.570,0.570,0.568,0.567,0.565,0.565,0.564,0.563,0.561,0.561,0.556,0.555,0.552,0.550,0.549,0.549,0.549,0.547,0.544,0.543,0.542,0.531,0.531,0.528,0.528,0.527,0.527,0.526,0.525,0.524,0.523,0.511,0.509,0.509,0.506,0.506,0.500,0.494,0.492,0.489,0.489,0.489,0.486,0.480,0.480,0.478,0.469,0.465,0.462,0.459,0.457,0.454,0.453,0.451,0.447,0.443,0.438,0.436,0.434,0.433,0.427,0.420,0.418,0.414,0.398,0.398,0.395,0.393,0.389,0.388,0.351,0.334,0.318,0.292,0.280,0.223,0.215,0.150,0.113],
    activity: [0.554,0.551,0.551,0.547,0.544,0.541,0.540,0.538,0.536,0.534,0.531,0.530,0.524,0.519,0.512,0.511,0.511,0.506,0.504,0.499,0.497,0.493,0.492,0.490,0.490,0.489,0.488,0.488,0.485,0.484,0.484,0.483,0.483,0.480,0.479,0.475,0.473,0.468,0.463,0.460,0.458,0.450,0.444,0.443,0.442,0.438,0.437,0.436,0.436,0.433,0.432,0.429,0.429,0.425,0.422,0.422,0.420,0.420,0.416,0.414,0.412,0.412,0.410,0.408,0.406,0.404,0.404,0.399,0.396,0.390,0.388,0.386,0.385,0.384,0.375,0.373,0.372,0.368,0.363,0.358,0.340,0.327,0.304,0.303,0.301,0.291,0.286,0.271,0.245,0.225,0.191,0.188,0.182,0.113,0.107]
  };
  const views = [['activity', 'Activity', 4, 'PoET']];
  // The two reference specialists shown beside the leader, on the activity assays.
  const refs = [['Beats ESM3 (0.46)', 0.458], ['Beats ESM2-650M (0.43)', 0.432]];

  const G = '#2D4BF0', S = '#C2410C', F = '#6B6D66', T = '#EEEEE8';
  // The chart is drawn at its real width (never narrower than 560, which then scales down on phones).
  let W = 560, H = 400, L = 52, R = 550, top = 34, bot = 352;
  const fs = n => W >= 800 ? +(n * 1.2).toFixed(1) : n;
  function size() {
    const w = Math.max(560, Math.round(fig.clientWidth || 560));
    W = w; H = w < 800 ? 400 : Math.round(Math.min(520, Math.max(420, w * 0.4)));
    L = 60; R = W - 14; top = 34; bot = H - 48;
  }
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const fmt = s => { const [Y, M, D] = s.split('-').map(Number); return MON[M - 1] + ' ' + D + (Y === 2025 ? ' 2025' : ''); };
  const t = s => { const [Y, M, D] = s.split('-').map(Number); return Date.UTC(Y, M - 1, D); };
  const t0 = t('2025-07-15'), t1 = t('2026-12-28');
  const x = s => L + (t(s) - t0) / (t1 - t0) * (R - L);

  function draw(view) {
    const [key, , idx, topName] = views.find(v => v[0] === view);
    const field = fields[key], best = field[0];
    const pts = models.map(m => [m[0], m[1], m[idx], m[5]]);
    const lo = 0.19, hi = Math.max(best, pts[pts.length - 1][2]) + 0.06;
    const y = v => bot - (v - lo) / (hi - lo) * (bot - top);
    let run = 0; const front = [];
    pts.forEach(p => { if (p[2] > run) { run = p[2]; front.push(p); } });
    const step = front.map((p, i) => (i ? 'H' + x(p[1]).toFixed(1) + 'V' : 'M' + x(p[1]).toFixed(1) + ' ') + y(p[2]).toFixed(1)).join(' ');
    const last = front[front.length - 1], lx = x(last[1]), ly = y(last[2]);
    const beaten = field.filter(v => v < last[2]).length;
    const tickStep = 0.1;
    const ticks = [];
    for (let v = Math.ceil(lo / tickStep) * tickStep; v < hi; v += tickStep) ticks.push(+v.toFixed(2));
    return `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="The best general model of each release climbs through the field of 95 specialist predictors, ending above ${beaten} of them.">
      <text transform="translate(12,${(top + bot) / 2}) rotate(-90)" font-size="${fs(12)}" fill="${F}" text-anchor="middle">Spearman ρ</text>
      ${ticks.map(v => `<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" stroke="${T}"/><text x="${L - 6}" y="${y(v) + 4}" font-size="${fs(12)}" fill="${F}" text-anchor="end">${v.toFixed(2)}</text>`).join('')}
      ${[['Aug 2025', '2025-08-01'], ['Nov', '2025-11-01'], ['Feb 2026', '2026-02-01'], ['May', '2026-05-01'], ['Aug', '2026-08-01'], ['Nov', '2026-11-01']].map(m => `<text x="${x(m[1])}" y="${bot + 22}" font-size="${fs(11)}" fill="${F}" text-anchor="middle">${m[0]}</text>`).join('')}
      ${[[`Best specialist, ${topName} (${best.toFixed(2)})`, best, true]].concat(refs.map(r => [r[0], r[1], false])).map(o => {
        const yy = y(o[1]);
        return `<line x1="${L}" x2="${R}" y1="${yy}" y2="${yy}" stroke="${S}" stroke-width="${o[2] ? 2 : 1.2}" stroke-opacity="${o[2] ? 1 : 0.6}" stroke-dasharray="${o[2] ? '6 5' : '3 4'}"/>`
          + `<text x="${L + 4}" y="${yy - 5}" font-size="${fs(o[2] ? 12 : 11)}" fill="${S}" fill-opacity="${o[2] ? 1 : 0.85}" stroke="#FBFBF8" stroke-width="3.5" paint-order="stroke">${o[0]}</text>`;
      }).join('')}
      <path d="${step}" fill="none" stroke="${G}" stroke-width="2.5"/>
      <path d="M${lx} ${ly - 11} V${top + 14}" stroke="${G}" stroke-width="1.2" stroke-dasharray="2 4"/>
      <text x="${lx}" y="${top + 11}" font-size="${fs(21.2)}" fill="${G}" text-anchor="middle">?</text>
      ${pts.filter(p => !front.includes(p) && p[2] >= lo).map(p => `<circle class="pt" tabindex="0" role="img" aria-label="${p[0]}, ${p[2].toFixed(3)}, released ${fmt(p[1])}" data-n="${p[0]}" data-s="${p[2].toFixed(3)}" data-d="${fmt(p[1])}" cx="${x(p[1])}" cy="${y(p[2])}" r="${W >= 800 ? 6 : 5}" fill="${G}" fill-opacity="0.35"/>`).join('')}
      ${front.map(p => `<g class="pt" tabindex="0" role="img" aria-label="${p[0]}, ${p[2].toFixed(3)}, released ${fmt(p[1])}" data-n="${p[0]}" data-s="${p[2].toFixed(3)}" data-d="${fmt(p[1])}"><circle cx="${x(p[1])}" cy="${y(p[2])}" r="${W >= 800 ? 12 : 9}" fill="#fff" stroke="${G}" stroke-width="1.5"/><image href="assets/logos/${p[3]}.svg" x="${x(p[1]) - (W >= 800 ? 8 : 6)}" y="${y(p[2]) - (W >= 800 ? 8 : 6)}" width="${W >= 800 ? 16 : 12}" height="${W >= 800 ? 16 : 12}"/></g>`).join('')}
      <text x="${x(front[0][1]) - 10}" y="${y(front[0][2]) - 14}" font-size="${fs(13)}" fill="${G}" stroke="#FBFBF8" stroke-width="4" paint-order="stroke">${front[0][0]} ${front[0][2].toFixed(2)}</text>
      <text x="${lx - 13}" y="${ly + 3}" font-size="${fs(13)}" fill="${G}" text-anchor="end" stroke="#FBFBF8" stroke-width="4" paint-order="stroke">${last[0]} ${last[2].toFixed(2)}</text>
      <text x="${x(front[0][1]) - 10}" y="${y(front[0][2]) + 24}" font-size="${fs(11)}" fill="${F}" stroke="#FBFBF8" stroke-width="3.5" paint-order="stroke">${fmt(front[0][1])}</text>
      <text x="${lx - 13}" y="${ly + 33}" font-size="${fs(11)}" fill="${F}" text-anchor="end" stroke="#FBFBF8" stroke-width="3.5" paint-order="stroke">${fmt(last[1])}</text>
      <text x="${lx - 13}" y="${ly + 18}" font-size="${fs(12)}" fill="${F}" text-anchor="end" stroke="#FBFBF8" stroke-width="4" paint-order="stroke">above ${beaten} of 95 specialists</text>
      <g id="tf-tip" style="display:none"><rect rx="3" fill="#111311"/><text font-size="${fs(11.5)}" fill="#fff"></text></g>
    </svg>`;
  }

  fig.innerHTML = `
    <figcaption class="tf-title">General-purpose LLMs are catching up to specialized models</figcaption>
    <p class="tf-sub">Zero-shot protein activity prediction given raw sequence</p>
    <div id="tf-plot"></div>
    <p class="tf-note">Model correlations with protein activity, on a subset of <a href="https://www.proteingymllm.com/benchmark">PG-LLM</a> tasks.</p>`;
  const plot = fig.querySelector('#tf-plot');
  let svg, tip, tipRect, tipText, lastW = 0;
  function render() {
    size();
    if (W === lastW) return;
    lastW = W;
    plot.innerHTML = draw('activity');
    svg = plot.querySelector('svg'); tip = svg.querySelector('#tf-tip');
    tipRect = tip.querySelector('rect'); tipText = tip.querySelector('text');
  }
  render();
  const tfResize = new ResizeObserver(render);
  tfResize.observe(fig);
  function showTip(node) {
    const d = node.dataset, c = node.tagName === 'circle' ? node : node.querySelector('circle');
    const cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy');
    tipText.textContent = `${d.n} · ${d.s} · ${d.d}`;
    tip.style.display = '';
    const w = tipText.getComputedTextLength() + 14;
    const tx = Math.min(Math.max(cx - w / 2, 2), W - w - 2), ty = cy - 24;
    tipRect.setAttribute('x', tx); tipRect.setAttribute('y', ty);
    tipRect.setAttribute('width', w); tipRect.setAttribute('height', 18);
    tipText.setAttribute('x', tx + 7); tipText.setAttribute('y', ty + 13);
    svg.appendChild(tip);
  }
  const hideTip = () => { if (tip) tip.style.display = 'none'; };
  plot.addEventListener('pointerover', e => { const n = e.target.closest('.pt'); if (n) showTip(n); });
  plot.addEventListener('pointerleave', hideTip);
  plot.addEventListener('pointerout', e => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.pt')) hideTip(); });
  plot.addEventListener('focusin', e => { const n = e.target.closest('.pt'); if (n) showTip(n); });
  plot.addEventListener('focusout', hideTip);
})();
