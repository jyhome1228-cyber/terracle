# Terracle 홈페이지 운영 시스템 설치 가이드

대상: Firebase 프로젝트 terracle-web / 기존 GitHub Pages 홈페이지 terracle.im.
**이 저장소의 소스 커밋만으로 Firebase 서비스가 배포되지는 않습니다.**
기존 DNS, MX, 이메일 설정은 변경하지 않습니다.

## 1. Firebase Console 초기 설정

- Authentication > Sign-in method: 이메일/비밀번호 사용 설정.
- Authentication > Users: 실제 담당자 계정을 콘솔에서 추가하고 UID 복사.
- Authentication > Settings > Authorized domains: 실제로 사용하는 HTTPS 도메인(terracle.im, 필요 시 www.terracle.im 및 기존 테스트 도메인) 등록.
- Firestore Database: 기본 데이터베이스를 프로덕션 모드로 생성. 신규 프로젝트라면 서울 리전 asia-northeast3를 우선 검토(기존 DB가 있으면 위치와 기존 데이터부터 확인).
- Firestore의 admins 컬렉션에 담당자의 Authentication UID를 문서 ID로 등록. 필드 active = true (Boolean). 필요 시 name을 문자열로 추가.
- 공개 가입 폼은 제공하지 않습니다. 인증에 성공하더라도 admins/{uid}가 활성화된 계정만 조회 및 처리 가능.
- 퇴사/권한 회수 시 active=false 및 Authentication 계정 비활성화. 비밀번호는 콘솔에서 직접 생성하고 전달.

## 2. 보안 규칙 및 서버 배포

Blaze 요금제 및 예산 알림 설정 후, 저장소를 내려받아 Node.js 22와 Firebase CLI를 설치합니다.
프로젝트 소유자 권한으로 Firebase에 로그인합니다.

    firebase login
    firebase use terracle-web
    cd functions
    npm install
    npm run check
    cd ..
    firebase deploy --only firestore:rules,firestore:indexes --project terracle-web
    firebase functions:secrets:set TERRACLE_RATE_LIMIT_SECRET --project terracle-web
    firebase deploy --only functions --project terracle-web

TERRACLE_RATE_LIMIT_SECRET은 충분히 긴 임의 문자열을 로컬에서 생성하고 CLI 입력으로 등록합니다.
비밀키, SMTP 비밀번호, 서비스 계정 파일을 저장소나 채팅에 넣지 마세요.
functions/.env.example을 참고해 로컬에 functions/.env.terracle-web을 구성할 수 있습니다.
신규 문의 및 보고서 메일을 먼저 테스트하지 않았다면 TERRACLE_MAIL_ENABLED=false로 유지합니다.
이미 Firestore에 데이터와 규칙/인덱스가 있으면 기존 서비스 영향을 검토한 뒤 배포합니다.

## 3. App Check 및 공개 기능 활성화

Firebase App Check에서 웹 앱을 reCAPTCHA Enterprise 공급자로 등록.
reCAPTCHA 키에 실제 공개 사이트 도메인을 허용하고, Firebase App Check 등록을 완료.
공개 함수 submitInquiry 및 recordVisit은 App Check 토큰을 강제 검증합니다.
프론트엔드 공개 설정 assets/terracle-features.js의 appCheckSiteKey에 공개 사이트 키를 설정합니다.
공개 데이터 저장 전에는 inquiries와 analytics를 false로 유지합니다.
관리자 로그인, 권한 미등록 계정 차단, 함수 배포 및 개인정보 안내가 확인되면 개별 기능을 true로 변경.
캐시 갱신을 위해 해당 파일을 참조하는 모듈 URL의 버전도 올립니다(assets/terracle-firebase.js 및 assets/terracle-public.js).

현재 문의 메일 앱 방식은 기능 플래그가 false일 때 기존 그대로 동작합니다.
온라인 접수 전환 후에는 서버 성공 응답이 확인된 경우에만 접수 완료를 표시합니다.
실패 시 내용을 유지하고 재시도할 수 있으며 별도로 직접 이메일 링크를 제공합니다.
웹 앱 설정값과 reCAPTCHA 사이트 키는 공개 클라이언트 값입니다. 권한은 반드시 백엔드 규칙/함수로 보호합니다.

## 4. 개인정보/보관 및 방문자 집계

- 수집: 동의한 방문의 페이지, 언어, 기기 유형, 유입 유형, 일별 임시 세션, 서버 시간 및 이벤트 종류.
- 방문 세션은 일별 브라우저 세션 단위로 중복 제거하며, 사람 수 또는 월간 순방문자와 동일하지 않습니다.
- 원본 IP, 전체 URL/referrer, 전체 사용자 에이전트, 지속적 사용자 식별자는 방문 로그에 저장하지 않습니다. 요청 과다 차단 시 IP의 회전 HMAC을 별도 내부 컬렉션에 짧게 보관합니다.
- 방문 통계는 옵트인 이후에만 기록하며, DNT/GPC 신호를 존중합니다. 사이트 푸터에서 동의 변경 가능.
- 방문 원본 로그의 expireAt은 30일, 세션 중복 방지 및 과다 요청 기록은 2일 뒤로 설정합니다. **Firestore TTL 정책을 실제 활성화해야 자동 삭제됩니다.**
- Firebase/Google Cloud Console에서 collection group visitLogs, visitSessions, rateLimits 각각 expireAt을 TTL 필드로 설정.
  CLI 사용 예: gcloud firestore fields ttls update expireAt --collection-group=visitLogs --enable-ttl --project=terracle-web
- TTL은 즉시 삭제가 아니라 비동기 처리입니다. 관리자 정책으로 별도 개인정보 보관·파기 주기를 확정해야 합니다.
- 문의 개인정보의 구체적인 보유기간, 처리위탁/국외이전 여부, 데이터 이용·파기 정책 및 국문/영문/중문 안내는 회사 담당자 확인 후 기능을 활성화합니다.
- 관리자 화면 CSV에 개인정보가 포함될 수 있으므로 접근/보관/파기 절차를 별도로 관리합니다.

## 5. 이메일 및 일간 보고서

- Firebase Trigger Email extension(firebase/firestore-send-email)을 설치하고 메일 컬렉션을 mail로 지정.
- 기존 기업 메일 DNS/MX를 변경하지 않고 회사가 승인한 SMTP 발송 서비스를 연결합니다.
- 메일 수신자 TERRACLE_NOTIFY_TO에 확인된 내부 이메일 주소를 넣습니다(복수는 쉼표 구분).
- SMTP 테스트 및 수신 확인 뒤 TERRACLE_MAIL_ENABLED=true로 설정하고 서버를 재배포합니다.
- 신규 문의 메일에는 개인 연락처나 문의 내용 대신 관리자 화면 링크를 포함합니다.
- dailyReport 함수는 매일 KST 오전 9시에 전날 보고서를 생성하며, 승인된 수신자가 설정된 경우 이메일 큐를 등록합니다.
- 문의 접수와 알림 이메일은 별도입니다. SMTP 발송 실패 시 문의 원본은 Firestore에 남습니다.
- mail 문서 delivery.state를 통해 실제 발송 상태를 확인합니다.

## 6. 검수 체크리스트

- 관리자 로그인 성공, 미등록 UID 로그인 거부, 로그아웃 및 새 탭 권한 확인.
- 미인증 사용자 Firestore 문의/로그 읽기 및 직접 쓰기 차단.
- App Check 없이 공개 함수 호출 거부. 정상 도메인에서 토큰 수신 확인.
- 한국어/영어/중국어 문의 각 1건 테스트. Firestore 문의 문서 확인, 실패/재시도 중 중복 방지 확인.
- 어드민 조회, 상태 변경, 메모 저장 및 처리 이력 확인. CSV를 권한 있는 계정에서만 다운로드.
- 방문 통계 동의/거부, DNT/GPC, 페이지 새로고침과 언어 변경, 일별 세션 중복 제거, 방문 로그 확인.
- 신규 문의 토스트/선택 알림음 확인. SMTP 연동 후 실제 메일 도착 및 delivery 상태 확인.
- 스케줄 실행 및 일일 보고서 생성, 날짜 기준(KST), TTL 활성화 여부 확인.
- 테스트 문의/로그는 운영 데이터와 혼동되지 않게 삭제하거나 테스트 환경에서 진행.
- 문제가 생기면 공개 기능 플래그를 다시 false로 바꿔 기존 이메일 방식으로 복구.

## 데이터 구조

admins/{uid}: active, name(선택)
inquiries/{uuid}: 문의 내용, 언어, 상태, 메모, 동의 버전, 등록/변경 서버 시간
inquiries/{uuid}/audit/{id}: 상태 변경, 메모 변경 여부, 담당 UID, 서버 시간
visitLogs/{uuid}: 이벤트/페이지/언어/기기/유입 유형/일별 세션/서버 시간/expireAt
dailyStats/{YYYY-MM-DD}: KST 일별 집계 및 분류별 조회 수
reports/{YYYY-MM-DD}: 매일 오전 9시 전날 보고서
visitSessions, rateLimits, mail: 서버 전용 컬렉션

## 현재 확인 범위

소스가 추가되었으며 실제 Firebase 프로젝트 배포, 인증, 문의 접수, SMTP 및 브라우저 통합 테스트는 별도 진행해야 합니다.
