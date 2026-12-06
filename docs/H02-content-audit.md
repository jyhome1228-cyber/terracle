# H02 — Content parity audit

2026-12-06 KST. Original Korean pages checked through web text extraction; development checked through repository source, not browser rendering.

| Page | Original URL | Findings |
|---|---|---|
| Home | https://kr.terracle.im/ | Main waste categories, mixed textiles, film and preprocessing slogan found in source. Visual media not verified. |
| About | https://kr.terracle.im/aboutus | Closed-loop business copy present; headings and paragraph structure differ. Full copy and breakpoint parity pending. |
| Technology | https://kr.terracle.im/technology | PET/Nylon/PU and oligomer stages present. Molecular images and interaction pending. |
| Monomer | https://kr.terracle.im/RecycledMonomer | CAS and molecular weight values for TPA/EG match. Original offers MSDS downloads; development uses contact CTA. Original re-Polyol Appearance row has acid-value-like units: confirm label with client, do not infer. |
| BlackTiO2 | https://kr.terracle.im/BlackTiO | A/B/C products present; purity and APS examples match with punctuation normalization. Full tables and graph data require original asset verification. |
| Service | https://kr.terracle.im/service | 100g sample, free test, NDA and possible extra fee present. Certification copy and imagery need further verification. |
| News | https://kr.terracle.im/news | Ten listed articles match development news-data.json by date and topic. Full article copy, image and source links not tested. |
| Contact | https://kr.terracle.im/contactus | Original submission form differs from development mailto flow. Privacy, inquiry types and actual delivery must be tested later. |
| Meeting | https://kr.terracle.im/OnlineMeeting | Original inaccessible via web reader. No parity assertion. |

## Follow-up
- H12 restore verified authorized MSDS download destinations if available; keep inquiry fallback until verified.
- H12 confirm re-Polyol property label and units with client.
- H13 compare original graph images and underlying data; do not fabricate or reinterpret measurements.
- H10 compare full About text and breakpoint variants.
- H11/H14 verify diagrams, video, certificates and image sources.
- H15 compare article detail and source links.
- H16/H17/H36 verify actual inquiry and meeting delivery mechanisms.
- H19–H25 review multilingual parity separately.

No UI or scientific data changed. H02 initial content review is complete; full content and visual parity remain open and must be resolved in page-specific stages.
