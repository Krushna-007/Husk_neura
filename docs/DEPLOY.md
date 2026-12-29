# Going online

`./scripts/deploy.sh` tests, builds, keeps a copy of the version before and uploads the new one. `./scripts/deploy.sh --dry` only lists
changes.

## Visitors

The site counts its own visits: `src/lib/visits.ts` sends them and `public/stats` keeps them in a SQLite file beside the
site. The page at `/stats/` shows visitors, sources, countries, pages, time and what people did. No cookies, no names, no
addresses: the code for a visitor changes every day. Set its password once, on the server:

```bash
php ~/neura-huskml.maverickspectrum.com/stats/set-password.php
```

Give links you share a name to see them apart: `?utm_source=linkedin&utm_campaign=launch`.
