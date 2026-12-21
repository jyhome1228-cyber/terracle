# Terracle 국제 검색 등록 운영 가이드

## 공개 URL
- 한국어: https://terracle.im/
- English: https://terracle.im/en/
- 简体中文: https://terracle.im/zh/
- 전체 사이트맵: https://terracle.im/sitemap.xml
- 영어 정적 자료 사이트맵: https://terracle.im/sitemap-en.xml
- 중국어 정적 자료 사이트맵: https://terracle.im/sitemap-zh.xml

/en/, /zh/는 기본 HTML로 제공되는 국제 기업 소개입니다. 기존 인터랙티브 사이트의 ?lang=en/zh 접근도 유지됩니다. 영문·중문 홈은 각 독립 국제 페이지를 canonical로 사용합니다. 기술 문서에는 언어 간 상호 hreflang이 있습니다.

## 검색엔진 등록 (계정 권한이 필요)
- Google Search Console: https://search.google.com/search-console/ — terracle.im 소유권 확인 후 전체 sitemap.xml 제출, 영어·중국어 URL 검사.
- Bing Webmaster Tools: https://www.bing.com/webmasters/ — 사이트 확인 후 sitemap.xml 제출, IndexNow 결과 확인.
- 百度搜索资源平台: https://ziyuan.baidu.com/ — 계정과 사이트 소유권 확인 후 普通收录/资源提交에서 sitemap-zh.xml 제출 (기능·할당량이 제공되는 경우). 사이트 검증용 실제 코드/파일은 해당 계정에서 발급해야 함. 필요 시 제공되는 API를 별도 설정.
- 중국어 기타 검색 채널은 해당 서비스에서 지원하는 사이트 등록 및 검증 절차를 진행.
- 중국 본토에서 terracle.im 접속/응답 속도, 로컬 네트워크에서 정적 이미지 로딩을 별도 실측할 것. GitHub Pages 및 도메인의 지역별 접근 가능성과 검색 색인 여부는 보장할 수 없음.

## IndexNow
공개 검증 키와 변경 알림 워크플로우를 준비했다. GitHub Actions에서 자동 실행이 허용되어야 하며, 배포된 키·사이트맵·영문/중문 홈페이지를 확인한 뒤 도달 가능한 정적 URL만 알린다. 필요 시 Actions → International search URL notification → Run workflow로 재실행한다. IndexNow는 참여 검색엔진(Bing 등)에 대한 변경 알림이며 Google 및 Baidu 소유권 검증/사이트맵 제출을 대신하지 않는다.

참고: https://www.indexnow.org/documentation
