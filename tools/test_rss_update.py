"""Test a simulated news update without modifying or publishing repository data."""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PAIRS = [('news-data.json','rss.xml'),('i18n/news-en.json','rss-en.xml'),('i18n/news-zh.json','rss-zh.xml')]

def call(root, *args, expected=0):
    p = subprocess.run([sys.executable, str(root/'tools/generate_rss.py'), *args], capture_output=True, text=True)
    assert (p.returncode == 0) == (expected == 0), p.stdout + p.stderr
    return p

with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    for name in ['tools/generate_rss.py', *[n for pair in PAIRS for n in pair]]:
        target=root/name
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(ROOT/name,target)
    call(root,'--check')
    for src,feed in PAIRS:
        path=root/src
        items=json.loads(path.read_text(encoding='utf-8'))
        item=dict(items[0])
        item.update(id=max(int(x['id']) for x in items)+1,date='2099.01.01',title='RSS regression fixture — never publish',summary=['Temporary fixture only'])
        items.append(item)
        path.write_text(json.dumps(items,ensure_ascii=False),encoding='utf-8')
    call(root,'--check',expected=1)
    call(root)
    call(root,'--check')
    for src,feed in PAIRS:
        items=ET.parse(root/feed).findall('channel/item')
        assert len(items)==len(json.loads((root/src).read_text(encoding='utf-8')))
        assert items[0].findtext('title')=='RSS regression fixture — never publish'
        assert len({i.findtext('guid') for i in items})==len(items)
        print(f'{feed}: simulated update, stale detection, ordering, unique GUID, regeneration and validation PASS ({len(items)} items in temporary fixture)')
print('Production files untouched; real news-change push and Pages publication remain a separate end-to-end check.')
