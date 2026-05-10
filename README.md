# Where should Greenwich have been?

A what-if exploration of standard-time meridians: drag the prime meridian and
watch which countries gain or lose a 15° meridian on their territory.

**Live: <https://mame.github.io/best-greenwich/>**

![preview](docs/og.png)

## Local development

```sh
npm ci          # install
npm run serve   # http://localhost:8765/
npm test        # in another shell
```

## Regenerating `docs/world.topo.json`

```sh
npm run build   # fetches Natural Earth 1:10m and re-runs topojson conversion
```

## Data

Country geometry from
[Natural Earth 1:10m Admin 0 — Countries](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/)
(Public Domain), via the
[nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector)
GeoJSON mirror.
