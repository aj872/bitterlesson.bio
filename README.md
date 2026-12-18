# bitterlesson.bio

bitterlesson.bio is an open leaderboard tracking how close general-purpose AI models are to the best specialist models in biology, field by field. Each track pairs a public benchmark, held out by date, with the strongest specialist to beat, scoring general models zero-shot and then with tools. Prompts, harnesses, raw outputs and scores are public so every result can be reproduced and checked.

The site is static: no build step.

## Layout

```
index.html          page structure and copy
assets/styles.css   all styling (colors are CSS variables at the top)
assets/app.js       draws the release date chart and the benchmark tabs
assets/cell.js      the interactive cell in the hero (drag proteins, the nucleus and the channels)
data/scores.json    every number on the page
```

## Updating scores

Edit `data/scores.json` only. Nothing in the HTML or JS holds a score.

- `models`: one entry per model, keyed by id. `type` is `general` or `specialist`. `released` (`YYYY-MM`) places a model on the frontier chart's date axis.
- `benchmarks.fields`: the Protein, RNA and DNA tabs. Each has a `chart` (the release date vs. score plot at the top) and `evals`, one sub-tab per task (for example Structure or Variant effect). Each task lists one or more `benchmarks`; when there is more than one, a small switch picks between them. A benchmark has `rows` ranking general models and specialists. Set `lowerIsBetter` where a lower score wins.
- `benchmarks.xRange`: the date range of every chart's x axis.
- "Best general model: N% of the best specialist" on each benchmark is computed from its rows.

Scores are placeholders until real results go in. Lab logos live in `assets/logos` and are mapped to models through `labs` and each model's `lab` in the data file.

## Running locally

The page fetches the data file, so serve the folder rather than opening the file directly:

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Deep links: `?field=dna&eval=regulatory` opens those tabs.

## Deploying

Any static host works: GitHub Pages (serve from the repo root), Cloudflare Pages or Netlify with no build command and `/` as the output directory.
