from pathlib import Path
import json,hashlib
D=Path(__file__).resolve().parent
root=Path('evolution-lab/generations/creek-r1/files/frontend')
def put(rel,lines):
 f=root/rel
 f.parent.mkdir(exist_ok=True,parents=True)
 f.write_text('\n'.join(lines)+'\n')
for key,rel in [('snow','js/interactive/atmosphere.js'),('family','js/main.js')]:
 f=Path('frontend')/rel
 assert hashlib.sha256(f.read_bytes()).hexdigest()==json.loads((D/(key+'.json')).read_text())['base']
 lines=f.read_text().splitlines()
 repl=(D/(key+'.txt')).read_text().splitlines()
 if key=='snow':lines[211:217]=repl+(D/'bank.txt').read_text().splitlines()
 else:
  assert len(repl)==3
  for i,code in zip([215,304,307],repl):lines[i-1]='    '+code.strip()
 put(rel,lines)
rel='assets/swampTiger/tigerSkinV3.js'
diff=json.load(open('evolution-lab/generations/tiger-skin-g54-mxy2x0ex/meta.json'))['diff']
old,new=[line[1:] for line in diff.splitlines() if line[1:].startswith('const GIRDLE =')]
src=(Path('frontend')/rel).read_text()
assert old in src
put(rel,src.replace(old,new).splitlines())
html=Path('frontend/tiger.html').read_text().replace('<head>','<head>\n  <base href="/">').replace('src="js/main.js"','src="/frontend/evo/creek-r1/js/main.js"')
put('tiger.html',html.splitlines())
