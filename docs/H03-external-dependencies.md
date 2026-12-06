# H03 — External dependency audit

Date: 2026-12-06 KST. Scope: corporate site, recruitment assets recorded but excluded from migration changes.

## Main HTML external URL inventory (unique)
- Imweb CDN: 15 (13 corporate, 2 recruitment backgrounds)
- Nineworks CDN: 19
- Press images: 4 (MoneyToday, Platum, Newsquest, Hyundai Motor Group)
- Original English and Chinese domain links: 2; language JavaScript may rewrite links, verify with and without JS.
- Vimeo player: 1; YouTube embed/watch/search: 3; Google Calendar appointment schedule: 1; Google Maps embed: 1.
- News JSON: 13 unique Nineworks CDN URLs in each language file; not additive across languages.
- Font stacks specify Pretendard, Noto Sans KR and Noto Sans SC; verify actual font loading across platforms and review licenses before self-hosting.
- Local translation, news JSON and SVG assets already exist.
- Contact uses mailto, not a server-side submission service.

## Imweb asset manifest
1. https://cdn.imweb.me/upload/S2023030963558ef55ba8e/84d0650b9cfe2.jpg
2. https://cdn.imweb.me/upload/S2023030963558ef55ba8e/11da549041136.jpg
3. https://cdn.imweb.me/upload/S2023030963558ef55ba8e/02e718d5c1a07.png
4. https://cdn.imweb.me/upload/S20251117d55057592d551/4704cd4c4f451.png
5. https://cdn.imweb.me/upload/S20251117d55057592d551/b4e749bc8fb0d.png
6. https://cdn.imweb.me/upload/S20251117d55057592d551/ca7fee1881a27.png
7. https://cdn.imweb.me/upload/S20251117d55057592d551/aaf0ff469a8e5.png
8. https://cdn.imweb.me/upload/S20251117d55057592d551/3b9b79301217f.png
9. https://cdn.imweb.me/upload/S20251117d55057592d551/9e9a55654e92b.png
10. https://cdn.imweb.me/upload/S20251117d55057592d551/1e3e0ce8be6fd.jpg
11. https://cdn.imweb.me/upload/S20251117d55057592d551/af16546b3e25d.png
12. https://cdn.imweb.me/upload/S20251117d55057592d551/97975d42d4f80.png
13. https://cdn.imweb.me/upload/S20251117d55057592d551/25479e38b5a9f.png
14. https://cdn.imweb.me/upload/S2023030963558ef55ba8e/13875a07ea878.png
15. https://cdn.imweb.me/upload/S20251117d55057592d551/9f64d1199aeff.png

## Required remediation
1. Obtain authorized original binary assets and preserve exact diagrams and data images. Store under local assets or client-controlled stable CDN, verify checksums and image dimensions; then replace references and run link/render tests. Do not shut down original hosting before verification.
2. Keep Vimeo, YouTube, Calendar and Maps integrations only where approved; test fallbacks and ownership. External service availability is not proven by static code.
3. Replace residual external language destinations with local routes after verifying language switching and no-JS fallback.
4. Verify news image rights and source URLs before copying third-party images.
5. Verify actual font loading and multilingual fallback in H05/H20–H23.

Limitations: static inventory only; no network availability, binary retrieval, image fidelity, browser or external integration tests performed. No production code changed and no assets copied. Recruitment scope remains separate.
