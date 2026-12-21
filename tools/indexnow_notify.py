"""Submit only public, verified static URLs after deployment. IndexNow is not an indexing guarantee."""
import json, pathlib, sys, time, os, subprocess, urllib.request, urllib.error, xml.etree.ElementTree as ET

BASE = 'https://terracle.im/'
KEY = '20d1a0ad93d5e13c59f5ded8bd03717b'
ROOT = pathlib.Path(__file__).resolve().parents[1]
NS = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
HEADERS = {'User-Agent': 'Terracle-IndexNow/1.0'}
def fetch(url):
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=15) as res:
        if res.status != 200:
            raise ValueError(str(res.status))
        return res.read()
def urls(data):
    return set(x.text for x in ET.fromstring(data).findall('s:url/s:loc', NS))
expected = urls((ROOT/'sitemap.xml').read_bytes())
for attempt in range(12):
    try:
        if fetch(BASE+KEY+'.txt').decode('utf-8').strip() != KEY:
            raise ValueError('IndexNow key not live')
        if urls(fetch(BASE+'sitemap.xml')) != expected:
            raise ValueError('Live sitemap differs from repository')
        for lang in ('en', 'zh'):
            if b'data-international-version="20261221-international-1"' not in fetch(BASE+lang+'/'):
                raise ValueError('Localized homepage is not live: '+lang)
        break
    except (OSError, ValueError, ET.ParseError) as err:
        print(f'Waiting for live deployment ({attempt+1}/12): {err}', flush=True)
        if attempt == 11:
            sys.exit('Deployment is not verified; no submission made.')
        time.sleep(25)
# Submit the static content that actually changed in this international release,
# plus known public AEO reference pages. Verify each is reachable first.
candidates = sorted(u for u in expected if u == BASE or u in (BASE+'en/', BASE+'zh/') or u.startswith(BASE+'knowledge/'))
# For later pushes notify only changed pages. A fresh key or explicit manual run
# submits the initial verified static catalog.
if os.environ.get('GITHUB_EVENT_NAME') == 'push':
    event = json.loads(pathlib.Path(os.environ['GITHUB_EVENT_PATH']).read_text())
    before = event.get('before', '')
    if before and before != '0'*40:
        try:
            changed = subprocess.check_output(['git','diff','--name-only',before,'HEAD'],cwd=ROOT,text=True).splitlines()
        except subprocess.CalledProcessError:
            sys.exit('Cannot determine changed URLs; manually dispatch if needed.')
        if KEY+'.txt' not in changed:
            changed_urls = {BASE+p.removesuffix('index.html') for p in changed if p.endswith('index.html')}
            candidates = [u for u in candidates if u in changed_urls]
if not candidates:
    print('No changed static URLs to notify.')
    sys.exit(0)
verified = []
for url in candidates:
    try:
        html = fetch(url)
        if b'<h1' in html.lower():
            verified.append(url)
        else:
            print(f'Skip unexpected response: {url}')
    except (OSError, ValueError) as err:
        print(f'Skip unreachable page: {url} ({err})')
if not verified:
    sys.exit('No URLs verified; submission skipped.')
payload = json.dumps({'host': 'terracle.im', 'key': KEY, 'keyLocation': BASE+KEY+'.txt', 'urlList': verified}).encode('utf-8')
request = urllib.request.Request('https://api.indexnow.org/indexnow', data=payload,
    headers={'Content-Type': 'application/json; charset=utf-8', **HEADERS}, method='POST')
try:
    with urllib.request.urlopen(request, timeout=30) as res:
        print(f'IndexNow HTTP {res.status}: {len(verified)} verified URLs notified. Acceptance is not indexing.')
except urllib.error.HTTPError as err:
    print(f'IndexNow HTTP {err.code}: {err.read(500).decode(errors="replace")}')
    raise
