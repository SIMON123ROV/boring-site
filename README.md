# Boring — studio site

Code and assets for the Boring studio site (reallyboringwork.com). The site is being rebuilt as a Webflow project (**Boring**, not published yet). Webflow holds the pages, CMS and contact form; the 3D parts load from this repo.

## Layout
- `src/` — the 3D code (three.js r187)
  - `fleet.js` — the four ships, hover logos, panel
  - `lightspeed.js` — the jump
  - `planet.js` — arrival planet and its ring of project panels
  - `statue.js` — the About relic on the moon
  - `sound.js` — hum and jump sound
  - `scene.js`
- `assets/` — the models, audio, planet media, logos and the facelift paintings
  - `ships/*.glb`
  - `statue/` — model, morph and inscription maps
  - `audio/` — original sound effects
  - `planet/`
  - `logos/`
  - `paintings/`
- `build/` — `build.py` puts everything into one file, `dist/index.html` (the current working prototype)
- `dist/` — the built bundle (`fleet.min.js`) and the single-file prototype
- `mockup/` — the page-by-page facelift mockup

## Build
```
cd src && npm install
npx esbuild fleet.js --bundle --minify --format=iife --outfile=../dist/fleet.min.js
cd .. && python3 build/build.py
```

## Webflow plan
The 3D bundle is too big for Webflow custom code, which allows 50,000 characters. A small loader script in Webflow will pull `dist/` and `assets/` from this repo through jsDelivr, so the repo has to be public (or the files hosted on Netlify) before launch. The repo stays private until then.

## On Webflow
- `build/webflow_bundle.py` turns the prototype into `dist/boring.js`. The Webflow home page loads that file into `#boring-stage`. The planet, statue and painted scenes are left out because each project, About and Contact are their own Webflow pages.
- When a ship's jump reaches the tunnel, `fleet.js` goes to that project's page (`window.BORING_ROUTES`).
- `webflow/site.js` is the small script registered in Webflow. It loads the 3D on the home page, and runs the shot-by-shot wipes on episode pages.

## Releasing a change
Browsers keep jsDelivr files for 7 days, so the Webflow loader points at an exact commit, not `@main`.
After pushing, put the new commit hash in `webflow/site.js`, register it in Webflow as a new inline
script version, apply it with set_site_scripts, and republish staging.

## v2: the working site (Dec 22 2026)
Everything under `v2/` is the current site; the folders above are the earlier fleet prototype.
- `v2/shell/boring.js` — loaded by every Webflow page (site-wide footer code). It reads the URL, shows the scene in a full-bleed same-origin frame, swaps scenes without a page load (history API), and owns the Home return and the site-wide sound switch.
- `v2/scenes/*` — one folder per piece: `intro` (scroll cinematic), `warroom` (CRT star chart), `arrival` (CRYO and Rovner & Co), `monument`, `brand`, `alphabet`, `logo`, `return` (war-room animatic), `soon` (placeholder).
- `v2/vendor/three` — the one three.js (r170) every scene shares.
- `v2/tools/build.py` rebuilds the scenes from the working folders, with the small patches each piece needs; `v2/tools/monument.html` is the monument player.
- jsDelivr refuses a GitHub commit over 50 MB, so `v2/tools/publish_cdn.sh` puts the scenes on two branches: `cdn-a` (shell, vendor and every scene but the arrival) and `cdn-b` (vendor and the arrival). Webflow's footer pins both commit hashes:
  `<script src=".../boring-site@<cdn-a>/v2/shell/boring.js" data-base=".../boring-site@<cdn-a>/v2/" data-base-b=".../boring-site@<cdn-b>/v2/"></script>`
- The CRYO brand viewer's reference photos are not in this public repo; they are Webflow assets (`v2/tools/brand_refs.json`).
