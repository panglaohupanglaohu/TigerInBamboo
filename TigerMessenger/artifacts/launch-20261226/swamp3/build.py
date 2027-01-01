from pathlib import Path
import json,subprocess,gzip,hashlib
r=Path('../../..')
p=r/'runtime/build.json';a=json.loads(p.read_text())
bins={x['file']:(r/'runtime'/x['file']).read_bytes() for x in a['packedData']}
subprocess.run(['node','tools/pages-build/build.mjs'],cwd=r,check=True)
b=json.loads(p.read_text())
for k in ['packedData','preservedSourceUrls']:
 if sorted(a[k],key=str)==sorted(b[k],key=str):b[k]=a[k]
p.write_text(json.dumps(b,ensure_ascii=False,indent=2)+'\n')
for x in b['packedData']:
 f=r/'runtime'/x['file'];z=f.read_bytes();raw=gzip.decompress(z)
 assert hashlib.sha256(raw).hexdigest()==x['sha256']
 old=bins.get(x['file'])
 if old and old!=z and len(old)==len(z) and gzip.decompress(old)==raw:f.write_bytes(old)
assert hashlib.sha256((r/'runtime'/b['file']).read_bytes()).hexdigest()==b['sha256']
