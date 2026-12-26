# Position de chaque capitale, pour centrer la carte. À la main :
# python3 scripts/capitales-lieux.py <ne_10m_populated_places_simple.geojson> (Natural Earth)
import json, sys, unicodedata
norme = lambda t: ''.join(c for c in unicodedata.normalize('NFD', (t or '').lower()) if c.isalpha())
pays = json.load(open('site/data/pays.json'))
FIX = {'SDS': 'SSD', 'PSX': 'PSE', 'KOS': 'UNK', 'SAH': 'ESH'}
lieux = {}
for f in json.load(open(sys.argv[1]))['features']:
    p = f['properties']; a = FIX.get(p['adm0_a3'], p['adm0_a3'])
    if p['featurecla'].startswith('Admin-0 capital'):
        lieux.setdefault(a, []).append(p)
res = {}
for k, p in pays.items():
    l = lieux.get(k)
    if not l: continue
    # La première ville citée par la fiche l'emporte (Pretoria avant les autres sièges).
    cite = norme(p['capitale'])
    place = lambda x: min((cite.find(n) for n in (norme(x['name']), norme(x.get('nameascii'))) if n and n in cite), default=-1)
    meme = sorted((x for x in l if place(x) >= 0), key=place)
    # La capitale officielle d'abord, les sièges « alternatifs » ensuite.
    x = (meme or sorted(l, key=lambda x: (x['featurecla'] != 'Admin-0 capital', -x['pop_max'])))[0]
    # Capitale transférée, absente de Natural Earth : on garde le centre du pays.
    if k == 'GNQ': p.pop('cap', None); continue
    res[k] = [round(x['longitude'], 2), round(x['latitude'], 2)]
    p['cap'] = res[k]
json.dump(res, open('scripts/manual/capitales-lieux.json', 'w'), separators=(',', ':'))
json.dump(pays, open('site/data/pays.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(res), 'sur', len(pays), '| sans :', [pays[k]['nom'] for k, p in pays.items() if p.get('onu') and k not in res])
for k in ['FRA','USA','RUS','BRA','CHN','DZA','ZAF','BOL','ISR','PSE','CIV','TZA','GNQ','SWZ']: print(k, pays[k]['capitale'], res.get(k))
