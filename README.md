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
