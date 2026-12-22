import json, urllib.request
with urllib.request.urlopen('http://localhost:8931/api/evolution/state', timeout=10) as r:
    d = json.load(r)
print('assets', [a.get('id') for a in d.get('assets', [])])
anzhi = [a for a in d.get('assets', []) if a.get('id') == 'anzhi']
print('anzhi_asset', anzhi[0].get('name') if anzhi else None)
print('anzhi_gens', [(g.get('genId'), g.get('gen'), g.get('status')) for g in d.get('generations', []) if g.get('assetId') == 'anzhi'])
print('anzhi_live', [x for x in d.get('live', []) if x.get('assetId') == 'anzhi'])
print('plants_live', [x for x in d.get('live', []) if 'plants' in str(x.get('assetId'))])
print('queue', d.get('queue'))
