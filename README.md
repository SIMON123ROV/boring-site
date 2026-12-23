# Boring: studio site

Code and assets for the Boring studio site, a Webflow project (**Boring**). Webflow holds the addresses; what each one shows loads from this repo.

## v2: the site
Everything under `v2/` is the site.
The path: Simon's title film, one beat of his lightspeed jump, the index of the work, the work.
- `v2/shell/boring.js` is loaded by every Webflow page (site-wide footer code). It reads the URL, shows the right piece in a full-bleed same-origin frame, and moves between them without a page load. The works have their own addresses; every other address goes to the index, so the old Webflow pages are only bare forwards.
- `v2/shell/jump.js` is the jump.
- `v2/scenes/`: `title`, `index`, `rovnerweb`, `alphabet`, `logo` (Rovner & Co), `cryologo` (CRYO). `brand` is off the site until it is rebuilt. To add a work: a folder here, a line in `WORK` at the top of `v2/scenes/index/js/index.js`, a line in `WORK` at the top of `v2/shell/boring.js`, its folder in `v2/tools/publish_cdn.sh`, and a Webflow page at its address.
- `v2/tools/publish_cdn.sh` commits what is live to the `cdn-a` branch (jsDelivr refuses a commit over 50 MB) and prints the hash. Webflow's footer pins it:
  `<script src=".../boring-site@<cdn-a>/v2/shell/boring.js" data-base=".../boring-site@<cdn-a>/v2/"></script>`
- The CRYO brand viewer's reference photos are not in this public repo; they are Webflow assets (`v2/tools/brand_refs.json`).
- `v2/source/`: originals kept for reference, not loaded by the site: the intro's source, the original lightspeed jump, and the logo files.
