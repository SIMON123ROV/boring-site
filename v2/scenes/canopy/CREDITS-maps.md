# Planet maps: sources and licences

Every world is built from public planetary data, fetched from the original data holder, then rearranged and regraded so it is our world and not the one in the data. No AI imagery in any of them. Licence notes were read on 2026-12-22 on the pages linked.

| Where it is used | Source | Holder | Terms as stated by the holder |
|---|---|---|---|
| `seat/img/quarry.webp`, `seat/img/planet-home.webp` (ground colour) | Mars Viking Colorized Global Mosaic 232 m (MDIM 2.1), a window of it read as map tiles from NASA Mars Trek. Record: https://astrogeology.usgs.gov/search/map/mars_viking_colorized_global_mosaic_232m | NASA / JPL / USGS Astrogeology | Access constraints: "Public domain". Use constraints: none |
| `seat/img/quarry.webp`, and the canyon scar in both Quarry images (relief) | Mars MGS MOLA DEM 463 m, two windows by range request from https://planetarymaps.usgs.gov/mosaic/Mars_MGS_MOLA_DEM_mosaic_global_463m.tif. Record: https://astrogeology.usgs.gov/search/map/mars_mgs_mola_dem_463m | NASA / GSFC MOLA Science Team / USGS Astrogeology | "CC0 (public domain)". Use constraints: none |
| `seat/img/planet-home.webp` (whole-globe relief) | MOLA MEGDR, 16 pixels per degree, https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/ | NASA Planetary Data System, Geosciences Node | "Data sets archived in the PDS are in the public domain" (https://pds-geosciences.wustl.edu/faq.html) |
| `seat/img/planet-rovner.webp` (clouds only) | VIIRS / Suomi NPP Corrected Reflectance (True Colour), through https://gibs.earthdata.nasa.gov. The great storm: Typhoon Hagibis over open sea, 8 October 2019. The grain of the outer bands: six days between 2016 and 2022 over the open Pacific and Southern Ocean | NASA GIBS, part of ESDIS | NASA "promotes full and open sharing of data" and asks for the acknowledgement below (https://nasa-gibs.github.io/gibs-api-docs/) |
| `canopy/img/giant.webp` (the ringed giant's cloud tops) | Cassini's Best Maps of Jupiter, cylindrical, PIA07782, https://science.nasa.gov/photojournal/cassinis-best-maps-of-jupiter-cylindrical-map/ | NASA / JPL / Space Science Institute | NASA media guidelines: generally not subject to copyright in the United States (https://www.nasa.gov/nasa-brand-center/images-and-media/). JPL image policy: any purpose without prior permission unless a caption says otherwise; credit required (https://www.jpl.nasa.gov/jpl-image-use-policy). The caption carries a credit line and no copyright notice |
| `canopy/img/ice-*.webp`, `canopy/img/still*.webp`, `seat/img/planet-cryo.webp` (cracks and tone) | Europa Voyager and Galileo SSI Global Mosaic 500 m, https://astrogeology.usgs.gov/search/map/europa_voyager_galileo_ssi_global_mosaic_500m | NASA / JPL / USGS Astrogeology | Access constraints: none. Use constraints: none |
| the same files (relief) | An Enceladus Cassini ISS global mosaic. See the note below | NASA / JPL / Space Science Institute / USGS Astrogeology | The USGS records say "Public domain" (110 m, https://astrogeology.usgs.gov/search/map/enceladus_cassini_global_mosaic_110m) and "None" (100 m, https://astrogeology.usgs.gov/search/map/enceladus-cassini-global-mosaic-100m-schenk); both ask that the authors are cited |

## Credit lines

- NASA/JPL/USGS Astrogeology Science Center (Viking, MOLA, Europa, Enceladus).
- NASA/JPL/Space Science Institute (Cassini).
- We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS).

NASA, JPL and USGS do not endorse this site or anything on it, and none of their marks may be used here.

## What was changed

- **Quarry.** A little-known stretch of northern highland (11 to 37 E, 31 to 47 N), mirrored, its round craters silted up, its colour thrown into sandstone. The scar is real canyon relief from western Valles Marineris, straightened, scaled down, made shallower and laid along a new line. The globe carries the same scar on the same ground. Rendered offline with a height-field ray march: sun shadows, dust haze at the limb.
- **Rovner & Co.** One real cyclone, enlarged about four times, turned, and set on an empty black sea. The bands trailing out of it are ours, broken up with real cloud. No coast and no recognisable sky. The sea, the light and the line of lamps are ours.
- **CRYO.** The canopy uses the maps as they are, in its own grade, with one visible frame edge from the source mosaic healed. The chart globe uses the same maps with the fine ridges softened and the large dark regions pushed, and its long fractures are drawn by us, so it still reads at chart size.
- **The ringed giant.** The half of the map away from the great spot, closed on itself, turned over and recoloured. The rings are ours.

## Open point

The Enceladus source file came with the earlier arrival study, which recorded it only as "Cassini ISS 100 m". It was compared with the three versions USGS hosts now: it is the same moon but not an exact copy of any of them. All the records found are free to use.
