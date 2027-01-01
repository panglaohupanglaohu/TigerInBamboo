from pathlib import Path
import json,hashlib
root=Path('../..')
b=json.loads((root/'runtime/build.json').read_text())
print(b.keys())
print('entry',b['file'],b['file'] in (root/'index.html').read_text(),hashlib.sha256((root/'runtime'/b['file']).read_bytes()).hexdigest()==b['sha256'])
for k,v in b.items():
 if type(v)==list and v:print(k,len(v),v[0])
import gzip
for f in b['packedData']:
 z=(root/'runtime'/f['file']).read_bytes()
 assert len(z)==f['bytes'] and hashlib.sha256(gzip.decompress(z)).hexdigest()==f['sha256'],f
print('packed OK',sum(f['bytes'] for f in b['packedData']), 'raw',sum(f['rawBytes'] for f in b['packedData']))
