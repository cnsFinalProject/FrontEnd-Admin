# 바로바로 관리자 웹

바로바로 운영자가 회원·계약·거래 현황과 처리 이력을 조회하는 관리자 웹이다. 관리자 API는 Gateway를 통해 `admin-service`가 제공한다.

현재는 **요구사항과 API 계약 확정 전 초기화 단계**다. 관리자 웹 소스와 패키지 명세가 추가되면 Node 버전, 설치·실행·테스트·빌드 명령과 공개 환경 변수 예시를 이 문서에 기록한다.

관리자 웹 CI는 `develop`과 `main` 대상 PR 및 push에서 실행된다. 초기 설정은 Node 24와 npm을 사용한다. 루트에 `package.json`이 생기면 `package-lock.json`과 `build` 스크립트를 요구한다. 타입 검사, 린트, 테스트 스크립트는 정의된 경우에 실행한다.

- [관리자 요구사항](docs/requirements.md)
- [관리자 웹 설계 및 연동 초안](docs/admin.md)
- [협업 규칙](CONTRIBUTING.md)
- [코딩·AI 작업 지침](AGENTS.md)

배포 계획은 정적 웹 빌드 결과를 전용 비공개 S3 버킷에 올리고 CloudFront로 제공하는 구조다. PR에서 웹 빌드를 검증하고 `main`에 병합한 버전을 GitHub Actions로 배포할 예정이다. 배포 워크플로는 AWS OIDC 역할, 버킷, 배포 식별자와 빌드 명령이 정해지면 추가한다.
