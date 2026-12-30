# 바로바로 관리자 웹

바로바로 운영자가 회원, 계약, 거래 현황과 처리 이상 건, 서비스 상태를 조회하는 관리자 웹이다. 관리자 API는 Gateway를 통해 `admin-service`가 제공한다. 웹은 **React 19 + TypeScript + Vite**로 만든다(ADMIN 기획 확정 7, 2026-12-18). 빌드하면 정적 파일(`dist/`)만 나와 비공개 S3 + CloudFront에 올린다.

**관리자 웹 기반(WBS 4.7.1)** 위에 **운영 현황(4.7.3)**, **회원 조회(4.7.4)**, **계약 조회(4.7.5)**, **거래 조회(4.7.6)**, **처리 이상 건(4.7.7)**, **서비스 상태(4.7.9)** 화면이 있다. 기반은 로그인 화면 모양, 왼쪽 메뉴 6개와 위쪽 이름과 역할 표시, 관리자 토큰 처리(sessionStorage, 401 자동 갱신)다. 로그인, 재발급, 로그아웃은 **실제 API에 연결**했다(4.7.2). 조회 API 가운데 회원 조회와 상세(3.8.2의 일부)도 **실제 API에 연결**해 로컬의 gateway, admin-service, user-service로 확인했다(4.7.4, 2026-12-30). 배포 주소에서는 아직 확인하지 않았다. 이상 건 조회와 재반환(3.8.2의 일부), 서비스 상태(3.8.5)는 admin-service develop에 API가 생겼지만(2026-12-30), 이 화면들을 실제 서버에 붙여 보는 확인은 아직 하지 않았다. **조회 화면 가운데 실제 서버로 확인한 것은 회원 조회뿐이다.** 계약, 거래, 운영 현황 API(3.8.2의 나머지, 3.8.6)는 아직 없다. 그래서 `.env.example`의 기본은 목업이다.

## 처음 실행

Node 24, npm 11 기준이다. 잠금 파일은 `package-lock.json`이다.

```powershell
git clone --branch develop https://github.com/cnsFinalProject/FrontEnd-Admin.git
cd FrontEnd-Admin
npm install
cp .env.example .env
npm run dev
```

브라우저에서 `http://localhost:5173`을 열면 로그인 화면이 뜬다. 목업 계정은 아래 표의 아이디에 **8자 이상 아무 비밀번호**다. 8자보다 짧으면 로그인 실패 화면(01b)이 나온다.

| 아이디 | 이름 | 역할 |
| --- | --- | --- |
| `admin01` | 김운영 | ADMIN |
| `risk01` | 이관리 | RISK_MANAGER |
| `viewer01` | 박조회 | VIEWER |

회원 화면(`/members`)의 목업 회원은 모두 지어낸 값이다. 검색칸에 아래 값을 넣으면 상태마다 화면을 볼 수 있다.

| 검색어 | 화면 |
| --- | --- |
| `20412` 또는 `doyunpark01` | 이용 중, PIN 잠김(04b) |
| `harin22` | 이용 중 |
| `seoyoon12`, `minho77` | 가입 대기 5일 남음(04c), 3시간 남음 |
| `stop01`, `leave01`, `20303` | 정지, 탈퇴, 가입 만료 |
| `2041` | 검색 결과 0건(04d) |
| `slow01` | 3초 뒤에 답함(불러오는 중) |
| `down01`, `audit01`, `forbid01`, `offline01`, `expire01` | 회원 서비스 무응답(07), 조회 기록 저장 실패(07b), 권한 없음, 연결 실패, 로그인 시간이 끝남(01c) |
| `gone01`, `down02`, `audit02` | 검색은 되고 상세에서 없는 회원, 무응답, 기록 저장 실패 |

**운영 현황(4.7.3)** 은 `/overview`다. 검색칸이 없는 화면은 로그인한 뒤 주소 끝에 `?mock=이름`을 붙여 상황을 고른다(목업일 때만). 숫자와 번호는 모두 지어낸 값이다.

| `?mock=` | 화면 |
| --- | --- |
| 없음, `empty` | 정상(02), 모두 0건 |
| `held` | 반환 보류와 문서 PDF 실패만 옴. 확인 중은 0건, 은행 점검 대기는 「아직 모으지 않아요」 |
| `user`, `contract`, `trade`, `document`, `all` | 그 서비스가 답하지 않음(02b), 네 곳 모두 |
| `mixed`, `late`, `unknown`, `nohealth` | 운영 현황에서 응답 없음과 느림, 느림, 확인 전, 맨 위 한 줄만 실패 |
| `slow` | 3초 뒤에 답함(02c) |
| `down`, `forbid`, `offline`, `expire` | 화면 전체 실패(07), 권한 없음, 연결 실패, 로그인 시간이 끝남(01c) |

**이상 건(4.7.7)** 은 `/issues`다. 위 표의 `empty`(03j), `held`, `trade`, `document`, `all`, `slow`, `down`, `forbid`, `offline`, `expire`를 같이 쓴다. ADMIN으로 로그인하면 반환 보류 줄에 「재반환」이 보인다. 이유를 적고 누른 결과는 `?mock=`으로 고른다.

| `?mock=` | 재반환 결과 |
| --- | --- |
| 없음 | 접수(03d). 목록을 새로 보면 빠져 있다. 실제로는 빠져도 아직 처리 중일 수 있어 거래에서 확인한다 |
| `retry-held` | 접수했지만 그대로 반환 보류(03e) |
| `retry-audit`, `retry-done`, `retry-refused` | 기록 저장 실패(03f), 지금은 재반환할 수 없음(03g), 보내지 못함(03h) |
| `retry-unknown`, `retry-timeout` | 접수됐는지 모름(03i) |
| `retry-forbid` | 권한 없음 |

**서비스 상태(4.7.9)** 는 `/services`다. `mixed`(08b), `late`, `unknown`(08d), `slow`, `down`, `forbid`, `offline`, `expire`를 같이 쓴다. 그래프는 자리와 Grafana 링크만 있고, 목업의 링크는 열리지 않는 예시 주소다.

| `?mock=` | 화면 |
| --- | --- |
| `nografana` | Grafana가 답하지 않음(08c) |
| `nolink` | Grafana 설정이 없어 링크도 없음 |
| `stale` | 처음 한 번만 답하고 그 뒤로 실패. 90초 뒤 모두 확인 전 |

계약 화면(`/contracts`)의 목업 계약도 모두 지어낸 값이다. 문서번호로 찾거나, 상태와 만든 날을 고르고 「보기」를 누른다.

| 문서번호 또는 조건 | 화면 |
| --- | --- |
| 상환 중, 2026-10-01부터 2026-10-31까지 | 6건(05) |
| 완납, 취소됨 | 20건이 넘어 「더 보기」, 취소됨은 「더 보기」가 실패 |
| `L-20261019-0007` | 상환 중 상세(05b) |
| `L-20261219-0033` | 보내는 중 상세(05c) |
| `L-20261218-0018` | 이상 건의 문서 PDF 실패가 가리키는 계약 |
| `L-20261008-0009` 또는 `L-20261008-0009-2` | 바뀐 계약(2판), 나눈 회차 |
| `L-20261002-0004`, `L-20261024-0012` | 연체된 회차, 만 원으로 나누어떨어지지 않는 금액 |
| `L-20261217-0071`, `L-20261217-0076` | 송금 서비스 무응답(상환 중, 보내는 중) |
| `L-20261217-0072`, `L-20261217-0077` | 이름을 받지 못함, 송금은 도착했는데 회차가 비어 있음 |
| `L-20261217-0073`, `0074`, `0075`(앞은 같음) | 상세에서 없는 계약, 무응답, 기록 저장 실패 |
| `slow01`, `down01`, `audit01`, `forbid01`, `offline01`, `expire01` | 회원 화면과 같은 불러오는 중과 실패 |

거래 화면(`/transfers`)은 요청번호로 한 건을 찾는다. 계약 상세나 이상 건에서 요청번호를 눌러도 들어온다. 계약과 이상 건 목업에 보이는 요청번호는 모두 찾아진다.

| 요청번호 | 화면 |
| --- | --- |
| `T-20261219-0412` | 확인 중(06b). 지금보다 47분 앞에 요청한 것으로 나온다 |
| `T-20261219-0377` | 실패, 잔액 부족(06c) |
| `T-20261219-0201`, `T-20261219-0388` | 확인 중. 이상 건에서는 반환 보류, 확인 중이다. 0201은 이상 건에서 재반환하면 돌려준 것으로 바뀐다 |
| `T-20261219-0431`, `T-20261220-0014`, `T-20261019-0113` | 처리 중(이상 건에서는 은행 점검 대기), 처리 중, 완료 |
| `T-20261219-0395`, `T-20261220-0015`, `T-20261220-0016` | 실패: 하루 한도 초과, 입금 거절로 돌려줌, 해지된 계좌 |
| `T-20261220-0017`, `T-20261220-0018` | 화면이 모르는 실패 이유, 모르는 상태 |
| `T-2026` | 맞는 번호 없음 |
| `slow01`, `down01`, `audit01`, `forbid01`, `offline01`, `expire01` | 회원 화면과 같은 불러오는 중과 실패 |

## 스크립트

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버(Vite). `/api` 요청은 `VITE_DEV_PROXY_TARGET`으로 넘긴다 |
| `npm run typecheck` | `tsc --noEmit` 타입 검사 |
| `npm run lint` | ESLint(typescript-eslint, react-hooks, react-refresh + 저장소 규칙) |
| `npm test` | `src/**/*.test.ts`를 Node 내장 테스트로 실행 |
| `npm run check` | typecheck, lint, test를 차례로. PR 전에 돌린다 |
| `npm run build` | `dist/`로 정적 빌드 |
| `npm run preview` | 빌드 결과를 로컬에서 열기 |

관리자 웹 CI(`.github/workflows/ci.yml`)는 `develop`과 `main` 대상 PR 및 push에서 Node 24로 `npm ci` 뒤 typecheck, lint, test, build를 실행한다.

## 환경 변수

`VITE_`로 시작하는 값은 브라우저 배포 파일에 그대로 들어간다. 비밀 값은 넣지 않는다. `.env`를 바꾸면 개발 서버를 다시 켠다.

| 이름 | 기본(.env.example) | 뜻 |
| --- | --- | --- |
| `VITE_USE_MOCK` | `1` | `1`이면 `src/api/mock` 목업, 그 밖의 값이면 실제 API. 실제 API 빌드는 목업 분기가 빠지고, 목업 데이터(`src/api/mock/fixtures`)는 `vite.config.ts`가 빈 모듈(`src/api/mock/off.ts`)로 바꾼다 |
| `VITE_API_BASE_URL` | 비움 | gateway 주소. 비우면 같은 주소의 `/api/v1`을 부른다 |
| `VITE_DEV_PROXY_TARGET` | `http://localhost:8080` | 개발 서버가 `/api`를 넘길 곳(로컬 gateway). 배포 파일에는 쓰이지 않는다 |

로컬에서 실제 gateway를 부를 때는 `VITE_USE_MOCK=0`, `VITE_API_BASE_URL`은 비우고 개발 서버의 넘기기를 쓴다. 그러면 gateway의 `ADMIN_WEB_ORIGIN`(CORS) 설정 없이 부를 수 있다. 브라우저는 같은 주소로 보내는 POST에도 `Origin`을 붙이고, gateway는 허용하지 않은 `Origin`을 403으로 막는다. 그래서 `vite.config.ts`가 이 개발 서버의 화면이 보낸 요청에서만 `Origin`을 빼고 넘긴다. `npm run preview`에도 똑같이 걸린다. 배포 주소에서 gateway를 직접 부르려면 gateway에 관리자 웹 주소를 `ADMIN_WEB_ORIGIN`으로 넣어야 한다(WBS 2.1.7). gateway CORS는 `Authorization`, `Content-Type` 헤더만 허용하므로 다른 요청 헤더를 붙이지 않는다.

### 실제 로그인으로 띄우기

1. infrastructure 저장소 `local/README.md`대로 앱 DB, Valkey, admin-service, gateway를 띄운다. admin-service와 gateway는 같은 관리자 키 쌍을 써야 한다. 다르면 로그인은 되지만 다음 요청이 401이라 바로 01c로 돌아온다.
2. 로그인할 운영자 계정은 admin-service가 `local` 프로필로 켜질 때 넣는다. infrastructure `local/.env`의 `SEED_OPERATOR_PASSWORD`에 로컬에서만 쓸 비밀번호를 적고 admin-service를 다시 켠다. 비어 있으면 계정이 들어가지 않는다. 비밀번호에 쓸 수 있는 글자는 [admin-service README](https://github.com/cnsFinalProject/admin-service/blob/develop/README.md)의 「로컬에서 관리자 로그인」에 있다.
   - 로그인되는 계정: `seed-admin`(ADMIN), `seed-risk`(RISK_MANAGER), `seed-viewer`(VIEWER). 비밀번호는 모두 위에 적은 값이다.
   - 로그인되지 않는 것을 보는 계정: `seed-pending`(승인 대기), `seed-disabled`(사용 중지).
   - 이미 들어간 계정은 고치지 않는다. 나중에 값을 바꿔도 비밀번호는 처음 값 그대로다.
   - 목업 계정(`admin01` 등)으로는 로그인되지 않는다.
3. 회원 조회까지 보려면 user-service도 띄운다. admin-service는 `local` 프로필에서 `http://localhost:8089`로 부르고, 다르면 admin-service에 `USER_URL`을 준다. 두 서비스의 `SERVICE_TOKEN`이 같아야 한다. 다르거나 user-service가 꺼져 있으면 503 `UPSTREAM_UNAVAILABLE`이다. 찾을 회원(`seed01`~`seed08`)은 user-service가 `local` 프로필로 켜질 때 넣는다. infrastructure `local/.env`에 `PII_ENCRYPTION_KEY`, `SEED_MEMBER_PASSWORD`, `SEED_MEMBER_PIN`, `SEED_NAME_01`~`08`을 모두 적고(형식은 user-service `.env.example`) user-service를 다시 켠다(user-service 폴더의 `.env`는 읽지 않는다). 비밀번호와 PIN은 가입 규칙에 맞아야 하고 이름 8개는 서로 달라야 한다. 회원 표가 비어 있을 때 한 번만 들어가므로, 회원이 하나라도 있으면 값을 채워도 들어가지 않는다. 들어가지 않은 이유는 user-service 로그에 나온다.
4. `.env`에 `VITE_USE_MOCK=0`을 적고 `npm run dev`를 다시 켠다.

아직 없는 API(계약, 거래, 운영 현황)의 화면은 가짜 값 대신 「불러오지 못했어요」를 보인다. 이상 건, 재반환, 서비스 상태는 admin-service에 API가 있지만 이 화면으로는 아직 확인하지 않았다. 이상 건과 재반환은 trade-service(로컬 8083, 다르면 admin-service에 `TRADE_URL`)도 띄워야 한다. `?mock=`은 실제 모드에서 아무 일도 하지 않는다.

## 관리자 토큰 처리

근거는 ADMIN 기획 확정 8~11, API 명세 초안 v0.6.84 API-ADM-01, 09, 10이다.

- 로그인(API-ADM-01) 응답의 토큰 두 개와 이름과 역할을 브라우저 **sessionStorage** 한 키(`baroborrow.admin.session`)에 둔다. 탭을 닫으면 사라지고 다른 탭과 함께 쓰지 않는다. 다만 탭을 복제하거나 `window.open`으로 열면 그때의 토큰이 복사된다. 한쪽이 재발급하면 다른 쪽의 refresh는 이미 쓴 값이 되어 로그인이 끝날 수 있으니 한 탭에서만 쓴다. localStorage와 쿠키는 쓰지 않는다.
- access는 15분, refresh는 로그인한 때부터 8시간이다. 갱신해도 8시간은 늘지 않는다. 8시간이 지났으면 서버에 묻지 않고 로그인 화면(01c 「로그인 시간이 끝났어요」)으로 보낸다. 화면을 그대로 열어 두어도 그 시각에 끝낸다.
- API가 401이면 refresh로 새 토큰을 받아(API-ADM-09) 같은 요청을 한 번 다시 보낸다. 동시에 여러 요청이 401이어도 재발급은 한 번만 한다. refresh는 쓸 때마다 새것으로 바뀌고, 이미 쓴 것을 다시 쓰면 로그인이 끝나기 때문이다.
- 재발급이 401이거나 새 토큰으로 다시 보낸 요청도 401이면 저장소를 비우고 01c로 보낸다. 403은 갱신하지 않고 화면에 넘긴다.
- 재발급이 429, 5xx, 시간 초과면 로그인을 그대로 두고 오류만 화면에 넘긴다. 서버가 교체를 마쳤는데 응답만 잃었다면 다음 재발급이 재사용으로 판정되어 로그인이 끝나고, 다시 로그인하면 된다.
- 요청이 늦게 401을 받았을 때 로그아웃했거나 다시 로그인했으면(같은 운영자여도), 그 요청은 다시 보내지 않고 `SESSION_ENDED`로 끝낸다. 재발급이 429, 5xx, 시간 초과로 실패했으면 그 오류를 넘긴다. 늦게 온 옛 로그인의 토큰은 저장하지 않고, 늦게 온 401로 지금 로그인을 끝내지도 않는다. 재반환 같은 요청이 다른 운영자의 이름으로 나가지 않게 하기 위해서다.
- 로그아웃(API-ADM-10)을 누르면 서버의 답을 기다리지 않고 바로 이 브라우저의 토큰과 조회 캐시(TanStack Query)를 지우고 로그인 화면(01)으로 간다. 기다리면 그동안 회원 상세 같은 화면이 그대로 보이기 때문이다. 만료로 끝날 때도 캐시를 비운다.
- 서버의 로그인은 들고 있던 토큰으로 뒤에서 끝낸다. access만 만료됐으면(401 `TOKEN_EXPIRED`, 15분 넘게 쉬다 누른 때) 재발급하고 한 번 더 보낸다. 그대로 두면 서버에 로그인과 refresh가 8시간까지 남기 때문이다. 재발급은 한 번만 하고, 이미 재발급 중이면 그 답을 쓴다. 재발급이 401이어도 01c로 가지 않는다. 뒤에서 받은 토큰은 저장하지 않고, 그 사이 다른 계정으로 로그인해도 새 로그인은 건드리지 않는다.
- 로그아웃 요청은 `keepalive`라 누르자마자 탭을 닫아도 나간다. 서버가 답하지 않거나(503, 끊김), access가 만료된 뒤 로그아웃을 누르고 재발급이 끝나기 전에 탭을 닫으면 서버의 로그인은 8시간이 될 때까지 남는다.

코드는 `src/api/client.ts`, `src/lib/session.ts`, 테스트는 `src/api/client.test.ts`, `src/api/auth.test.ts`, `src/lib/session.test.ts`에 있다.

## 폴더와 주인

관리자 웹은 프론트와 백엔드 모두 진성민이 맡는다. 앱 저장소(FrontEnd)의 나눔(`app/` 주소만, `src/features/` 화면, `src/api/` 서버 부르기, `src/ui/` 디자인 토큰)을 그대로 따른다.

```
index.html, vite.config.ts      Vite 진입과 개발 서버 넘기기
src/
  main.tsx                      시작: 글꼴, 디자인 토큰, 조회 캐시, 주소표
  app/                          주소표(router.tsx), 로그인 확인(RequireLogin), 화면 오류
  features/login/               01 로그인(ADM01Login), 계정 권한 표
  features/layout/              왼쪽 메뉴(AdminLayout), 화면마다 쓰는 위쪽 제목과 이름, 역할, 로그아웃(Screen)
  features/members/             04 회원 조회(ADM04Members)
  features/overview/            02 운영 현황(ADM02Overview)
  features/issues/              03 이상 건(ADM03Issues), 재반환 창(ReturnDialog)
  features/services/            08 서비스 상태(ADM08Services), 30초마다 받는 훅
  features/contracts/           05 계약 조회(ADM05Contracts)
  features/transfers/           06 거래 조회(ADM06Transfers)
  features/placeholder/         화면 자리(4.7.3~4.7.9에서 바꿈)
  api/client.ts                 fetch 래퍼, 401 자동 갱신
  api/auth.ts                   로그인, 로그아웃(API-ADM-01, 10)
  api/members.ts                회원 조회, 상세(API-ADM-03, 11)
  api/dashboard.ts, services.ts  운영 현황(API-ADM-02), 서비스 상태(API-ADM-08)
  api/issues.ts                 이상 건(API-ADM-06), 재반환(API-ADM-13)
  api/contracts.ts              계약 조회, 상세(API-ADM-04, 12)
  api/transfers.ts              거래 조회(API-ADM-05)
  api/config.ts                 VITE_ 환경 값
  api/mock/                     목업 틀(mockCall)과 fixtures
  lib/session.ts                토큰 저장(sessionStorage는 이 파일만 다룸)
  lib/auditedLookup.ts          조회 기록이 남는 조회(회원, 계약, 거래)를 부르는 훅
  lib/money.ts, day.ts          금액(30만 원)과 한국 날짜 표시
  lib/requestHandoff.ts         다른 화면에서 고른 요청번호나 계약 번호를 주소에 남기지 않고 거래, 계약 화면에 넘김
  domain/lookupError.ts         조회 실패 안내(07, 07b, 권한 없음)
  domain/menu.ts                메뉴 6개, 화면 번호, WBS, 피그마 노드
  ui/theme.ts                   디자인 토큰(피그마 「1219 ADMIN」 실측), CSS 변수로 넣음
  ui/ErrorPanel.tsx             07 불러오지 못함 판
  ui/Panel.tsx, SearchBox.tsx, StatusPill.tsx  판, 검색칸, 상태 알약
  testing/                      테스트 도우미(테스트에서만 불러옴)
  assets/                       로고, 수달 그림(피그마 1219 ADMIN과 같은 그림)
```

화면은 `src/api/*.ts` 함수만 부르고 `fetch`를 직접 쓰지 않는다(lint). 브라우저 저장소는 `src/lib/session.ts`만 다룬다(lint). 색은 `src/ui/theme.ts`에서만 정하고 `.css`는 `var(--...)`만 쓴다. `src/ui/theme.test.ts`는 `.css`와 `.tsx`의 `#` 색값, theme에 없는 CSS 변수, `.ts`와 `.tsx` 본문의 가운데 점을 찾는다. `rgb()`나 색 이름은 검사하지 않으니 리뷰에서 본다.

## 문서

- [관리자 요구사항](docs/requirements.md)
- [관리자 웹 설계 및 연동](docs/admin.md)
- [협업 규칙](CONTRIBUTING.md)
- [코딩과 AI 작업 지침](AGENTS.md)

## 배포

정적 웹 빌드 결과를 전용 비공개 S3 버킷에 올리고 CloudFront로 제공한다. PR에서 웹 빌드를 검증하고 `main`에 병합한 버전을 GitHub Actions로 배포할 예정이다(WBS 2.1.7). 배포 워크플로는 AWS OIDC 역할, 버킷, 배포 식별자가 정해지면 추가한다. CloudFront는 없는 주소(`/overview` 등)를 `index.html`로 돌려주도록 설정해야 새로 고침이 된다.
