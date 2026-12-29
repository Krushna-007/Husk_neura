# Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
# No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
"""Which country a time zone is in, and the names of countries, for visitor statistics.
Writes public/stats/timezones.json.

Uses the zone table that comes with macOS and Linux, old names (Asia/Calcutta) included.
"""
import json
from pathlib import Path

ZONES = Path("/usr/share/zoneinfo")

country = {}
for line in (ZONES / "zone.tab").read_text().splitlines():
    if line and not line.startswith("#"):
        code, _, zone, *_ = line.split("\t")
        country[zone] = code

# "L target name": another name for the same clock. Only names that have no country yet.
links = [line.split()[1:3] for line in (ZONES / "tzdata.zi").read_text().splitlines() if line.startswith("L ")]
for _ in range(3):
    for target, name in links:
        if name not in country and target in country and "/" in name and not name.startswith("Etc/"):
            country[name] = country[target]

names = dict(
    line.split("\t")[:2]
    for line in (ZONES / "iso3166.tab").read_text().splitlines()
    if line and not line.startswith("#")
)

out = Path(__file__).parent.parent / "public" / "stats" / "timezones.json"
out.write_text(json.dumps({"zones": dict(sorted(country.items())), "names": names}, ensure_ascii=False, separators=(",", ":")))
print(len(country), "zones", {zone: country.get(zone) for zone in ("Asia/Calcutta", "Asia/Kolkata", "America/New_York", "Europe/Kiev", "US/Pacific", "UTC")})
