# 작업 이슈에서 첫 PR까지

1. [작업 이슈](https://github.com/cnsFinalProject/FrontEnd-Admin/issues/new/choose)를 만들고 작업당 담당자 한 명을 정한다. WBS 배정 후 실제 번호를 사용하고, 관련 요구사항 ID와 완료 조건을 적는다.
2. 최신 `develop`에서 분기한다. 브랜치 접두사는 `feat`, `fix`, `refactor`, `docs`, `chore`를 사용한다. `feat/2.3.1-admin-overview`의 번호는 형식 예시다.
3. 커밋은 팀 머리말 `[Add]`, `[Fix]`, `[Refactor]`, `[Docs]`를 사용한다. 예시는 `[Add]_2.3.1/관리자 현황 화면`이다.
4. 작업 PR은 `develop`으로 열고 이슈 제목과 맞춘다. 본문에 `Closes #이슈번호`와 검증 방법을 적는다. 화면 변경은 가상 데이터 스크린샷을, API 변경은 합의한 계약 링크와 마스킹한 예시를 첨부한다.
5. 작성자 외 리뷰어 한 명이 검토한다. 관리자 웹은 프론트와 백엔드를 한 사람이 맡아 손호성이 검토한다(2026-12-22). 배포·워크플로 변경은 인프라 담당자, API·권한 변경은 BE 담당자와 확인한다. 배포 반영은 `develop → main` PR로 진행한다.

[PR 규칙 검사](.github/workflows/pr-rules.yml)는 브랜치 이름을 검사한다(`main` 대상은 `develop`에서만). 이슈 연결(`Closes #`)은 검사하지 않으니 직접 적는다. 관리자 웹 CI(`.github/workflows/ci.yml`)는 `npm ci` 뒤 typecheck, lint, test, build를 실행한다. [CodeRabbit](.coderabbit.yaml) 리뷰를 받으려면 GitHub App의 레포 접근을 설정한다. 공개 레포 정책에 따라 PR에서 수동으로 리뷰를 요청해야 할 수 있다.
