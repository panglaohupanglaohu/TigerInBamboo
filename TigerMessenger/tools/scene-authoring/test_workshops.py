"""Repeatable workshop checks; unique reports, no user-browser profile or service mutation."""
import argparse,datetime,json,os,pathlib,shutil,subprocess,sys,time
ROOT=pathlib.Path(__file__).resolve().parents[3]
def main():
 p=argparse.ArgumentParser();p.add_argument('--output');p.add_argument('--skip-browser',action='store_true');a=p.parse_args()
 stamp=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
 out=pathlib.Path(a.output).resolve() if a.output else ROOT/'TigerMessenger/artifacts/workshop-tests'/stamp
 out.mkdir(parents=True,exist_ok=False)
 node=os.environ.get('NODE_PATH_BIN') or shutil.which('node') or str(pathlib.Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node')
 report={'at':stamp,'output':str(out),'checks':[],'browserIsolation':'new non-persistent Playwright context; never user profile'}
 suites=[('learning-snapshot',[sys.executable,'TigerMessenger/tests/learning_snapshot_test.py']),('unit',[node,'--test',*[f'TigerMessenger/tests/{n}.test.mjs' for n in ['capability-evolution','capability-lineage','capability-tree','battle-pipeline','nav-vendor-swap','nav-parity','nav-fine-portals','nav-traffic','nav-footing','fx-pipeline','fx-fire','fx-hallway','fx-sediment-projectiles','frontier-unlock','fx-camera-flight','scan','learn-queue-metric-gap','mountain-evolve','mountain-ground','mountain-arena','mountain-palette','mountain-seeds','mountain-adopt','experience-unified','system-workshop','layer-focus','auto-preload','capability-maturity','recent-additions','code-library-catalog','pipeline-execution','pipeline-engine','experiment-session','game-entry-ui','viewport-orbit','capability-scanner','capability-library','learning-declaration','learning-snapshot','learning-cache','learning-diff','learning-line-groups','learning-backlog','learning-backlog-deliveries','object-path-spacing','object-scene-lib','practice-targets','gscene-perceptual','reacode-file-status','learning-video-card','pipeline-model','scene-authoring','target-canopy-candidate','apostles-stable-wait','apostles-surface-checks','apostles-terrain-pipeline','apostles-compare','apostles-measure-pick','relief-parity','relief-pipeline','relief-arena','relief-candidate','relief-panel','relief-evidence-registry','capability-contracts','contract-verify','auto-assemble','building-prefab-socket','building-joint-wfc','building-pipeline','building-candidate','building-crystal','building-replace','terrain-building-chain','lightlife-grafts','lightlife-parity','lightlife-arena','seed-report','seed-report-panel','defaults-registry','defaults-ui','defaults-hook','before-after','registry-caps','registry-practice-caps','p4-registry-caps','p4c-rebuilds','p5-registry-caps','reg-parity-a','reg-parity-b','reg-parity-c','reg-parity-d','planet-caps','workshop-caps','gap-parity','video-verdicts']]]),('video-verdicts-py',[sys.executable,'TigerMessenger/tests/video_verdicts_test.py']),('source-bridge',[sys.executable,'TigerMessenger/tests/source_bridge_test.py']),('watchdog',[sys.executable,'TigerMessenger/tests/watchdog_test.py'])]
 suites.append(('refactor-code',[node,'--test',*[f'townscaper-web/REACodeRefactoring/tests/{n}.mjs' for n in ['capability-grid-contours','soft-continuous','scene-enhancement','view-combinations','comparison-pages','video-cycle-metrics','mip-chain','mip-ground','outline-pass','outline-painted','paint-normal','view-post-extras','sprite-atlas','atlas','atlas-crossleaf','trajectory-trace','nav-diagnostic-geometry','node-graph-runtime','node-graph-serialize','node-graph-editor','house-char','battle-c01','c02-bn-fx-b','c03-battle','battle-g3','prefab-socket']]]))
 suites.append(('scene-growth',[node,'--test','TigerMessenger/tests/scene-growth.test.mjs']))
 if not a.skip_browser:suites.append(('browser',[node,'TigerMessenger/tests/workshops-browser.mjs',str(out)]));suites.append(('browser:before-after',[node,'TigerMessenger/tests/before-after-browser.mjs']));suites.append(('browser:video-verdict',[node,'TigerMessenger/tests/video-verdict-browser.mjs']))
 for name,command in suites:
  start=time.monotonic()
  try:
   r=subprocess.run(command,cwd=ROOT,capture_output=True,text=True,timeout=900)
   (out/(name+'.log')).write_text(r.stdout+'\n'+r.stderr)
   report['checks'].append({'name':name,'status':'PASS' if r.returncode==0 else 'FAIL','exitCode':r.returncode,'seconds':round(time.monotonic()-start,2)})
  except (OSError,subprocess.TimeoutExpired) as e:
   report['checks'].append({'name':name,'status':'BLOCKED','error':type(e).__name__})
  (out/'summary.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
 print(json.dumps(report,ensure_ascii=False,indent=2));return int(any(c['status']!='PASS' for c in report['checks']))
if __name__=='__main__':sys.exit(main())
