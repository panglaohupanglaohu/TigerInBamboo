from pathlib import Path
s=Path('../../tests/courier-clipping-audit-browser.mjs').read_text().replace("'--use-angle=swiftshader', '--enable-unsafe-swiftshader'","'--use-angle=metal', '--disable-gpu-sandbox', '--ignore-gpu-blocklist'").replace('await frames(page, 40);','await frames(page, 3);').replace('await frames(page, 20);','await frames(page, 3);').replace('await frames(page, 12);','await frames(page, 2);').replace('await frames(page, 10);',"""console.log('targets',await page.evaluate(()=>__tmSceneTargets().map(t=>t.id)));""").replace('const r = await walkRegion(page, id);',"""await page.screenshot({path:path.join(out,id+'.png')});
        const r = await walkRegion(page, id);""")
Path('quick.mjs').write_text(s)
