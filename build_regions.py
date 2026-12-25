"""Build the dashboard's offline road index. Run python build_regions.py from safera-app.
Optional argument: directory with the three cached input files (kec.sql, 71.sql, 06.sql).
No database required. SQL exports are only parsed as text.
"""
import json
import math
from pathlib import Path
import re
import sys
from urllib.request import urlopen

REVISION = '2c0d8c791af7ca55ee06d17b8f34813e8e6bf1b1'
SOURCE = f'https://raw.githubusercontent.com/cahyadsn/wilayah_boundaries/{REVISION}/db/'
ROOT = Path(__file__).resolve().parent
CITIES = {'11.71': 'Kota Banda Aceh', '11.06': 'Kabupaten Aceh Besar'}


def rows(key):
    if len(sys.argv) > 1:
        data = (Path(sys.argv[1]) / f'{key}.sql').read_text(encoding='utf8')
    else:
        path = 'kec/wilayah_boundaries_kec_11.sql' if key == 'kec' else f'kel/11/wilayah_boundaries_kel_11.{key}.sql'
        with urlopen(SOURCE + path, timeout=30) as response:
            data = response.read().decode('utf8')
    for line in data.splitlines():
        if not line.strip().startswith("('11."):
            continue
        code, name, path = re.match(r"\s*\('([^']+)','(.+?)',[^,]+,[^,]+,'(\[.+\])'\)", line).groups()
        yield code, name.replace("''", "'").replace("\\'", "'"), json.loads(path)


def midpoint(coords):
    # Local equirectangular distances, interpolated halfway along the road.
    scale = math.cos(math.radians(coords[0][1]))
    lengths = [math.hypot((x2-x)*scale, y2-y) for (x, y), (x2, y2) in zip(coords, coords[1:])]
    left = sum(lengths) / 2
    for (x, y), (x2, y2), length in zip(coords, coords[1:], lengths):
        if length and left <= length:
            return x + (x2-x)*left/length, y + (y2-y)*left/length
        left -= length
    return coords[-1]


def inside(x, y, rings):
    # Even-odd fill accounts for holes. Source coordinates are latitude first.
    hit = False
    for ring in rings:
        a, b = ring[-1]
        for c, d in ring:
            if (a > y) != (c > y) and x < b + (d-b)*(y-a)/(c-a):
                hit = not hit
            a, b = c, d
    return hit


def build():
    districts = {code: name for code, name, _ in rows('kec') if code[:5] in CITIES}
    polygons = []
    villages = {}
    for key in ['71', '06']:
        for code, name, coords in rows(key):
            villages[code] = name
            parts = coords if isinstance(coords[0][0][0], list) else [coords]
            for rings in parts:
                lat, lon = zip(*rings[0])
                polygons.append((min(lon), max(lon), min(lat), max(lat), code, rings))
    assert sum(code.startswith('11.71.') for code in villages) == 90
    roads = json.loads((ROOT / 'data/devkit/ways_risk.geojson').read_text(encoding='utf8'))['features']
    by_way = {}
    ambiguous = 0
    for road in roads:
        x, y = midpoint(road['geometry']['coordinates'])
        matches = {code for west, east, south, north, code, rings in polygons
                   if west <= x <= east and south <= y <= north and inside(x, y, rings)}
        ambiguous += len(matches) > 1
        by_way[road['properties']['way']] = matches.pop() if len(matches) == 1 else ''
    assert min(by_way) >= 0 and len(by_way) == len(roads), 'Expected unique non-negative way IDs'
    codes = sorted(set(by_way.values()) - {''})
    names = {code: name for code, name in {**CITIES, **districts, **villages}.items()
             if any(v.startswith(code) for v in codes)}
    lookup = {code: i for i, code in enumerate(codes)}
    ids = [lookup.get(by_way.get(i), -1) for i in range(max(by_way) + 1)]
    result = {'names': names, 'villages': codes, 'byWay': ids}
    (ROOT / 'src/regions.json').write_text(json.dumps(result, separators=(',', ':')) + '\n', encoding='utf8')
    print('Total', len(by_way), 'unassigned', list(by_way.values()).count(''), 'including overlaps', ambiguous)
    for city, name in CITIES.items():
        selected = [c for c in by_way.values() if c.startswith(city)]
        print(name, len(selected), 'roads in', len(set(selected)), 'villages,',
              len(set(c[:8] for c in selected)), 'districts')


if __name__ == '__main__':
    build()
