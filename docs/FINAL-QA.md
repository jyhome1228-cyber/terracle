# TERRACLE — Final implementation review

Production candidate: https://jyhome1228-cyber.github.io/terracle/ . Original: https://kr.terracle.im/ . Recruitment redesign excluded.

H01–H25 source-level work recorded in Git history. Final responsive safeguards applied in f39c5f0b640e2590452e5061cfb1f5b7ce10d9b8. Do not mark H26–H46 fully passed: responsive changes are not viewport tests.

Static checks: five JSON files parse; English 364 and Chinese 511 dictionary entries, English keys covered by Chinese; 10 news articles per language with corresponding IDs, dates and cover image URLs; script/style tag counts checked. Main HTML still depends on Imweb CDN and original MSDS links. Shared layout and language routing implemented.

Release blockers: confirm current Incheon room and Dangjin addresses, Cr-EG/Cr-MEG nomenclature, re-Polyol Appearance field, plant capacity/status and approved claims. Obtain authorized independent MSDS files and Imweb image copies. Confirm actual contact backend requirement and privacy notice; current mailto is not server-side submission. Confirm booking ownership, time zone and actual meeting workflow. Verify third-party media and news source links/rights. Actual browser rendering at 360/390/430/768/1024/1280/1440/1920 widths across three languages, interaction tests, accessibility, performance, SEO, and Chrome/Safari/Edge tests remain open. Do not retire original website before these checks. Latest deployment must be checked independently.
