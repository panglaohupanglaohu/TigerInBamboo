from pathlib import Path
import tempfile, shutil, subprocess, sys
def check(folder,success=True):
    r=subprocess.run([sys.executable,'-O','verify.py',str(folder)])
    if (r.returncode==0)!=success: raise SystemExit("unexpected verification outcome")
def install(src,dst):
    shutil.copy2(src/'index.html',dst/'index.html')
    shutil.copytree(src/'runtime',dst/'runtime',dirs_exist_ok=True,ignore=shutil.ignore_patterns('game-*.js'))
    import json
    name=json.loads((src/'runtime/build.json').read_text())['file']
    shutil.copy2(src/'runtime'/name,dst/'runtime'/name)
    check(dst)
with tempfile.TemporaryDirectory() as d:
    dst=Path(d)
    install(Path('stage'),dst)
    with next((dst/'runtime').glob('game-*.js')).open('ab') as f: f.write(b'!')
    check(dst,False)
    install(Path('../../..'),dst)
