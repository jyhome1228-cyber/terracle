"""Notify IndexNow of deployed Terracle content changes, including query-based pages."""
import json
import os
import pathlib
import subprocess
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit, quote

BASE = 'https://terracle.im/'
KEY = '20d1a0ad93d5e13c59f5ded8bd03717b'
ROOT = pathlib.Path(__file__).resolve().parents[1]
NS = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
HEADERS = {'User-Agent': 'Terracle-IndexNow/2.0', 'Cache-Control': 'no-cache'}
SELF = 'tools/indexnow_notify.py'

def fetch(url):
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=15) as res:
        if res.status != 200:
            raise ValueError(f'{url}: HTTP {res.status}')
        if urlsplit(res.geturl()).netloc != 'terracle.im':
            raise ValueError(f'Unexpected redirect: {url}')
        return res.read()

def urls(data):
    result = set()
    for node in ET.fromstring(data).findall('s:url/s:loc', NS):
        if node.text:
            u = node.text.strip()
            p = urlsplit(u)
            if p.scheme == 'https' and p.netloc == 'terracle.im' and not p.fragment:
                result.add(u)
    return result

def source_path(url):
    path = urlsplit(url).path.lstrip('/')
    return path + 'index.html' if not path or path.endswith('/') else path

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)

def same_html(url):
    source = ROOT / source_path(url)
    if not source.is_file():
        raise ValueError(f'No local source for {url}')
    live = fetch(url)
    if live.replace(b'\r\n', b'\n') != source.read_bytes().replace(b'\r\n', b'\n'):
        raise ValueError(f'Live page differs from checkout: {url}')
    return url

def verify_removed(url):
    try:
        fetch(url)
    except urllib.error.HTTPError as err:
        if err.code in (404, 410):
            return url
        raise
    print(f'Skip removed sitemap entry still serving content: {url}', flush=True)
    return None

def main():
    expected = urls((ROOT/'sitemap.xml').read_bytes())
    if not expected:
        sys.exit('Sitemap contains no valid URLs.')
    changed = set()
    removed = set()
    candidates = set(expected)
    if os.environ.get('GITHUB_EVENT_NAME') == 'push':
        event = json.loads(pathlib.Path(os.environ['GITHUB_EVENT_PATH']).read_text())
        before = event.get('before', '')
        if before and before != '0'*40:
            changed = set(git('diff', '--name-only', before, 'HEAD').decode().splitlines())
            previous = urls(git('show', f'{before}:sitemap.xml')) if 'sitemap.xml' in changed else expected
            removed = previous - expected
            # Key changes establish the complete public catalog; routine pushes only notify changed URLs.
            if KEY+'.txt' not in changed:
                candidates = set(expected - previous)
                candidates.update(u for u in expected if source_path(u) in changed)
                news_sources = {'news-data.json', 'i18n/news-en.json', 'i18n/news-zh.json'}
                if changed & news_sources:
                    candidates.update(u for u in expected if urlsplit(u).query.startswith('page=news'))
                # Query routes all share index.html and the same client-side runtime.
                shared = any(p.startswith('assets/') or ('/' not in p and p.endswith(('.js', '.css'))) for p in changed)
                if shared:
                    candidates.update(expected)
    if not candidates and not removed:
        print('No content URLs changed; nothing to notify.')
        return
    # Verify the deployed key, sitemap and changed HTML before submitting.
    # Query routes map to the root index.html but are tested at their own URLs.
    for attempt in range(12):
        try:
            if fetch(BASE+KEY+'.txt').decode('utf-8').strip() != KEY:
                raise ValueError('IndexNow key not live')
            if urls(fetch(BASE+'sitemap.xml')) != expected:
                raise ValueError('Live sitemap differs from checkout')
            with ThreadPoolExecutor(max_workers=6) as pool:
                verified = list(pool.map(same_html, sorted(candidates)))
                deleted = [u for u in pool.map(verify_removed, sorted(removed)) if u]
                # Verify changed text assets as well, rather than pinging before
                # the public client-side content update has been deployed.
                text_assets = [p for p in changed if (ROOT/p).is_file() and ((p.endswith(('.js', '.css')) and (p.startswith('assets/') or '/' not in p)) or p in {'news-data.json', 'i18n/news-en.json', 'i18n/news-zh.json'})]
                def verify_asset(p):
                    if fetch(BASE+quote(p, safe='/')).replace(b'\r\n', b'\n') != (ROOT/p).read_bytes().replace(b'\r\n', b'\n'):
                        raise ValueError(f'Live asset differs from checkout: {p}')
                list(pool.map(verify_asset, text_assets))
            break
        except (OSError, ValueError, ET.ParseError) as err:
            print(f'Waiting for live deployment ({attempt+1}/12): {err}', flush=True)
            if attempt == 11:
                sys.exit('Deployment not verified; no submission made.')
            time.sleep(25)
    notified = sorted(set(verified + deleted))
    if not notified:
        print('No verified URLs to notify.')
        return
    for offset in range(0, len(notified), 10000):
        batch = notified[offset:offset+10000]
        payload = json.dumps({'host': 'terracle.im', 'key': KEY, 'keyLocation': BASE+KEY+'.txt', 'urlList': batch}).encode('utf-8')
        request = urllib.request.Request('https://api.indexnow.org/indexnow', data=payload, headers={'Content-Type': 'application/json; charset=utf-8', **HEADERS}, method='POST')
        try:
            with urllib.request.urlopen(request, timeout=30) as res:
                if res.status not in (200, 202):
                    raise ValueError(f'Unexpected response: {res.status}')
                print(f'IndexNow HTTP {res.status}: {len(batch)} verified URLs notified. Acceptance is not indexing.')
        except urllib.error.HTTPError as err:
            print(f'IndexNow HTTP {err.code}: {err.read(500).decode(errors="replace")}')
            raise

if __name__ == '__main__':
    main()
