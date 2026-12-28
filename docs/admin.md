# 관리자 웹 설계와 연동

운영자는 회원, 계약, 거래의 상태와 처리 이상 건, 서비스 상태를 조회한다. 1차는 조회만 하고, 바꾸는 일은 이상 건 목록의 **재반환** 하나뿐이다. 계약 원문, 서명, 영수증은 두 당사자만 열 수 있다(NFR-03).

기준(2026-12-22):

- 화면: 피그마 [「1219 ADMIN」](https://www.figma.com/design/SeKpXnfrEZpwOXxSc1CVlh/NOD?node-id=2276-2) 12.22 반영본(로그인 다3, 아래 바, 상태 색 「세게」)
- API: [API 명세서 초안](https://docs.google.com/spreadsheets/d/1nfnk0jAO105-nyPKWJTR9U83tyCmRBeI0baBh3F-f0k) v0.6.54의 API-ADM-01~13. 회원 조회(API-ADM-03, 11)는 v0.6.67로 다시 확인
- 기능: [기능 명세서](https://docs.google.com/spreadsheets/d/1Iv_qiN0oBH742KfTn1FpVtNh4m21GY58bjHdlq_DN3M) v0.31의 F-ADM-01~08(회원 조회 F-ADM-03, 07은 v0.34로 다시 확인), 요구사항 명세서 탭 v4.9의 ADM-01~08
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

- 운영 현황의 맨 위 한 줄은 서비스 상태 API를 30초마다 새로 받는다. 90초 넘게 새로 받지 못하면 여덟 곳을 모두 「확인 전」으로 바꾼다. 나머지 숫자는 화면에 들어올 때 한 번 받고 기준 시각을 함께 보인다.
- 운영 현황은 송금이나 문서 가운데 하나라도 답하지 않으면 이상 건 합계를 보이지 않고, 받은 건만 오른쪽에 보인다. 진행 중 계약과 다섯 상태의 합이 다르면 둘 다 「못 불러옴」이다.
- 이상 건의 칩은 화면에서 `issueKind`로 거른다. 답하지 않은 서비스의 종류는 칩과 건수에 「못 불러옴」으로 보인다.
- 재반환은 202 `ACCEPTED`일 때만 접수로 본다. 기록 저장 실패, `NOT_ACCEPTED`, 이유 오류(400)에만 「다시 하기」를 준다. `UNKNOWN`, 시간 초과, 연결 끊김, 그 밖의 5xx는 모두 「접수됐는지 아직 몰라요」이고 목록을 새로 보게 한다. 화면이 저절로 다시 보내지 않는다. 다만 서버가 답 없이 연결을 끊으면 Chrome이 같은 요청을 스스로 다시 보낼 수 있어(로컬에서 한 번 부른 요청이 3번 도착), 중복 요청은 서버도 막아야 한다.
- 접수했거나 모르는 재반환 뒤 새로 본 목록에 그 건이 그대로 있으면 「아직 반환 보류예요」를 보인다. 서버가 처리 중인지 또 거절됐는지 나눠 주지 않아 두 경우를 함께 적는다.
- 이상 건의 번호를 누르면 거래(`requestNo`)나 계약(`contractId`, `docNo`) 화면으로 간다. 번호는 주소에 넣지 않고 이동 상태로 넘긴다.
- 서비스 상태는 여덟 곳 가운데 응답에서 빠진 서비스와 모르는 상태 값을 「확인 전」으로 보인다. 그래프는 Grafana를 붙이기 전이라 자리와 링크(`linkUrl`)만 있다. 토큰이 든 `embedUrl`은 화면에 남기지 않는다.
- 1차에 없는 것: 운영자 가입과 승인(2차), 활동 기록 목록 화면 4.7.8(API-ADM-07, 2차 보류), 회원 정보 수정, 계약과 거래의 수정, 취소, 재송금.
- 검색은 번호나 아이디가 정확히 맞을 때만 찾는다. 회원 화면은 검색하기 전에 검색칸만 보인다.
- 회원 화면은 검색과 상세가 같은 주소 `/members`에서 바뀐다. 아이디와 회원번호를 브라우저 주소, 방문 기록, 저장소, HTTP 캐시에 남기지 않고, 우리 코드는 콘솔에 적지 않는다. 실패한 요청의 주소(`q` 포함)는 브라우저가 스스로 개발자 도구에 보인다. 새로 고치거나 메뉴를 다시 누르면 처음 검색칸으로 돌아간다. 서버로 보내는 요청에는 명세대로 `q`와 `{userId}`가 들어간다.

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
