# Terracle multilingual news RSS

- Korean: https://terracle.im/rss.xml
- English: https://terracle.im/rss-en.xml
- Chinese: https://terracle.im/rss-zh.xml

Feeds use public site news titles, short summaries, publication dates, source attributions, categories and stable article URLs. They do not republish third-party article bodies. Data sources: news-data.json, i18n/news-en.json, i18n/news-zh.json.

When editing news locally, run python3 tools/generate_rss.py and include all three feed XML files in the same commit. The GitHub Actions workflow also regenerates and validates feeds on news updates. If necessary it commits just the feeds and requests a branch-based Pages build, then verifies the live feed bytes. Any API permission or build failure is reported in the run; if that happens regenerate and include the feeds in the next ordinary push. No new secret, GA4 measurement ID, or deployment-source change is required.

Naver Search Advisor: Request > RSS submission, submit https://terracle.im/rss.xml. Feed registration and subsequent crawling must be checked in the account. The main sitemap remains separate from RSS. IndexNow also watches news source changes and notifies verified news listing URLs.
