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

## v2: the site
Everything under `v2/` is the site; the folders above are the earlier prototype and are not loaded by it.
The path: Simon's title film, one beat of his lightspeed jump, the index of the work, the work.
- `v2/shell/boring.js` is loaded by every Webflow page (site-wide footer code). It reads the URL, shows the right piece in a full-bleed same-origin frame, and moves between them without a page load. Four addresses are works; every other address goes to the index, so the old Webflow pages are only bare forwards.
- `v2/shell/jump.js` is the jump.
- `v2/scenes/`: `title`, `index`, `alphabet`, `logo` (Rovner & Co), `cryologo`, `brand` (CRYO). To add a work: a folder here, a line in `WORK` at the top of `v2/scenes/index/js/index.js`, a line in `WORK` at the top of `v2/shell/boring.js`, its folder in `v2/tools/publish_cdn.sh`, and a Webflow page at its address.
- `v2/tools/publish_cdn.sh` commits what is live to the `cdn-a` branch (jsDelivr refuses a commit over 50 MB) and prints the hash. Webflow's footer pins it:
  `<script src=".../boring-site@<cdn-a>/v2/shell/boring.js" data-base=".../boring-site@<cdn-a>/v2/"></script>`
- The CRYO brand viewer's reference photos are not in this public repo; they are Webflow assets (`v2/tools/brand_refs.json`).
