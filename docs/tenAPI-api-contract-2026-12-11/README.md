# tenAPI 연동 명세 패키지

이 폴더를 각 호출 프로젝트의 `docs/tenapi/` 등에 그대로 추가한 뒤 해당 프로젝트의 개발 스레드에 읽게 하세요. tenAPI 저장소 전체나 운영 DB 접속 정보가 없어도 API 계약을 확인할 수 있습니다.

## 먼저 읽을 문서

1. [통합 API 명세서](TENAPI_API_SPEC.md): 공통 계약과 API 127개 실행 경로의 입력·응답·검증 스키마를 합친 자립형 문서.
2. [OpenAPI JSON](docs/openapi.json): 도구·코드 생성·정확한 전체 오류/MIME 정의의 기계 계약. 118 HTTP API, 8 내부 작업(9경로), 상태 검사 3경로.
3. [프로젝트 스레드 전달 지침](MIGRATION_HANDOFF.md): 이관 대상 분석과 API 담당 스레드로의 요청 양식.
4. [서버 호출 예제](examples/tenapi-client.ts): Node.js 서버 전용이며 자동 쓰기/재시도/운영 접속을 실행하지 않음.
5. [버전 정보](manifest.json)와 [API 색인](operation-index.json).

세부 원문은 [내부 호출 계약](docs/internal-api.md), [업무 계약](docs/contracts.md), [구현 추적표](docs/dandorak-coverage.md), [기존 검증 기록](docs/validation.md)에 있습니다. [콘솔 지침](docs/console.md)은 사람이 브라우저로 테스트할 때만 사용합니다.

`manifest.json`의 sourceCommit은 문서 기준이며 운영 배포 커밋을 확인한 결과가 아닙니다. API 연계 전 실제 배포 버전과 포트를 확인하세요. 이후 API가 변경되면 이 패키지도 같은 기준 커밋으로 교체합니다. 파일을 수동으로 조금씩 고쳐 서버 계약과 달라지게 하지 않습니다.

## 호출 환경

호출 서버의 서버 전용 설정에 예를 들어 `TENAPI_BASE_URL=http://127.0.0.1:3900`을 둡니다. 이는 호출 프로젝트가 쓰는 예제 설정 이름이며 tenAPI 서버의 .env에 추가할 키가 아닙니다. 실제 포트는 확인해야 합니다. 브라우저 공개 변수(NEXT_PUBLIC_* 등)로 만들지 않습니다.

같은 서버에서만 직접 호출합니다. Codex Cloud/다른 컴퓨터/별도 컨테이너의 localhost로 운영 API에 접속할 수 있다는 뜻이 아닙니다. 현재 계약은 외부 업무 API 접속을 지원하지 않습니다. 서버 API에 콘솔 관리자 비밀번호·세션키·DB 자격증명을 전달하지 않습니다.

## 검증·기밀 범위

기준 main 커밋의 파일을 복사했으며 OpenAPI의 118 API·8 작업·130 전체 작업, 응답/본문 스키마, 내부 $ref, 소스 해시를 대조했습니다. TypeScript 호출 예제도 strict로 컴파일 확인합니다. 이는 운영 연결 확인이 아닙니다. 비밀번호·실제 .env·토큰·업무 데이터·DB DDL/덤프는 포함하지 않습니다. schema/provenance.json은 DDL 자체가 아닌 기존 구조의 출처 메타데이터입니다.

원본은 docs/openapi.source.json으로 그대로 보관했습니다. 배포용 docs/openapi.json은 작업 결과의 임의 JSON 재귀 참조를 공통 구성요소 TenApiOperationResultJsonValue로 정리해 표준 도구가 문서 전체에서 참조를 해결할 수 있게 했습니다. 경로·필드·검증 의미·업무 동작은 변경하지 않았으며 변경 범위와 양쪽 해시는 manifest.json에 기록했습니다.

코드와 일치하는 기계 계약은 `docs/openapi.json`입니다. `src/dandorak/spec/catalog.json`은 기존 요구사항의 후보·추적 자료로만 동봉하며 필드 후보를 확정 DTO 대신 사용하지 않습니다.

무결성: 이 폴더에서 `sha256sum -c CHECKSUMS.sha256`을 실행할 수 있습니다.
