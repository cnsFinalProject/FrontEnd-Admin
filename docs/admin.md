# 관리자 웹 설계와 연동

운영자는 회원, 계약, 거래의 상태와 처리 이상 건, 서비스 상태를 조회한다. 1차는 조회만 하고, 바꾸는 일은 이상 건 목록의 **재반환** 하나뿐이다. 계약 원문, 서명, 영수증은 두 당사자만 열 수 있다(NFR-03).

기준(2026-12-22):

- 화면: 피그마 [「1219 ADMIN」](https://www.figma.com/design/SeKpXnfrEZpwOXxSc1CVlh/NOD?node-id=2276-2) 12.22 반영본(로그인 다3, 아래 바, 상태 색 「세게」)
- API: [API 명세서 초안](https://docs.google.com/spreadsheets/d/1nfnk0jAO105-nyPKWJTR9U83tyCmRBeI0baBh3F-f0k) v0.6.54의 API-ADM-01~13. 회원 조회(API-ADM-03, 11)와 계약과 거래 조회(API-ADM-04, 05, 12)는 v0.6.67로 다시 확인
- 기능: [기능 명세서](https://docs.google.com/spreadsheets/d/1Iv_qiN0oBH742KfTn1FpVtNh4m21GY58bjHdlq_DN3M) v0.31의 F-ADM-01~08(회원 조회 F-ADM-03, 07은 v0.34, 계약과 거래 조회 F-ADM-04, 05는 v0.38로 다시 확인), 요구사항 명세서 탭 v4.9의 ADM-01~08
- 일정과 담당: 바로바로_WBS 4.7.1~4.7.9(관리자 웹), 3.8.1~3.8.6(admin-service). 관리자 웹과 admin-service는 진성민이 맡는다.

시트와 이 문서가 다르면 시트가 맞다. 이 문서는 관리자 웹을 만들 때 필요한 부분만 옮긴다.

## 화면과 메뉴

왼쪽 메뉴는 피그마 02의 순서대로 6개다. 세 역할(ADMIN, RISK_MANAGER, VIEWER)이 같은 메뉴와 화면을 본다. 재반환 버튼만 ADMIN에게 보인다(서버도 역할을 다시 확인한다). 모든 화면의 위쪽 오른쪽에 로그인한 운영자의 이름과 역할, 로그아웃이 있다.

| 메뉴 | 주소 | 피그마 | 화면 ID | 기능 | 요청(앞에 `/api/v1`) | WBS |
| --- | --- | --- | --- | --- | --- | --- |
| (로그인) | `/login` | 01, 01b, 01c | ADM01 | F-ADM-01 | `POST /admin/auth/login`(API-ADM-01) | 4.7.1 모양, 4.7.2 연결 |
| 운영 현황 | `/overview` | 02, 02b, 02c | ADM02 | F-ADM-02, F-TR-23 | `GET /admin/dashboard`(API-ADM-02), 맨 위 한 줄 `GET /admin/services/health`(API-ADM-08) | 4.7.3 |
| 이상 건 | `/issues` | 03~03j | ADM03 | F-ADM-06, F-CTR-21, F-TR-23 | `GET /admin/issues`(API-ADM-06), 재반환 `POST /admin/transfers/{transferId}/return-retry`(API-ADM-13) | 4.7.7 |
| 계약 | `/contracts` | 05, 05b, 05c | ADM05 | F-ADM-04, F-ADM-07 | `GET /admin/contracts`(API-ADM-04), 상세 `GET /admin/contracts/{contractId}`(API-ADM-12) | 4.7.5 |
| 거래 | `/transfers` | 06, 06b, 06c | ADM06 | F-ADM-05, F-ADM-07 | `GET /admin/transfers?requestNo=`(API-ADM-05) | 4.7.6 |
| 회원 | `/members` | 04~04d | ADM04 | F-ADM-03, F-ADM-07 | `GET /admin/members?q=`(API-ADM-03), 상세 `GET /admin/members/{userId}`(API-ADM-11) | 4.7.4 |
| 서비스 상태 | `/services` | 08~08d | ADM08 | F-ADM-08 | `GET /admin/services/health`(API-ADM-08) | 4.7.9 |
| (공통) | 화면마다 | 07, 07b | | | | 각 화면 |

- 1차에 없는 것: 운영자 가입과 승인(2차), 활동 기록 목록 화면 4.7.8(API-ADM-07, 2차 보류), 회원 정보 수정, 계약과 거래의 수정, 취소, 재송금.
- 검색은 번호나 아이디가 정확히 맞을 때만 찾는다. 회원 화면은 검색하기 전에 검색칸만 보인다.
- 회원 화면은 검색과 상세가 같은 주소 `/members`에서 바뀐다. 아이디와 회원번호를 브라우저 주소, 방문 기록, 저장소, HTTP 캐시에 남기지 않고, 우리 코드는 콘솔에 적지 않는다. 실패한 요청의 주소(`q` 포함)는 브라우저가 스스로 개발자 도구에 보인다. 새로 고치거나 메뉴를 다시 누르면 처음 검색칸으로 돌아간다. 서버로 보내는 요청에는 명세대로 `q`와 `{userId}`가 들어간다.
- 계약 화면도 목록과 상세가 같은 주소 `/contracts`에서 바뀌고, 문서번호와 계약 번호를 회원번호와 같은 규칙으로 다룬다. 메뉴로 들어오면 조건 칸만 보이고, 「찾기」나 「보기」를 누를 때만 부른다. 상태를 고르는 것만으로는 부르지 않는다.
  - 문서번호로 찾을 때는 `contractNo`만, 조건으로 찾을 때는 고른 `status`, `from`, `to`만 보낸다. 기간은 계약을 만든 한국 날짜이고 양 끝을 넣는다.
  - 한 번에 20건을 받고 「더 보기」로 잇는다. 누를 때마다 조회 기록이 한 줄 남는다. 「더 보기」가 실패하면 받은 줄은 두고 그 아래에 안내한다. 권한 없음은 받은 줄도 가린다.
  - 바뀐 계약도 문서번호는 처음 번호로 보이고 버전 칸이 2판이 된다. `-2`가 붙은 번호로도 찾을 수 있다.
  - 상세의 송금과 회차(`repayment`)가 `null`이면 송금 서비스가 답하지 않은 것이라 「못 불러옴」으로 보인다. 빈 회차 목록은 「아직 회차가 없어요」다. 당사자 객체가 `null`이면 「아직 없음」, 이름만 `null`이면 「못 불러옴」이다.
  - 상세에서 목록으로 돌아오면 고른 조건만 남기고 결과는 지운다. 다시 보려면 다시 찾고, 그때 기록이 남는다.
- 거래 화면은 요청번호(`requestNo`)로 한 건을 찾고, 검색과 결과가 같은 주소 `/transfers`에서 바뀐다. 없는 번호(404 `TRANSFER_NOT_FOUND`)는 실패 판이 아니라 「맞는 번호가 없어요」로 보인다.
  - 상태는 처리 중, 확인 중, 완료, 실패로 보인다. 모르는 상태와 실패 이유는 받은 값 그대로 보이고, 그때는 「빠져나간 돈은 없어요」라고 말하지 않는다.
  - 다른 화면에서 요청번호를 눌러 들어올 때는 `navigate('/transfers', { state: handOff(requestNo) })`(`src/lib/requestHandoff.ts`)를 쓴다. 번호는 메모리에만 두고 한 번 꺼내면 지워, 새로 고침이나 뒤로 가기로 조회가 다시 나가지 않는다.

## 로그인과 토큰

| 요청 | API | 접근 | 성공 | 주요 오류 |
| --- | --- | --- | --- | --- |
| 로그인 `POST /admin/auth/login` | API-ADM-01 | 공개 | 200 `{tokens: TokenPair, operator: {name, role}}` | 401 `ADMIN_LOGIN_FAILED`, 429 `RATE_LIMITED` |
| 토큰 재발급 `POST /admin/auth/token/refresh` | API-ADM-09 | 공개(refresh) | 200 `{tokens: TokenPair}` | 401 `REFRESH_TOKEN_INVALID`, 429 `RATE_LIMITED` |
| 로그아웃 `POST /admin/auth/logout` | API-ADM-10 | 관리자 | 204 | 401 `UNAUTHENTICATED` |

- 관리자 토큰은 admin-service가 회원 토큰과 다른 키로 서명한다(iss `baroborrow-admin`, typ `ADMIN`). access 15분, refresh는 로그인한 때부터 8시간이고 갱신해도 늘지 않는다.
- 로그인과 재발급은 합쳐 IP당 1분에 10번까지(가안, gateway). 일반 회원 토큰으로 관리자 API를 부르면 403 `FORBIDDEN`이다.
- 관리자 웹은 토큰을 sessionStorage에 두고, 401이면 한 번만 재발급해 다시 보낸다. 자세한 규칙은 [README 「관리자 토큰 처리」](../README.md#관리자-토큰-처리)에 있다.
- 로그아웃하면 admin-service가 그 로그인을 지워, 같은 access로 다시 부르면 401이다.

## 공통 규칙(API 명세 「개요·공통 규칙」에서)

- 성공 응답은 결과 객체 그대로(봉투 없음). 값이 없어도 필드는 빼지 않고 `null`이다.
- 실패 응답은 HTTP 상태 + `{code, message, fieldErrors, details, traceId}`(common `ErrorResponse`와 같은 모양). `message`는 화면에 그대로 보여 줄 수 있는 문장이다. `traceId`는 오류를 찾을 때 쓰는 요청 번호라 화면에 작게 보인다. 원문 전체를 로그에 남기지 않는다.
- 시각은 ISO-8601 UTC로 오고, 화면은 한국 시각으로 보인다. 금액은 원 단위 정수다.
- 목록은 `?cursor=&size=`, 응답은 `{items, nextCursor}`(계약 목록은 `totalCount`도).

## 화면에서 구분해야 할 결과

| 입력 또는 상황 | 기대 화면 |
| --- | --- |
| 첫 조회 | 불러오는 중(02c 등). 이전 결과를 남기지 않는다 |
| 성공했으나 0건 | 수는 0, 빈 목록에는 안내(03j, 04d). 「불러오지 못함」과 구분한다 |
| 로그인 안 함, 로그인 끝남 401 | 재발급을 한 번 해 보고, 안 되면 로그인 화면 01c. 조회 캐시를 비운다 |
| 권한 없음 403 | 그 화면에서 접근 거부. 재발급하지 않는다 |
| 일부 서비스만 답하지 않음 | 그 칸만 「불러오지 못함」(02b `unavailable[]`). 이미 받은 다른 칸은 쓴다. 0건으로 바꾸지 않는다 |
| 화면 전체를 불러오지 못함 | 07 불러오지 못함 판(이유와 다시 불러오기, 「결과가 0건인 것과는 달라요」) |
| 조회 기록을 저장하지 못함 503 `AUDIT_LOG_FAILED` | 07b. 조회 결과를 보이지 않는다 |
| 개인정보 | 이름, 휴대폰, 계좌번호는 서버가 가린 값만 보인다. 원문 링크를 두지 않는다 |

## 상태 색

피그마 「1219 ADMIN」 12.22 「세게」 규칙이다. 값은 `src/ui/theme.ts`의 `status`에 있다.

| 색 | 뜻 |
| --- | --- |
| 빨강 | 실패, 반환 보류, 거절, 응답 없음, 잠김 |
| 파랑 | 확인 중, 은행 점검 대기, 지연, 대기, 보내는 중 |
| 노랑 | 느림, 지금 단계 |
| 초록 | 정상, 상환 중, 다 갚음 |
| 회색 | 확인 전, 예정 |

## 조회 기록

- 회원, 계약, 거래를 조회하면 admin-service가 감사 기록(`tb_adt_log_l`)을 먼저 저장하고 결과를 준다. 저장하지 못하면 결과를 주지 않는다(F-ADM-07, NFR-05). 재반환은 누가 왜 요청했는지를 먼저 저장하고, 저장하지 못하면 실행하지 않는다.
- 관리자 웹은 기록이 남는 조회를 `src/lib/auditedLookup.ts`로 부른다. 운영자가 누를 때만 부르고, 실패해도 저절로 다시 부르지 않으며, 두 번 누르거나 Enter를 누르고 있어도 한 번만 부르고(`src/lib/repeatPress.ts`), 받은 결과를 캐시에 남겨 다시 보이지 않는다. 다시 찾으면 이전 결과를 바로 지우고, 늦게 온 답이 새 결과를 덮지 않는다.
- 운영 현황, 이상 건, 서비스 상태 조회는 기록하지 않는다. 기록 목록을 보는 화면은 2차다.

## 팀 간 인계와 완료 확인

- **관리자 웹(진성민)**: 화면과 Gateway 호출. 목업으로 정상, 0건, 일부 실패, 401, 403 화면을 먼저 만들고, 실제 API는 admin-service 기능이 머지된 뒤 같은 화면으로 확인한다.
- **admin-service(진성민)**: 모든 관리자 요청에서 로그인과 역할을 확인하고(NFR-08) 허용된 필드만 준다. 다른 서비스 값은 내부 API(INT-USR, INT-CTR, INT-TR, INT-DOC)로 받는다.
- **gateway(이우진)**: 관리자 토큰을 admin 공개 키로 확인하고 관리자 주소를 admin-service로 보낸다. 배포 주소에서는 `ADMIN_WEB_ORIGIN`에 관리자 웹 주소를 넣는다.
- **인프라(곽호윤)**: CloudFront에서 관리자 웹이 열리고 Gateway까지 가는 경로, Grafana 전용 CloudFront 주소.

통합 때(WBS 6.5.4) 가상 계약 하나를 체결하고 운영 현황 수치가 DB 건수와 같은지 본다. 일반 회원 토큰으로 관리자 API를 불러 403을 확인하고, 응답 본문에 연락처, 계좌 원문, 계약 조건이 없는지 본다. 회원을 한 번 조회한 뒤 감사 기록에 한 줄이 생겼는지 확인한다.
