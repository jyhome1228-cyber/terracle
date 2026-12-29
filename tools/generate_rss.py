"""Generate localized RSS 2.0 feeds from Terracle's public news JSON."""
import argparse
import json
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from pathlib import Path
from urllib.parse import urlencode
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://terracle.im/'
KST = timezone(timedelta(hours=9))
ATOM = 'http://www.w3.org/2005/Atom'
ET.register_namespace('atom', ATOM)
LOCALES = {
    'ko': ('news-data.json', 'rss.xml', 'ko', '테라클 뉴스', '테라클의 화학적 재활용, 자원순환 및 기업 관련 공개 보도자료와 뉴스 요약.', '출처'),
    'en': ('i18n/news-en.json', 'rss-en.xml', 'en', 'Terracle News', 'Public news summaries about Terracle, chemical recycling and resource circularity.', 'Source'),
    'zh': ('i18n/news-zh.json', 'rss-zh.xml', 'zh-cn', 'Terracle 新闻', 'Terracle企业、化学回收及资源循环相关公开新闻摘要。', '来源'),
}

def route(lang, article=None):
    if article is None:
        return BASE + ('' if lang == 'ko' else lang + '-') + 'news.html'
    q = {'page': 'news'}
    if article is not None:
        q['article'] = str(article)
    if lang != 'ko':
        q['lang'] = lang
    return BASE + '?' + urlencode(q)

def date_of(item):
    return datetime.strptime(item['date'], '%Y.%m.%d').replace(tzinfo=KST)

def generate(lang, config):
    src, dest, code, title, description, source_label = config
    items = json.loads((ROOT / src).read_text(encoding='utf-8'))
    if not isinstance(items, list) or not items:
        raise ValueError('Empty news feed: ' + src)
    ids = [str(int(x['id'])) for x in items]
    if len(set(ids)) != len(ids):
        raise ValueError('Duplicate article ids: ' + src)
    ordered = sorted(items, key=lambda item: (date_of(item), int(item['id'])), reverse=True)
    root = ET.Element('rss', version='2.0')
    channel = ET.SubElement(root, 'channel')
    for key, value in [('title', title), ('link', route(lang)), ('description', description), ('language', code), ('lastBuildDate', format_datetime(date_of(ordered[0])))]:
        ET.SubElement(channel, key).text = value
    ET.SubElement(channel, '{'+ATOM+'}link', {'href': BASE+dest, 'rel':'self','type':'application/rss+xml'})
    for article in ordered:
        if not str(article.get('title','')).strip():
            raise ValueError('Missing article title in '+src)
        url = route(lang, int(article['id']))
        summary = article.get('summary', [])
        if isinstance(summary, str):
            summary = [summary]
        summary = ' '.join(str(x).strip() for x in summary if str(x).strip())
        if not summary:
            raise ValueError('Missing news summary in '+src)
        # Republish the site's short summary, not third-party article bodies.
        source = str(article.get('source','')).strip()
        if source:
            summary += ' ('+source_label+': '+source+')'
        element = ET.SubElement(channel, 'item')
        for key, value in [('title',article['title']), ('link',url), ('description',summary), ('pubDate',format_datetime(date_of(article)))]:
            ET.SubElement(element, key).text = value
        ET.SubElement(element, 'guid', {'isPermaLink':'true'}).text = url
        if article.get('category'):
            ET.SubElement(element, 'category').text = str(article['category'])
    ET.indent(root, space='  ')
    xml = ET.tostring(root, encoding='utf-8', xml_declaration=True) + b'\n'
    assert len(ET.fromstring(xml).findall('channel/item')) == len(items)
    return dest, xml

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Fail if committed feeds are stale.')
    args = parser.parse_args()
    for lang, config in LOCALES.items():
        dest, xml = generate(lang, config)
        target = ROOT / dest
        if args.check:
            if not target.exists() or target.read_bytes() != xml:
                raise SystemExit('Outdated feed: '+dest)
        else:
            target.write_bytes(xml)
        print(f'{dest}: {len(ET.fromstring(xml).findall("channel/item"))} items')

if __name__ == '__main__':
    main()
