# H01 — Migration baseline

Audit date: 2026-12-06 (KST)

Original: https://kr.terracle.im/
Development: https://jyhome1228-cyber.github.io/terracle/
Deployment: GitHub Pages, main branch. Recruitment redesign is excluded from this audit.

| Page | Original path | Development query | Status |
|---|---|---|---|
| Home | / | / | Source implementation present |
| About us | /aboutus | ?page=about | Source implementation present |
| Technology | /technology | ?page=technology | Source implementation present |
| Recycled Monomer | /RecycledMonomer | ?page=monomer | Source implementation present |
| BlackTiO2 | /BlackTiO | ?page=blacktio2 | Source implementation present |
| Service | /service | ?page=service | Source implementation present |
| News | /news | ?page=news | Source implementation present; article routes use article query |
| Contact us | /contactus | ?page=contact | Source implementation present |
| Meeting | /OnlineMeeting | ?page=meeting | Source implementation present |

Shared features to verify: header, Product/Contact submenus, language selector, footer, site search, contact and meeting CTA, news detail navigation, mobile menu.

Languages: Korean default; English and Chinese use lang=en and lang=zh and JSON dictionaries. Original English and Chinese language links redirected to access-control pages during this audit. Their full original content remains unverified.

Original Korean About page extraction exposes differing versions of some sections; determine which version is visible at each breakpoint before changing copy. Preserve technical claims and figures pending client confirmation.

Limitations: development live URL could not be retrieved using the web reader; route mapping is based on repository source. No live browser, viewport, booking, submission or link interaction tests were performed. No production UI code changed in H01.

Next: H02 content and media parity; H03 external dependencies; later stages handle design, language and functionality. Do not mark functional or visual parity complete until tested.
