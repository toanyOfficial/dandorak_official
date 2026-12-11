# tenAPI 통합 API 명세서 · 프로젝트 연동용

작성 기준일: 2026-12-11 (Asia/Seoul)

- 저장소: https://github.com/toanyOfficial/tenAPI
- 기준 브랜치/커밋: main / `6913c197bf4757800eea4bb26e6d9a931bb32637`
- 문서의 기준: 실제 구현에서 생성한 OpenAPI `3.1.0`, 계약 표기 버전 `2.0`. HTTP 기본 경로는 **`/api/v1`**입니다.
- 범위: **단도락 HTTP API 118개 + 내부 작업 8개**. JOB-007의 claim/ack가 분리되어 업무 실행 경로는 **127개**입니다. 상태 검사 3개를 포함한 OpenAPI 작업은 130개입니다.
- 배포용 OpenAPI SHA-256: `3999cda7506ed666bf001109a9ade555a6f29edc5214a493bd6d657446674df4`
- 저장소 원본 OpenAPI SHA-256: `197b1fe412c2e34e16041e57493f87f39ac113a6dc13a5a0e9fe49beeb7e62d4`. ZIP의 `docs/openapi.source.json`은 원본 그대로입니다.
- 배포용 `docs/openapi.json`은 작업 결과의 임의 JSON 재귀 참조를 공통 구성요소 `TenApiOperationResultJsonValue`로 정리한 버전입니다. 3개 응답의 9개 로컬 참조와 공통 재귀 정의의 2개 참조만 정리했으며 API 경로·필드·자료형·허용값·업무 동작은 추가/변경하지 않았습니다.
- 이 문서는 기존 API 계약을 배포하기 위한 스냅샷입니다. 새로운 업무 규칙·테이블·자격증명을 추가하지 않습니다. **이 커밋이 실제 운영에 배포됐는지는 별도로 확인해야 합니다.**
- 각 웹 프로젝트의 DB 접근 이관에 사용합니다. 화면·채널별 승인 판단·외부 발송·파일 관리는 호출 프로젝트가 담당합니다.

## 읽는 순서와 계약 우선순위

1. 아래 연동 요약과 업무·사용자 컨텍스트 계약을 읽습니다.
2. 전체 API 목록에서 기존 기능과 대응하는 ID를 찾고 해당 항목의 입력·응답을 확인합니다.
3. 요청 본문 및 성공 응답의 JSON Schema를 그대로 기준으로 사용합니다. `required`·`additionalProperties`·`anyOf`·`oneOf`·범위·정규식도 계약입니다. 모든 `$ref`의 구성요소 정의는 이 문서 끝에 있습니다.
4. ZIP을 함께 받은 경우 `docs/openapi.json`을 기계 판독용 원본으로 사용합니다. 아래 원문 스키마는 같은 파일에서 추출했습니다. v2 XLSX의 원문 필드 후보·카탈로그는 입력 계약을 대신하지 않습니다.
5. DB 상태·객체 소유권·업무 계산·교차 필드 제약은 아래 업무 계약도 함께 따릅니다. 스키마만으로 모든 서비스 규칙을 설명하지 않습니다.

## 프로젝트 연동 핵심 요약

- 호출 경로: 브라우저 → 기존 프로젝트 서버 계층 → tenAPI → MySQL. 브라우저에서 업무 API를 직접 호출하지 않습니다.
- 같은 호스트에서 `http://127.0.0.1:3900`으로 호출합니다. 포트는 예시이며 실제 실행 포트를 운영 담당자에게 확인합니다. Codex/다른 컴퓨터/별도 컨테이너의 localhost는 운영 tenAPI의 localhost가 아닙니다.
- 서비스 API 키·JWT·프로젝트 등록·API별 접근 목록은 없습니다. 콘솔 로그인(ADMIN_ID/ADMIN_PASSWORD/SESSION_SECRET)은 브라우저 테스트 화면 전용이며 프로젝트 API 호출에 전달하지 않습니다.
- 호출 프로젝트 서버가 기존 로그인과 역할을 확인합니다. 검증한 세션에서 X-Actor-Id/Role/Phone을 구성하며 브라우저가 보낸 헤더·관리자 플래그를 그대로 중계하지 않습니다.
- 쓰기와 작업 복구에는 `X-Internal-Client` 이름을 고정해서 전달합니다. 비밀값/등록 항목이 아니라 중복 처리 범위 이름입니다. 사용자 ID도 재시도 때 유지합니다.
- 성공 JSON: `{"data":...,"requestId":"..."}`. 오류 JSON: `{"error":{"code":"...","message":"..."},"requestId":"..."}`. 파일 응답은 JSON 포장이 아닙니다.
- 날짜는 예를 들어 `2026-12-11`이며 `20261211`을 보내면 400입니다. 큰 정수 식별자·DECIMAL·집계 금액은 계약에 따라 문자열로 유지합니다. 지역 정책의 INT 요금 같은 숫자 DTO를 임의로 문자열로 바꾸지 않습니다.
- 위험한 쓰기는 `Idempotency-Key`를 유지해서 재시도합니다. HTTP timeout은 DB 실패 확정이 아닙니다. 무조건 새 키로 보내지 말고 작업 ID로 확인합니다.
- 수정에는 명세에 따라 `If-Match` 또는 본문의 원천 version/previewKey가 필요합니다. 단순히 POST/PATCH라는 이유로 쓰기인지 판단하지 말고 API별 분류를 확인합니다.
- 하나의 트랜잭션에 묶여야 하는 주문·견적·결제 처리를 여러 HTTP 요청으로 임의 분할하지 않습니다.
- 이 문서 작업에서는 운영 DB 연결·데이터 변경·운영 배포·GitHub push를 수행하지 않습니다. 검증 수치는 동봉한 기존 테스트 기록의 스냅샷입니다.

## 일반 응답과 오류

| 상태 | 의미 | 호출 프로젝트의 처리 |
|---|---|---|
| 200 | 정상 처리 | JSON data 또는 파일을 처리 |
| 400 | 입력 형식/필수 값/허용 필드 오류 | 날짜·ID·본문·필수 헤더 점검 |
| 403 | 내부 접속 경계/역할/객체 조건 위반 | 세션 매핑·서버 직접 호출·데이터 소유권 확인 |
| 404 | 대상/소유 작업 없음 | ID와 작업 컨텍스트 확인 |
| 409 | 버전·동일 키 다른 본문·상태 충돌 | 현재 상태 재조회, 원래 요청의 재시도 여부 판단 |
| 413 | 파일/요청 크기 초과 | 크기 제한 확인 |
| 422 | 업무 유효성 실패 | 금액·수량·상태 등 업무 조건 확인 |
| 429 | 제한 초과 | 정해진 제한에 맞춰 재시도 시점을 조정 |
| 500/503 | 내부 오류/DB·필수 의존성 미준비 | requestId 보존, 쓰기는 커밋 결과를 확인 |

위는 공통 오류 처리 요약입니다. API별로 OpenAPI에 명시된 응답 코드는 아래에 표시합니다. `/console` 화면 서버의 401은 별도 로그인 만료이며, 업무 API의 서비스 JWT 인증을 뜻하지 않습니다. 내부 SQL·비밀값·예외 문자열을 오류에 노출하지 않습니다.

## 내부 호출·사용자 컨텍스트 상세 계약


이 문서는 사용자 후속 정책을 반영합니다. v2 명세의 서버 간 인증·서비스별 접근 목록 조항을 대체하며 주문·견적·결제의 업무 규칙은 유지합니다.

### 접속과 신뢰 범위

API는 `127.0.0.1`에만 listen합니다. 같은 호스트의 웹 서버에서 `http://127.0.0.1:3900/api/v1/dandorak/...`로 직접 호출합니다. 로그인한 브라우저 테스트 화면의 서버 중계는 [콘솔 계약](https://github.com/toanyOfficial/tenAPI/blob/6913c197bf4757800eea4bb26e6d9a931bb32637/docs/console.md)을 따릅니다. 화면 로그인은 내부 호출자의 서비스 인증을 다시 도입하는 기능이 아닙니다. PORT는 실행 관리자가 지정하며 예시의 3900은 제안값입니다. HOST/HOSTNAME 환경변수로 외부 주소에 바인딩할 수 없습니다. 별도 컨테이너의 localhost는 다른 네트워크 공간이므로 이 계약의 같은 호스트 직접 호출에 해당하지 않습니다.

서비스 비밀키, 토큰 서명·검증, 호출 프로젝트 등록, API별·사업장별 허용 목록을 사용하지 않습니다. 같은 호스트에서 API에 접속할 수 있는 모든 프로세스는 신뢰 대상이며 모든 단도락 API를 호출할 수 있습니다. 프로젝트 이름은 권한 경계가 아닙니다. 업무 API의 외부/Codex 직접 접속은 이번 구현에 포함하지 않습니다.

업무 API의 공개 프록시 경로를 만들지 않습니다. `/console` UI 라우터만 별도의 세션 로그인 아래 loopback HTTPS 프록시를 허용합니다. Express trust proxy는 꺼져 있으며 실제 socket이 loopback인지 확인합니다. 업무 API에는 Forwarded/X-Forwarded-For/X-Forwarded-Host/X-Forwarded-Proto가 있으면 403입니다. 다만 모든 헤더를 지운 로컬 프록시는 직접 호출과 구별할 수 없습니다. 따라서 loopback 바인딩만으로 공개 프록시를 통한 접근까지 막았다고 간주하면 안 됩니다. 같은 호스트의 프로젝트가 임의 URL·헤더를 전달하는 공개 중계 기능을 만들지 않도록 관리합니다.

### 사용자 메타데이터

실제 로그인·관리자 여부 확인은 각 웹 프로젝트의 서버 계층이 담당합니다. tenAPI는 전달된 정보를 암호학적으로 인증하지 않습니다. 브라우저 요청 헤더나 본문의 관리자 플래그를 그대로 복사하지 말고, 검증된 서버 세션으로 다음 헤더를 구성합니다.

| 헤더 | 용도 및 조건 |
|---|---|
| X-Internal-Client | 안정적인 호출 프로젝트 이름. 영문/숫자/밑줄/하이픈 1~64자. 쓰기와 작업 조회·복구에 필수. 등록이나 비밀키 불필요 |
| X-Actor-Id | 서버 세션에서 확인한 안정적 사용자 ID, 1~128자 |
| X-Actor-Role | X-Actor-Id와 함께 ADMIN 또는 CUSTOMER |
| X-Actor-Phone | CUSTOMER에 필수인 서버에서 확인한 고객 전화번호, 최대 32자 |

Actor 헤더를 모두 생략하면 `actorId=system`, `role=ADMIN`인 신뢰한 내부 시스템 호출입니다. 읽기에서 프로젝트 이름도 생략하면 `clientId=internal`입니다. 사용자 헤더를 일부만 보내면 400입니다. 시스템 호출은 전체 데이터를 다룰 수 있으므로 고객 브라우저 요청의 인증 우회 수단으로 사용하지 않습니다.

CUSTOMER 컨텍스트에서는 기존 주문·견적·거래처 등의 소유 전화번호를 DB와 비교하고 관리자 전용 기능은 403으로 거부합니다. 이는 내부 호출자가 정확한 사용자 정보를 제공한다는 전제의 업무 검사입니다. 악의적인 로컬 프로세스의 관리자 사칭을 방어하는 인증은 아닙니다. 마케팅 businessId는 조회·저장 대상 선택값이며 프로젝트별 허용 목록이 아닙니다. JSON 본문에 임의 권한 필드를 추가하면 기존 DTO 검증으로 거부합니다.

### 호출 예시

사용자 정보가 필요 없는 읽기:

```sh
curl http://127.0.0.1:3900/api/v1/dandorak/public/menu
```

Next.js 등의 **서버 코드**에서 고객 주문 상세 조회:

```ts
// requireVerifiedSession은 호출 프로젝트의 기존 로그인 검증 함수입니다.
const session = await requireVerifiedSession();
const response = await fetch(`http://127.0.0.1:3900/api/v1/dandorak/orders/${orderId}`, {
  headers: {
    'X-Internal-Client': 'dandorak-ops',
    'X-Actor-Id': String(session.user.id),
    'X-Actor-Role': session.user.isAdministrator ? 'ADMIN' : 'CUSTOMER',
    'X-Actor-Phone': session.user.verifiedPhone,
  },
  cache: 'no-store',
});
```

쓰기에는 위 프로젝트/사용자 헤더 외에 `Idempotency-Key`와 API에 따라 `If-Match`가 필요합니다. 상세 입력은 [OpenAPI](https://github.com/toanyOfficial/tenAPI/blob/6913c197bf4757800eea4bb26e6d9a931bb32637/docs/openapi.json)를 따릅니다. 프로젝트 코드는 어떤 API를 호출할지 결정하며 새 API를 사용하기 위해 tenAPI 환경설정의 권한 목록을 수정할 필요가 없습니다.

### 중복 실행과 작업 복구

중복 처리 범위는 `[clientId, actorId, API ID, 자원]`입니다. 같은 업무 재시도에서 프로젝트·사용자 이름, Idempotency-Key와 본문을 유지합니다. 프로젝트 이름은 헤더로 전달하고 환경변수에 등록하지 않습니다. DDK-128/129/130 작업 조회·해결·중단에도 같은 프로젝트/사용자 컨텍스트를 사용합니다. 다른 컨텍스트에서는 기존 결과를 조회할 수 없습니다. 이는 저장 범위 구분이며 인증된 소유자 증명은 아닙니다.

기존 p2 저장 포맷과 해시 배열 순서는 유지했습니다. 이전 호출의 서비스 ID/사용자 sub와 **동일한 값**을 새 clientId/actorId로 전달하면 같은 저장 범위를 사용합니다. 값을 바꾸면 기존 중복 결과를 찾지 못하므로 이전 시 미확정 요청을 정리하거나 기존 식별자를 유지해야 합니다. 신규 system 기본값이 과거 사용자 식별자를 자동으로 대체하지 않습니다.

JOB-007의 leaseToken은 작업 선점 증명이며 계속 사용합니다. 동일 프로젝트/사용자 컨텍스트로 ack하고 만료·변조·다른 컨텍스트는 거부합니다. 이것은 제거한 서비스 인증키와 별개의 실행 중복 방지 데이터입니다. FCM 토큰, DB 비밀번호와 카드 암호화 키도 각각 기존 업무 용도로 유지합니다.

## 데이터·계산·트랜잭션·복구 업무 계약


### 기준 및 범위

접속·인증은 후속 사용자 지시의 [localhost 내부 호출 정책](https://github.com/toanyOfficial/tenAPI/blob/6913c197bf4757800eea4bb26e6d9a931bb32637/docs/internal-api.md)을 적용합니다. 서비스 자격증명과 프로젝트별 접근 목록을 제거하고 사용자 로그인 검증은 호출 프로젝트에 둡니다. 메타데이터를 생략한 시스템 호출은 ADMIN이며, 전달된 CUSTOMER 컨텍스트의 DB 소유권 비교는 유지합니다.

업무 기준은 사용자 첨부 `DANDORAK_API_DEVELOPMENT_SPEC_v2.xlsx`(118 HTTP API·8 내부 작업)입니다. 최초 명세는 개발 기준에서 교체했습니다. [카탈로그](https://github.com/toanyOfficial/tenAPI/blob/6913c197bf4757800eea4bb26e6d9a931bb32637/src/dandorak/spec/catalog.json)는 원문 필드 **후보**와 요구사항의 추적 자료이며 런타임 라우트나 임의 CRUD를 생성하는 입력이 아닙니다. 확정 요청·응답·필수 필드는 [OpenAPI](https://github.com/toanyOfficial/tenAPI/blob/6913c197bf4757800eea4bb26e6d9a931bb32637/docs/openapi.json)를 따릅니다.

DB는 제공 `dandorak.zip/dandorak.sql`의 MySQL Community Server 9.4.0 구조를 기준으로 합니다. 총 43개 중 단도락 업무 범위의 38개 테이블을 매핑했습니다. 관련 없는 송금 업무 5개는 제외하며 [provenance](https://github.com/toanyOfficial/tenAPI/blob/6913c197bf4757800eea4bb26e6d9a931bb32637/docs/schema/provenance.json)에 기록했습니다. 사용자 데이터 INSERT는 0건입니다. 테스트 DDL은 격리 DB에서만 적용합니다. 운영에서는 synchronize/migrationsRun/dropSchema를 항상 false로 두고 DDL·migration을 실행하지 않습니다.

식재료·레시피 17개 API는 라우트·모델·의존성·추적표에서 제거했습니다. 외부 SMS/FCM 전송·네이버 수집·주소검색·상품 이미지 파일·AI·채널별 승인/접수 시각 판단은 구현 범위에서 제외합니다. DB의 이미지/JSON 컬럼은 해당 데이터만 처리합니다.

### 브라우저 테스트 화면

단일 환경변수 관리자 계정과 서버 세션으로 보호하는 `/console`을 제공합니다. 고정된 localhost API로만 요청을 중계하며 업무 쓰기는 명시적 확인을 요구합니다. 화면용 세션·CSRF·만료·비밀번호 생성·프록시 범위는 [콘솔 계약](https://github.com/toanyOfficial/tenAPI/blob/6913c197bf4757800eea4bb26e6d9a931bb32637/docs/console.md)을 따릅니다. 기존 업무 API의 서비스 인증을 복원하거나 업무 테이블을 추가하지 않습니다.

### 계층과 응답

HTTP Controller는 입력 검증/응답 전송을, Service는 권한·업무 규칙·트랜잭션 경계를 담당합니다. Repository는 제공 스키마에 한정한 파라미터 바인딩 질의와 데이터 매핑을 실행합니다. 주문 메뉴/가용량/정산 원천은 별도의 도메인 Repository를 사용합니다. 내부 공통 Repository의 테이블·컬럼 매핑은 제공 스키마로 검증하며, 요청자가 SQL이나 테이블명을 지정하는 API는 없습니다. Entity나 SELECT * 결과를 그대로 응답하지 않고 화이트리스트 응답 DTO를 사용합니다.

성공 JSON은 `{data,requestId}`, 오류는 `{error:{code,message},requestId}`입니다. requestId는 API가 생성하며 X-Request-ID로도 반환합니다. 파일은 StreamableFile과 MIME/Content-Disposition으로 반환합니다. 입력은 허용하지 않은 필드를 400으로 거부합니다. 목록은 page≥1, pageSize≤100 및 문자열 total을 사용하고 안정적인 ID 정렬을 적용합니다. 결제 원천 검색은 최대 366일·원천별 1,000개, 자동 후보는 최대 92일로 제한합니다. 범위를 초과하면 좁혀 조회해야 합니다.

400 입력, 403 내부 접속/업무 역할, 404 없음, 409 버전/중복/상태 충돌, 413 크기 초과, 422 업무 검증, 503 DB/필수 의존성 장애를 구분합니다. SQL·예외 문자열·토큰·카드번호·입력값은 오류에 복사하지 않습니다. 운영 로그는 requestId·호출 프로젝트 이름·상태·시간만 기록합니다.

### 금액·시간·JSON

- 원화는 정수입니다. 입력은 정수 문자열 또는 안전한 정수, BIGINT 식별자·DECIMAL·집계 금액은 문자열로 전달합니다. 계산은 BigInt로 수행하고 실제 INT/SMALLINT/DECIMAL 범위를 확인합니다. 소수 원화 정산을 반올림해 숨기지 않고 거부합니다. 정규화된 마케팅 지표 DECIMAL(18,4)는 문자열로 보존합니다.
- `order_date`는 기존 UTC DATETIME 의미를 유지하고 응답에 Z를 붙입니다. 일자별 질의/집계는 KST로 변환합니다. `pickup_ready_at`, 결제 `requested_at`, 푸시 `scheduled_at`은 기존 KST wall-clock DATETIME이며 +09:00으로 반환합니다. 시간 입력은 ISO 8601, 오프셋 없는 업무 시각은 KST입니다. 세션 time_zone은 +00:00으로 명시합니다.
- 내부 구조가 불명확한 JSON은 **인코딩된 JSON 문자열**로 조회·저장하여 큰 정수와 원문 구조를 보존합니다. 구조가 확인된 컬럼만 업무 처리에 사용합니다. `included_item_set`은 기본 상품 ID 배열, 거래처 `category_set`은 카테고리 ID 배열, `item_set`은 dandorak_item_client.id 배열입니다. 잘못된 기존 구조는 그 구조에 의존하는 처리만 거부하며 다른 API는 계속 동작합니다.
- 주문 remarks JSON은 기존 remarks/checklist 및 배송·수거 메타데이터를 보존합니다. 단순 비고 수정에서 알 수 없는 기존 키를 삭제하지 않습니다. 검수·배송 부분 수정으로 수거 여부를 바꾸려면 요금 일관성을 위해 전체 주문 PATCH/preview를 사용합니다.

JSON·요금·저장 시각·세금 양식 등 확인 자료는 기존 `toanyOfficial/dandorak_web`의 **1e138760fd64296e25892f778f14845b1ba87652**를 읽기 전용으로 참조했습니다. `.env`·DB 접속 파일은 읽지 않았으며 웹 소스는 변경하지 않았습니다. v2와 충돌하는 과거 요금/채널 정책은 가져오지 않았습니다. [참조 provenance](https://github.com/toanyOfficial/tenAPI/blob/6913c197bf4757800eea4bb26e6d9a931bb32637/docs/reference-provenance.json) 참조.

### 주문·견적·결제·장부

배송 119·수거 91의 실제 단가는 DB에서 읽습니다. 일반 수거 계산의 N은 PRODUCT 수량이며 곁들이도 포함하고 GOODS/OTHER/SERVICE는 제외합니다. v2 공식에 따라 무료/수거 없음, `N×Pp<D`일 때 운송 배수, 그 외 수거 N을 적용합니다. 단골은 기존 delivery_qty와 pickup_qty를 고정 수량으로 사용하며 수거가 필요한 경우 둘 다 119 수량에 합칩니다. 관리자의 명시적 MANUAL만 수동 요금을 허용합니다.

전체 주문 POST/PATCH와 preview는 같은 계산기를 사용합니다. 요금 입력 기준이 동일하면 저장 단가·수동 구성·합계를 보존합니다. AUTO로 명시하면 재계산합니다. 주문 상세·기본 견적·기본 결제요청·마케팅 답변·시간대 가용량은 하나의 트랜잭션으로 저장합니다. 수정 시 상세 ID, 편집/분할/복수 견적과 복수 결제요청을 보존합니다. 이미 매핑된 견적의 임의 변경은 거부하고 완료 견적은 일반 동기화에서 보존합니다. 거래처 JSON/상품가격은 서버에서 다시 읽습니다. 취소·복원은 명시적이며 실제 변경 때만 안정적인 알림 eventId를 반환합니다.

가용량은 KST 점심 10~15시/오후 15~19시 활성 주문을 집계합니다. 수동 상태가 우선하고 자동은 10건부터 busy, 15건부터 closed입니다. busy 최소 주문액은 1.5배를 천 원 단위 올림합니다. 가용량 읽기는 DB에 쓰지 않습니다. 생성/변경/취소/복원과 JOB-008은 같은 슬롯을 정렬해 잠그고 캐시를 갱신합니다. 채널별 접수 시각 제한·승인 여부는 검사하지 않습니다.

결제 원천은 quote/card/tax/remain의 닫힌 enum입니다. 한 map 행에는 정확히 하나의 원천만 저장하고 group_id로 묶습니다. 취소·완료·중복 원천, 0 이하 금액, 변경된 previewKey를 거부합니다. 원천 날짜는 견적=주문 KST 일시, 카드=거래일, 세금=작성일, 잔액=생성일입니다. 자동 1단계는 동일 일자·10원 반올림 버킷의 같은 개수/동일 총액 후보, 2단계는 사용자가 고른 정확한 합계 그룹입니다. 자동 매핑은 차액 0만 허용합니다. 수동 완료는 기존 계약의 10원 허용 오차를 유지하고 이를 초과하는 차액은 최신 실제 원천의 미수/선수 잔액으로 생성합니다. 사용한 잔액은 소진하고 잔액만으로 구성된 완료·잔액에서 다시 차액 생성은 거부합니다. 임시 그룹은 부분완료이며 그룹 전체 원천을 재검증합니다. 순차 그룹 번호 할당과 모든 그룹 쓰기는 같은 MySQL advisory lock으로 직렬화합니다.

장부는 이전잔액+주문액-결제액+조정액을 정수로 계산합니다. 장부 키 잠금과 역사 행 수정 후 후속 잔액 갱신을 같은 트랜잭션으로 처리합니다. 통계/단골 월 정산 금액은 취소 제외 주문 상세의 매출 합계이며 입금 완료 매출을 의미하지 않습니다. 카테고리별 합계는 현재 소속에 따라 중복 집계될 수 있습니다.

### 중복·동시성·복구

쓰기에는 Idempotency-Key(1~128 ASCII)와 본문·버전을 포함한 SHA-256을 사용합니다. 범위는 내부 호출 프로젝트 이름+사용자 ID(생략 시 system)+API ID+자원입니다. 쓰기와 작업 복구에는 X-Internal-Client가 필요하며 권한 등록은 아닙니다. 같은 키/본문은 저장 결과를 재현하고 다른 본문은 409입니다. 재현 전에도 현재 내부 호출 컨텍스트의 역할·객체 조건을 검사합니다. 수정은 If-Match 또는 명시적 원천 version/previewKey로 충돌을 검사합니다.

기존 `dandorak_kakao_order_mutations`와 `dandorak_kakao_quote_requests`를 **공통 작업 저장 어댑터**로 사용합니다. 새 테이블은 만들지 않습니다. 테이블명이 기존 채널 이름이어도 카카오 주문 로직을 구현한 것은 아닙니다. `p2`+해시 namespace를 사용해 기존 요청과 구분하고 control의 order_id/quote_id는 NULL로 둡니다. 제어 상태는 EXECUTING/FAILED/ABORTED/COMMITTED, 결과는 소유자 해시와 함께 저장합니다. 업무 데이터·결과·COMMITTED는 원자적으로 커밋됩니다.

응답 operationId로 DDK-128/129에서 소유 작업을 확인할 수 있습니다. UNKNOWN/EXECUTING/FAILED에서는 원래 키·본문으로 재시도할 수 있습니다(UNKNOWN은 커밋 실패의 확정이 아님). DDK-130은 원래 키와 action/resource 증명을 받아 미커밋 작업만 ABORTED로 봉인합니다. 커밋 직전 상태 잠금이 중단 요청과 경합하므로 중단이 먼저 커밋되면 업무 전체가 rollback됩니다. 이미 COMMITTED이면 409이며 주문 취소를 대신하지 않습니다. FAILED 재시도와 프로세스/연결 재시작 후 replay를 검증했습니다. 운영에서는 결과 보존 기간을 호출 서비스의 최대 재시도 기간 이상으로 정해야 하며 이 PR은 자동 삭제하지 않습니다.

DB 연결은 통신 암호화 없이 서버 내부 접속을 전제로 하며, 최초 비밀번호 인증에는 드라이버의 RSA 공개키 수신 기능을 사용합니다. 외부 네트워크의 중간자 공격을 방어하는 구성은 아닙니다.

MySQL READ COMMITTED, 행 잠금, 제한된 GET_LOCK을 사용합니다. 이 잠금 규약에 참여하지 않는 기존 웹의 직접 DB 쓰기와 동시에 동일 업무를 처리해서는 안 됩니다. 이전 시 쓰기 소유자를 하나로 전환합니다.

### 파일·민감정보·내부 작업

결제 파일은 메모리 내 multipart `file` 또는 명시적 JSON base64로 처리합니다. XLSX만 지원하며 2MiB/500행, ZIP 실제 확장 12MiB/1,000 entry 제한과 수식·필수 값·중복을 검사합니다. 오래된 XLS/HTML 파일은 XLSX로 변환해야 합니다. 저장 시 같은 파일을 다시 파싱하고 previewKey·선택행·DB 중복을 재검사합니다. 카드번호는 마스킹해 원천 테이블에 저장합니다. 취소 행은 검토 결과로 반환하며 신규 매핑 대상으로 삽입하지 않습니다. 요청/파일을 서버 파일 시스템에 보관하지 않습니다.

세금 발급 preview는 수신자 등록번호·바이트 길이·이메일·주문별 합계·분할 금액을 검증합니다. 기본/분리/사업자별 합산을 지원하고 공급가액은 기존 반올림 규칙으로 정수 계산합니다. 검증 통과 시 확인된 59열 양식의 7행부터 XLSX로 작성합니다. 양식 내 comments/VML 경로만 ExcelJS 호환 형태로 정규화했으며 안내/예시 시트와 셀 내용은 보존했습니다. 실제 홈택스 제출·발급은 하지 않습니다.

CARD_ONLINE 신규 번호는 Luhn/유효기간 검증 후 32바이트 CARD_ENCRYPTION_KEY_BASE64로 AES-256-GCM 암호화합니다. 키가 없으면 해당 요청만 503입니다. 키가 설정됐지만 잘못되면 시작 시 거부합니다. 응답/로그/작업 결과에 평문·암호문을 내보내지 않습니다. 기존 OPS 암호문을 임의 재암호화/복호화하지 않고 명시적 수정에서 보존합니다. 현재 API에는 카드번호 복호화·외부 결제 실행 기능이 없습니다. 기존 카드 키와 신규 키의 운영 보존/교체는 별도 비밀 관리 절차로 관리합니다.

내부 JOB 경로는 `/api/v1/dandorak/internal/jobs`에 있으며 내부 ADMIN/시스템 컨텍스트를 사용합니다. JOB-001은 28일 집계, 002는 다음날 문자 대상 데이터, 003~006은 DB rule/template를 사용한 작업 생성, 007은 claim/ack와 토큰 만료 저장, 008은 최대 28일 가용량 재계산입니다. 타이머·cron·외부 SDK는 없습니다. 업무 시계는 서버 KST입니다. rule/template가 없거나 비활성이면 생성 없이 skipped를 반환하며 임의 기본 데이터를 심지 않습니다.

푸시 claim은 SKIP LOCKED, 2분 lease, 최대 5회, 실패 backoff를 사용합니다. lease는 내부 호출 프로젝트·사용자·수신자 ID 집합에 묶이고 ack가 만료/변조되면 409입니다. SENT/EXPIRED 대상은 재선점에서 제외합니다. 발송 후 ack 이전 호출 서버가 죽으면 외부 중복 전달 가능성이 있으므로 호출 서비스도 안정적인 jobId로 중복을 제어해야 합니다. claim 응답 토큰은 작업을 선점한 내부 발송 서버에만 전달하며 로그에 기록하지 않습니다. 운영 전 기존 enqueue/발송 실행자를 중복 가동하지 않도록 전환합니다.

### 추가 확인

제공 DDL이나 제외 기능의 추가 자료를 요구하지 않습니다. 운영 웹별 로그인 세션/역할을 내부 메타데이터에 연결하는 수용 검증, DB 최소 권한·내부 연결·포트 설정, 외부 발송 측 중복 방지 및 실제 세금 업로드 수용 확인은 각 서비스의 이전 단계 조건입니다. 이는 전체 API 구현의 선행 차단 사유로 취급하지 않습니다.

## 전체 업무 API 목록

아래 ADMIN 표시는 구현의 관리자 전용 진입 검사를 뜻합니다. 다른 항목이 무조건 모든 CUSTOMER에 허용된다는 뜻은 아닙니다. 객체 소유권·전화번호·업무 상태 등의 검사는 각 서비스에서 추가 수행합니다. 시스템 컨텍스트를 고객 인증 우회에 사용하지 않습니다.

| ID | HTTP | 경로 | 업무 | 처리 분류 | 진입 역할 |
|---|---|---|---|---|---|
| [DDK-001](#api-ddk-001) | GET | &#96;/api/v1/dandorak/admin-orders&#96; | 관리자 주문 및 카테고리별 수량·견적합계 조회 | 조회·검증·계산 | ADMIN |
| [DDK-004](#api-ddk-004) | GET | &#96;/api/v1/dandorak/customer/district-policy&#96; | 지역별 최소주문금액·배송비 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-005](#api-ddk-005) | GET | &#96;/api/v1/dandorak/customer/duplicate-orders&#96; | 고객 전화번호·주문일 기반 중복 주문 확인 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-006](#api-ddk-006) | GET | &#96;/api/v1/dandorak/customer/goods-menus&#96; | 고객 추가상품·포함상품 구성 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-007](#api-ddk-007) | GET | &#96;/api/v1/dandorak/customer/marketing-survey&#96; | 설문 유형별 질문 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-008](#api-ddk-008) | GET | &#96;/api/v1/dandorak/customer/order-availability&#96; | 시간대별 주문 가능 여부 계산 및 상태 동기화 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-009](#api-ddk-009) | GET | &#96;/api/v1/dandorak/customer/orders&#96; | 고객 최근 주문 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-010](#api-ddk-010) | GET | &#96;/api/v1/dandorak/customer/product-menus&#96; | 고객 상품 메뉴 카테고리 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-011](#api-ddk-011) | GET | &#96;/api/v1/dandorak/dandorak-items&#96; | 단도락 품목 검색 | 조회·검증·계산 | ADMIN |
| [DDK-012](#api-ddk-012) | GET | &#96;/api/v1/dandorak/delivery-map&#96; | 배송 지도 주문·기사·저장 좌표 조회 | 조회·검증·계산 | ADMIN |
| [DDK-013](#api-ddk-013) | PATCH | &#96;/api/v1/dandorak/delivery-map/geocode&#96; | 배송 주소·좌표 저장 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-014](#api-ddk-014) | PATCH | &#96;/api/v1/dandorak/delivery-map/geocode-select&#96; | 선택된 배송 주소·좌표 저장 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-015](#api-ddk-015) | PATCH | &#96;/api/v1/dandorak/delivery-map/assignment&#96; | 배송 배차 변경 · 기사·배송순서·출발시간 변경 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-016](#api-ddk-016) | GET | &#96;/api/v1/dandorak/delivery&#96; | 배송 주문·기사·카테고리 집계 조회 | 조회·검증·계산 | ADMIN |
| [DDK-017](#api-ddk-017) | PATCH | &#96;/api/v1/dandorak/delivery&#96; | 배송 완료·순서·시간 등 주문 상태 변경 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-026](#api-ddk-026) | GET | &#96;/api/v1/dandorak/invoice&#96; | 주문·견적 기반 거래명세서 생성 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-027](#api-ddk-027) | GET | &#96;/api/v1/dandorak/kitchen&#96; | 주방 주문·카테고리 수량·기사 목록 조회 | 조회·검증·계산 | ADMIN |
| [DDK-028](#api-ddk-028) | PATCH | &#96;/api/v1/dandorak/kitchen&#96; | 주방 주문 배차 변경 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-029](#api-ddk-029) | GET | &#96;/api/v1/dandorak/ledger-management/orders&#96; | 장부 내역 조회 · 장부 연결 주문 검색 | 조회·검증·계산 | ADMIN |
| [DDK-030](#api-ddk-030) | GET | &#96;/api/v1/dandorak/ledger-management/entries&#96; | 장부 내역 조회 · 장부 잔액·내역 조회 | 조회·검증·계산 | ADMIN |
| [DDK-031](#api-ddk-031) | POST | &#96;/api/v1/dandorak/ledger-management&#96; | 장부 등록 및 잔액 계산 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-032](#api-ddk-032) | PATCH | &#96;/api/v1/dandorak/ledger-management&#96; | 장부 수정 및 후속 잔액 재계산 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-033](#api-ddk-033) | POST | &#96;/api/v1/dandorak/marketing-analysis/extension/import&#96; | 수집 완료 통계 원본·지표 저장 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-034](#api-ddk-034) | GET | &#96;/api/v1/dandorak/marketing-analysis/monthly&#96; | 스마트플레이스 운영 통계표 조회 | 조회·검증·계산 | ADMIN |
| [DDK-035](#api-ddk-035) | POST | &#96;/api/v1/dandorak/marketing-analysis/naver/import&#96; | 정규화된 네이버 통계 저장 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-036](#api-ddk-036) | GET | &#96;/api/v1/dandorak/monthly-status/notifications&#96; | 월간현황 미처리 주문 알림 조회 | 조회·검증·계산 | ADMIN |
| [DDK-037](#api-ddk-037) | PATCH | &#96;/api/v1/dandorak/monthly-status/notifications&#96; | 월간현황 주문 알림 완료 처리 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-038](#api-ddk-038) | GET | &#96;/api/v1/dandorak/order-audit&#96; | 내부 주문 검수 데이터 조회 | 조회·검증·계산 | ADMIN |
| [DDK-039](#api-ddk-039) | PUT | &#96;/api/v1/dandorak/order-audit&#96; | 주문 배송위치·비고·체크리스트 수정 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-040](#api-ddk-040) | GET | &#96;/api/v1/dandorak/order-detail&#96; | 주문 상세 및 결제요청 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-041](#api-ddk-041) | PATCH | &#96;/api/v1/dandorak/order-detail&#96; | 주문 사무실 결제 여부 변경 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-042](#api-ddk-042) | GET | &#96;/api/v1/dandorak/order-lookup/{id}/comparative-quote/draft&#96; | 비교견적서 초안 또는 HTML 생성 · 편집 견적 기반 비교견적 수동초안 조회 | 조회·검증·계산 | ADMIN |
| [DDK-043](#api-ddk-043) | GET | &#96;/api/v1/dandorak/order-lookup/{id}/comparative-quote/html&#96; | 비교견적서 초안 또는 HTML 생성 · 주문 기반 비교견적 HTML 생성 | 조회·검증·계산 | ADMIN |
| [DDK-044](#api-ddk-044) | POST | &#96;/api/v1/dandorak/order-lookup/{id}/comparative-quote&#96; | 편집 초안 기반 비교견적서 HTML 생성 | 조회·검증·계산 | ADMIN |
| [DDK-045](#api-ddk-045) | PATCH | &#96;/api/v1/dandorak/order-lookup/{id}/printed&#96; | 주문 인쇄 완료 표시 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-046](#api-ddk-046) | GET | &#96;/api/v1/dandorak/order-lookup/{id}&#96; | 주문조회 상세·분할견적 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-047](#api-ddk-047) | POST | &#96;/api/v1/dandorak/orders/{orderId}/cancel&#96; | 주문 취소 및 주문가능 상태 갱신 | 쓰기·중복 키 필요 | 컨텍스트·객체 조건 검사 |
| [DDK-048](#api-ddk-048) | GET | &#96;/api/v1/dandorak/order-lookup/consolidated-quote&#96; | 통합견적 대상 주문·기본견적 조회 | 조회·검증·계산 | ADMIN |
| [DDK-049](#api-ddk-049) | POST | &#96;/api/v1/dandorak/order-lookup/consolidated-quote&#96; | 선택 주문의 통합견적 문서 생성 | 조회·검증·계산 | ADMIN |
| [DDK-050](#api-ddk-050) | GET | &#96;/api/v1/dandorak/order-lookup&#96; | 기간·전화번호·상호·활동순 주문 검색 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-051](#api-ddk-051) | GET | &#96;/api/v1/dandorak/order-service-prices&#96; | 배송비·수거비 서비스 품목 가격 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-052](#api-ddk-052) | POST | &#96;/api/v1/dandorak/order-service-prices&#96; | 서비스 가격 기반 배송·수거 요금 계산 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-053](#api-ddk-053) | POST | &#96;/api/v1/dandorak/order/address-resolve&#96; | 확정 주소의 지역 정책·배송비 계산 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-054](#api-ddk-054) | GET | &#96;/api/v1/dandorak/order/menu-candidates&#96; | 전화번호별 선택 가능한 실시간 메뉴 후보 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-055](#api-ddk-055) | POST | &#96;/api/v1/dandorak/order/verified-items&#96; | 요청 품목 ID의 현재 메뉴·배송품목 검증 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-056](#api-ddk-056) | GET | &#96;/api/v1/dandorak/orders/{orderId}&#96; | 주문 입력 화면용 상세 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-057](#api-ddk-057) | GET | &#96;/api/v1/dandorak/orders/categories&#96; | 거래처별 접근 가능한 메뉴 카테고리 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-058](#api-ddk-058) | GET | &#96;/api/v1/dandorak/orders/checklist&#96; | 주문 체크리스트 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-059](#api-ddk-059) | GET | &#96;/api/v1/dandorak/orders/keymap&#96; | 카테고리별 키맵 메뉴 및 수거 품목 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-060](#api-ddk-060) | GET | &#96;/api/v1/dandorak/orders/payment-profile&#96; | 주문 조회 · 최근 결제요청·채널닉네임 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-061](#api-ddk-061) | GET | &#96;/api/v1/dandorak/orders/history&#96; | 주문 조회 · 고객 주문이력 검색 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-062](#api-ddk-062) | GET | &#96;/api/v1/dandorak/orders/recent&#96; | 주문 조회 · 최근 주문 페이징 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-063](#api-ddk-063) | GET | &#96;/api/v1/dandorak/orders/by-date&#96; | 주문 조회 · 일자별 주문 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-064](#api-ddk-064) | POST | &#96;/api/v1/dandorak/orders&#96; | 관리자·거래처 주문 생성 및 견적·결제요청 저장 | 쓰기·중복 키 필요 | 컨텍스트·객체 조건 검사 |
| [DDK-065](#api-ddk-065) | PATCH | &#96;/api/v1/dandorak/orders/{orderId}&#96; | 관리자·거래처 주문 수정 및 견적·결제요청 동기화 | 쓰기·중복 키 필요 | 컨텍스트·객체 조건 검사 |
| [DDK-066](#api-ddk-066) | POST | &#96;/api/v1/dandorak/payment-management/auto-mapping/apply/step1&#96; | 자동매핑 승인 적용 · 자동매핑 1단계 apply | 쓰기·중복 키 필요 | ADMIN |
| [DDK-067](#api-ddk-067) | POST | &#96;/api/v1/dandorak/payment-management/auto-mapping/apply/step2&#96; | 자동매핑 승인 적용 · 자동매핑 2단계 apply | 쓰기·중복 키 필요 | ADMIN |
| [DDK-068](#api-ddk-068) | POST | &#96;/api/v1/dandorak/payment-management/auto-mapping/preview/step1&#96; | 자동매핑 후보 추천 · 자동매핑 1단계 preview | 조회·검증·계산 | ADMIN |
| [DDK-069](#api-ddk-069) | POST | &#96;/api/v1/dandorak/payment-management/auto-mapping/preview/step2&#96; | 자동매핑 후보 추천 · 자동매핑 2단계 preview | 조회·검증·계산 | ADMIN |
| [DDK-070](#api-ddk-070) | POST | &#96;/api/v1/dandorak/payment-management/manual-mapping/apply-temporary&#96; | 수동매핑 임시 저장 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-071](#api-ddk-071) | POST | &#96;/api/v1/dandorak/payment-management/manual-mapping/apply&#96; | 수동매핑 적용 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-072](#api-ddk-072) | POST | &#96;/api/v1/dandorak/payment-management/manual-mapping/complete&#96; | 수동매핑 완료 및 잔액 생성 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-073](#api-ddk-073) | POST | &#96;/api/v1/dandorak/payment-management/manual-mapping/group-load&#96; | 수동매핑 저장된 그룹 원천자료 불러오기 | 조회·검증·계산 | ADMIN |
| [DDK-074](#api-ddk-074) | GET | &#96;/api/v1/dandorak/payment-management/manual-mapping/sources&#96; | 수동매핑 원천자료 검색 | 조회·검증·계산 | ADMIN |
| [DDK-075](#api-ddk-075) | POST | &#96;/api/v1/dandorak/payment-management/remain-mapping/apply/temporary&#96; | 잔액매핑 임시 저장 또는 완료 적용 · 잔액 매핑 임시 저장 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-076](#api-ddk-076) | POST | &#96;/api/v1/dandorak/payment-management/remain-mapping/apply/complete&#96; | 잔액매핑 임시 저장 또는 완료 적용 · 잔액 매핑 완료 및 소진 처리 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-077](#api-ddk-077) | POST | &#96;/api/v1/dandorak/payment-management/remain-mapping/force-complete&#96; | 잔액 강제 소진 완료 및 메모 저장 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-078](#api-ddk-078) | POST | &#96;/api/v1/dandorak/payment-management/remain-mapping/preview&#96; | 잔액매핑 금액·소진 결과 미리보기 | 조회·검증·계산 | ADMIN |
| [DDK-079](#api-ddk-079) | GET | &#96;/api/v1/dandorak/payment-management/remain-mapping/sources&#96; | 미소진 잔액 및 매핑 후보 원천 검색 | 조회·검증·계산 | ADMIN |
| [DDK-080](#api-ddk-080) | GET | &#96;/api/v1/dandorak/payment-management&#96; | 결제 매핑 그룹·원천자료·상태 조회 | 조회·검증·계산 | ADMIN |
| [DDK-081](#api-ddk-081) | POST | &#96;/api/v1/dandorak/payment-management/upload/apply&#96; | 승인·세금계산서·현금영수증 엑셀 선택행 저장 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-082](#api-ddk-082) | POST | &#96;/api/v1/dandorak/payment-management/upload&#96; | 엑셀 업로드 원천 분류·검증·DB 중복 확인 | 조회·검증·계산 | ADMIN |
| [DDK-083](#api-ddk-083) | GET | &#96;/api/v1/dandorak/payment-requests/monthly&#96; | 결제요청 조회 · 월 정산 결제요청 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-084](#api-ddk-084) | GET | &#96;/api/v1/dandorak/payment-requests/by-order&#96; | 결제요청 조회 · 주문별 결제요청 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-085](#api-ddk-085) | GET | &#96;/api/v1/dandorak/payment-requests/detail&#96; | 결제요청 조회 · 결제요청 상세 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-086](#api-ddk-086) | GET | &#96;/api/v1/dandorak/payment-requests/list&#96; | 결제요청 조회 · 결제요청 목록 조회 | 조회·검증·계산 | ADMIN |
| [DDK-087](#api-ddk-087) | POST | &#96;/api/v1/dandorak/payment-requests&#96; | 주문 결제요청 추가 | 쓰기·중복 키 필요 | 컨텍스트·객체 조건 검사 |
| [DDK-088](#api-ddk-088) | DELETE | &#96;/api/v1/dandorak/payment-requests&#96; | 주문 결제요청 삭제 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-089](#api-ddk-089) | PATCH | &#96;/api/v1/dandorak/payment-requests/tax-completed&#96; | 결제요청 완료 여부 변경 · 세금계산서·현금영수증 발행 완료 변경 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-090](#api-ddk-090) | PATCH | &#96;/api/v1/dandorak/payment-requests/completed&#96; | 결제요청 완료 여부 변경 · 결제업무 완료 변경 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-091](#api-ddk-091) | POST | &#96;/api/v1/dandorak/payment-requests/tax-invoice-excel/preview&#96; | 주문별 세금계산서 발급자료 검증 및 엑셀 생성 · 세금계산서 발급자료 검증·미리보기 | 조회·검증·계산 | ADMIN |
| [DDK-092](#api-ddk-092) | POST | &#96;/api/v1/dandorak/payment-requests/tax-invoice-excel/download&#96; | 주문별 세금계산서 발급자료 검증 및 엑셀 생성 · 세금계산서 발급 엑셀 다운로드 | 조회·검증·계산 | ADMIN |
| [DDK-093](#api-ddk-093) | PATCH | &#96;/api/v1/dandorak/push/subscription&#96; | 디바이스 푸시 구독 상태 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-094](#api-ddk-094) | POST | &#96;/api/v1/dandorak/push/subscription&#96; | 디바이스 푸시 구독 등록·갱신 | 쓰기·중복 키 필요 | 컨텍스트·객체 조건 검사 |
| [DDK-095](#api-ddk-095) | GET | &#96;/api/v1/dandorak/quote/print&#96; | 견적서 인쇄용 HTML 생성 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-096](#api-ddk-096) | GET | &#96;/api/v1/dandorak/quote/detail&#96; | 견적 조회 · 견적 상세 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-097](#api-ddk-097) | GET | &#96;/api/v1/dandorak/quote/by-order&#96; | 견적 조회 · 주문 연결 견적 목록 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-098](#api-ddk-098) | POST | &#96;/api/v1/dandorak/quote&#96; | 주문으로 기본 가견적 생성 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-099](#api-ddk-099) | PUT | &#96;/api/v1/dandorak/quote&#96; | 견적 정보·상세 수정 및 금액 재계산 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-107](#api-ddk-107) | GET | &#96;/api/v1/dandorak/regular-orders/invoice-batch&#96; | 정기주문 거래명세서 일괄 생성 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-108](#api-ddk-108) | GET | &#96;/api/v1/dandorak/regular-orders/bootstrap&#96; | 정기주문 조회 · 정기주문 초기 거래처·메뉴·운송품목 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-109](#api-ddk-109) | GET | &#96;/api/v1/dandorak/regular-orders/history&#96; | 정기주문 조회 · 거래처 주문이력 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-110](#api-ddk-110) | GET | &#96;/api/v1/dandorak/regular-orders/payment-profile&#96; | 정기주문 조회 · 최근 결제 프로필 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-111](#api-ddk-111) | GET | &#96;/api/v1/dandorak/regular-orders/settlement&#96; | 정기주문 조회 · 거래처 월별 정산 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-112](#api-ddk-112) | GET | &#96;/api/v1/dandorak/regular-orders/invoice-range&#96; | 정기주문 조회 · 명세서 대상 주문 ID 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-113](#api-ddk-113) | GET | &#96;/api/v1/dandorak/schedule&#96; | 직원 목록 및 근무 일정 조회 | 조회·검증·계산 | ADMIN |
| [DDK-114](#api-ddk-114) | PATCH | &#96;/api/v1/dandorak/schedule&#96; | 직원 일자별 역할 등록·수정 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-115](#api-ddk-115) | GET | &#96;/api/v1/dandorak/settlement/daily&#96; | 매출 조회 · 일별 매출 | 조회·검증·계산 | ADMIN |
| [DDK-116](#api-ddk-116) | GET | &#96;/api/v1/dandorak/settlement/weekday-monthly&#96; | 매출 조회 · 일별·품목유형별 매출 및 요일 표시 | 조회·검증·계산 | ADMIN |
| [DDK-117](#api-ddk-117) | GET | &#96;/api/v1/dandorak/settlement/daily-item&#96; | 매출 조회 · 일별 품목 매출 | 조회·검증·계산 | ADMIN |
| [DDK-118](#api-ddk-118) | GET | &#96;/api/v1/dandorak/settlement/daily-category&#96; | 매출 조회 · 일별 카테고리 매출 | 조회·검증·계산 | ADMIN |
| [DDK-119](#api-ddk-119) | GET | &#96;/api/v1/dandorak/settlement/monthly-item&#96; | 매출 조회 · 월별 품목 매출 | 조회·검증·계산 | ADMIN |
| [DDK-120](#api-ddk-120) | GET | &#96;/api/v1/dandorak/settlement/monthly-category&#96; | 매출 조회 · 월별 카테고리 매출 | 조회·검증·계산 | ADMIN |
| [DDK-121](#api-ddk-121) | POST | &#96;/api/v1/dandorak/tax-invoice/entities/{id}/alias&#96; | 거래처 검색 별칭 등록 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-122](#api-ddk-122) | DELETE | &#96;/api/v1/dandorak/tax-invoice/entities/{id}/alias&#96; | 거래처 검색 별칭 삭제 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-123](#api-ddk-123) | GET | &#96;/api/v1/dandorak/tax-invoice/entities/{id}&#96; | 세금계산서 거래처·별칭 상세 조회 | 조회·검증·계산 | ADMIN |
| [DDK-124](#api-ddk-124) | PATCH | &#96;/api/v1/dandorak/tax-invoice/entities/{id}&#96; | 세금계산서 거래처 기본정보 수정 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-125](#api-ddk-125) | GET | &#96;/api/v1/dandorak/tax-invoice/entities&#96; | 세금계산서 거래처 검색 | 조회·검증·계산 | ADMIN |
| [DDK-126](#api-ddk-126) | POST | &#96;/api/v1/dandorak/tax-invoice/entities&#96; | 세금계산서 거래처 및 기본 키워드 등록 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-127](#api-ddk-127) | POST | &#96;/api/v1/dandorak/orders/preview&#96; | 주문 등록·변경 계산 미리보기 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-128](#api-ddk-128) | GET | &#96;/api/v1/dandorak/operations/{requestId}&#96; | 공통 저장 요청 결과 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-129](#api-ddk-129) | POST | &#96;/api/v1/dandorak/operations/{requestId}/resolve&#96; | 공통 저장 요청 복구 상태 확인 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-130](#api-ddk-130) | POST | &#96;/api/v1/dandorak/operations/{requestId}/abort&#96; | 미커밋 저장 요청 중단 | 쓰기·중복 키 필요 | 컨텍스트·객체 조건 검사 |
| [DDK-131](#api-ddk-131) | GET | &#96;/api/v1/dandorak/delivery-contacts&#96; | 배송 담당 연락처 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-132](#api-ddk-132) | POST | &#96;/api/v1/dandorak/orders/{orderId}/restore&#96; | 취소 주문 복원 | 쓰기·중복 키 필요 | ADMIN |
| [DDK-133](#api-ddk-133) | GET | &#96;/api/v1/dandorak/public/menu&#96; | 공개 메뉴·카테고리·포함 품목 조회 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-134](#api-ddk-134) | GET | &#96;/api/v1/health/ready&#96; | DB 준비 상태 확인 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [DDK-135](#api-ddk-135) | POST | &#96;/api/v1/dandorak/identity/resolve&#96; | 고객·담당자 신원 및 주문이력 확인 | 조회·검증·계산 | 컨텍스트·객체 조건 검사 |
| [JOB-001](#api-job-001) | GET | &#96;/api/v1/dandorak/internal/jobs/monthly-status&#96; | 월간현황 28일 주문·상품수량·근무자 집계 | 조회·검증·계산 | ADMIN |
| [JOB-002](#api-job-002) | GET | &#96;/api/v1/dandorak/internal/jobs/next-day-sms-targets&#96; | 다음날 활성 주문 고객 문자 대상 조회 | 조회·검증·계산 | ADMIN |
| [JOB-003](#api-job-003) | POST | &#96;/api/v1/dandorak/internal/jobs/payment-imminent&#96; | 요청시각 10분 이내 미완료 결제업무 관리자 푸시 작업 생성 | 쓰기·중복 키 필요 | ADMIN |
| [JOB-004](#api-job-004) | POST | &#96;/api/v1/dandorak/internal/jobs/payment-daily&#96; | 11시30분 이후 당일 미완료 결제업무 관리자 일일 푸시 작업 생성 | 쓰기·중복 키 필요 | ADMIN |
| [JOB-005](#api-job-005) | POST | &#96;/api/v1/dandorak/internal/jobs/tomorrow-reminders&#96; | 15시 이후 다음날 활성 주문 고객 안내 푸시 작업 생성 | 쓰기·중복 키 필요 | ADMIN |
| [JOB-006](#api-job-006) | POST | &#96;/api/v1/dandorak/internal/jobs/penalty-notices&#96; | 15시 이후 위약금 구간 진입 고객 푸시 작업 생성 | 쓰기·중복 키 필요 | ADMIN |
| [JOB-007-ack](#api-job-007-ack) | POST | &#96;/api/v1/dandorak/internal/jobs/push/ack&#96; | 푸시 작업 선점·결과 및 토큰 상태 저장 | 쓰기·중복 키 필요 | ADMIN |
| [JOB-007-claim](#api-job-007-claim) | POST | &#96;/api/v1/dandorak/internal/jobs/push/claim&#96; | 푸시 작업 선점·결과 및 토큰 상태 저장 | 쓰기·중복 키 필요 | ADMIN |
| [JOB-008](#api-job-008) | POST | &#96;/api/v1/dandorak/internal/jobs/availability-recalculate&#96; | 기존 주문 시간대별 주문가능 상태 일괄 재계산 | 쓰기·중복 키 필요 | ADMIN |

<a id="api-ddk-001"></a>

## DDK-001 · 관리자 주문 및 카테고리별 수량·견적합계 조회

`GET /api/v1/dandorak/admin-orders`

- 업무 구분: 주문·주방
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_checklist, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header, dandorak_sender, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | date | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-005](#p-005) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"itemQuantities":{"type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"quantity":{"type":"string"}},"required":["itemId","quantity"],"additionalProperties":false}},"quoteTotal":{"type":"string"},"categoryQuantities":{"type":"array","items":{"type":"object","properties":{"categoryId":{"type":"string"},"quantity":{"type":"string"}},"required":["categoryId","quantity"],"additionalProperties":false}},"senders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"name":{"type":["string","null"]},"phone":{"type":["string","null"]}},"required":["id","name","phone"],"additionalProperties":false}}},"required":["orders","itemQuantities","quoteTotal","categoryQuantities","senders"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-004"></a>

## DDK-004 · 지역별 최소주문금액·배송비

`GET /api/v1/dandorak/customer/district-policy`

- 업무 구분: 주문정책
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: district_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| query | province | 필수 | string; maxLength=50 |  / 정확한 정의: [P-006](#p-006) |
| query | district | 필수 | string; maxLength=50 |  / 정확한 정의: [P-007](#p-007) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"$ref":"#/components/schemas/DistrictPolicyEnvelopeDto"}
```

### 명시된 응답 코드

200, [400 · R-002](#r-002), [403 · R-002](#r-002), [404 · R-002](#r-002), [503 · R-002](#r-002) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-005"></a>

## DDK-005 · 고객 전화번호·주문일 기반 중복 주문 확인

`GET /api/v1/dandorak/customer/duplicate-orders`

- 업무 구분: 주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | phone | 필수 | string; minLength=1; maxLength=32 |  / 정확한 정의: [P-008](#p-008) |
| query | date | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-005](#p-005) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"duplicate":{"type":"boolean"},"orders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"cancelled":{"type":"boolean"}},"required":["id","cancelled"],"additionalProperties":false}}},"required":["duplicate","orders"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-006"></a>

## DDK-006 · 고객 추가상품·포함상품 구성 조회

`GET /api/v1/dandorak/customer/goods-menus`

- 업무 구분: 상품·메뉴
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_item

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"goods":{"type":"array","items":{"type":"object","properties":{"id":{"type":"number"},"name":{"type":"string"},"long_name":{"type":"string"},"main_dish":{"type":"string"},"price":{"type":"number"},"included_item_set":{"type":["string","null"]},"item_type":{"type":"string"}},"required":["id","name","long_name","main_dish","price","included_item_set","item_type"],"additionalProperties":false}},"includedItemSets":{"type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"includedItemSetJson":{"type":"string"}},"required":["itemId","includedItemSetJson"],"additionalProperties":false}}},"required":["goods","includedItemSets"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-007"></a>

## DDK-007 · 설문 유형별 질문 조회

`GET /api/v1/dandorak/customer/marketing-survey`

- 업무 구분: 마케팅
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: marketing_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | type | 필수 | integer; minimum=1; maximum=2 |  / 정확한 정의: [P-009](#p-009) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"qId":{"type":"string"},"qCtxt":{"type":"string"},"answers":{"type":"array","items":{"type":"object","properties":{"aId":{"type":"string"},"aCtxt":{"type":"string"}},"required":["aId","aCtxt"],"additionalProperties":false}}},"required":["qId","qCtxt","answers"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-008"></a>

## DDK-008 · 시간대별 주문 가능 여부 계산 및 상태 동기화

`GET /api/v1/dandorak/customer/order-availability`

- 업무 구분: 주문정책
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_order_detail, dandorak_order_header, district_master, order_availability; 등록: order_availability; 수정: order_availability

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | date | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-005](#p-005) |
| query | time | 필수 | string; pattern="^(1[0-8]):[0-5]\\d$" |  / 정확한 정의: [P-010](#p-010) |
| query | province | 필수 | string; minLength=1; maxLength=50 |  / 정확한 정의: [P-011](#p-011) |
| query | district | 필수 | string; minLength=1; maxLength=50 |  / 정확한 정의: [P-012](#p-012) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"date":{"type":"string"},"bucket":{"type":"string","enum":["lunch","afternoon"]},"orderCount":{"type":"number"},"orderAmount":{"type":"string"},"totalQuantity":{"type":"string"},"isManual":{"type":"boolean"},"status":{"type":"string","enum":["smooth","busy","closed"]},"deliveryFee":{"type":"string"},"baseMinimumOrderAmount":{"type":"string"},"minimumOrderAmount":{"type":["string","null"]}},"required":["date","bucket","orderCount","orderAmount","totalQuantity","isManual","status","deliveryFee","baseMinimumOrderAmount","minimumOrderAmount"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-009"></a>

## DDK-009 · 고객 최근 주문 조회

`GET /api/v1/dandorak/customer/orders`

- 업무 구분: 주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, dandorak_sender

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-013](#p-013) |
| query | endDate | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-014](#p-014) |
| query | date | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-015](#p-015) |
| query | phone | 선택 | string; maxLength=32 |  / 정확한 정의: [P-016](#p-016) |
| query | title | 선택 | string; maxLength=255 |  / 정확한 정의: [P-017](#p-017) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-010"></a>

## DDK-010 · 고객 상품 메뉴 카테고리 조회

`GET /api/v1/dandorak/customer/product-menus`

- 업무 구분: 상품·메뉴
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_category, dandorak_item, dandorak_item_position

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | phone | 선택 | string; minLength=1; maxLength=32 |  / 정확한 정의: [P-020](#p-020) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"categoryId":{"type":"number"},"categoryName":{"type":"string"},"name":{"type":"string"},"longName":{"type":"string"},"price":{"type":"number"},"itemType":{"type":"string"},"seq":{"type":["number","null"]},"includedItemSetJson":{"type":["string","null"]}},"required":["itemId","categoryId","categoryName","name","longName","price","itemType","seq","includedItemSetJson"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-011"></a>

## DDK-011 · 단도락 품목 검색

`GET /api/v1/dandorak/dandorak-items`

- 업무 구분: 상품·메뉴
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | keyword | 선택 | string; maxLength=100; default="" |  / 정확한 정의: [P-021](#p-021) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"number"},"name":{"type":"string"},"long_name":{"type":"string"},"main_dish":{"type":"string"},"price":{"type":"number"},"included_item_set":{"type":["string","null"]},"item_type":{"type":"string"}},"required":["id","name","long_name","main_dish","price","included_item_set","item_type"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-012"></a>

## DDK-012 · 배송 지도 주문·기사·저장 좌표 조회

`GET /api/v1/dandorak/delivery-map`

- 업무 구분: 배송
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_order_detail, dandorak_order_header, dandorak_sender

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | date | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-005](#p-005) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"itemQuantities":{"type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"quantity":{"type":"string"}},"required":["itemId","quantity"],"additionalProperties":false}},"quoteTotal":{"type":"string"},"categoryQuantities":{"type":"array","items":{"type":"object","properties":{"categoryId":{"type":"string"},"quantity":{"type":"string"}},"required":["categoryId","quantity"],"additionalProperties":false}},"senders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"name":{"type":["string","null"]},"phone":{"type":["string","null"]}},"required":["id","name","phone"],"additionalProperties":false}}},"required":["orders","itemQuantities","quoteTotal","categoryQuantities","senders"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-013"></a>

## DDK-013 · 배송 주소·좌표 저장

`PATCH /api/v1/dandorak/delivery-map/geocode`

- 업무 구분: 배송
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_order_header; 수정: dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"headerId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"roadAddress":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"address":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"detailedAddress":{"anyOf":[{"type":"string","maxLength":255},{"type":"null"}]},"latitude":{"anyOf":[{"type":"number","minimum":-90,"maximum":90},{"type":"null"}]},"longitude":{"anyOf":[{"type":"number","minimum":-180,"maximum":180},{"type":"null"}]}},"required":["headerId","latitude","longitude"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-014"></a>

## DDK-014 · 선택된 배송 주소·좌표 저장

`PATCH /api/v1/dandorak/delivery-map/geocode-select`

- 업무 구분: 배송
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_order_header; 수정: dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"headerId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"roadAddress":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"address":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"detailedAddress":{"anyOf":[{"type":"string","maxLength":255},{"type":"null"}]},"latitude":{"anyOf":[{"type":"number","minimum":-90,"maximum":90},{"type":"null"}]},"longitude":{"anyOf":[{"type":"number","minimum":-180,"maximum":180},{"type":"null"}]}},"required":["headerId","latitude","longitude"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-015"></a>

## DDK-015 · 배송 배차 변경 · 기사·배송순서·출발시간 변경

`PATCH /api/v1/dandorak/delivery-map/assignment`

- 업무 구분: 배송
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, push_rules, push_templates; 등록: push_jobs; 수정: dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"headerId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"senderId":{"anyOf":[{"type":"integer","minimum":1,"maximum":127},{"type":"null"}]},"idx":{"anyOf":[{"type":"integer","minimum":0,"maximum":32767},{"type":"null"}]},"departTime":{"anyOf":[{"type":"string","pattern":"^([01]\\d|2[0-3])[0-5]\\d$"},{"type":"null"}]}},"required":["headerId","senderId","idx"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-016"></a>

## DDK-016 · 배송 주문·기사·카테고리 집계 조회

`GET /api/v1/dandorak/delivery`

- 업무 구분: 배송
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_checklist, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header, dandorak_sender

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | date | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-005](#p-005) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"itemQuantities":{"type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"quantity":{"type":"string"}},"required":["itemId","quantity"],"additionalProperties":false}},"quoteTotal":{"type":"string"},"categoryQuantities":{"type":"array","items":{"type":"object","properties":{"categoryId":{"type":"string"},"quantity":{"type":"string"}},"required":["categoryId","quantity"],"additionalProperties":false}},"senders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"name":{"type":["string","null"]},"phone":{"type":["string","null"]}},"required":["id","name","phone"],"additionalProperties":false}}},"required":["orders","itemQuantities","quoteTotal","categoryQuantities","senders"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-017"></a>

## DDK-017 · 배송 완료·순서·시간 등 주문 상태 변경

`PATCH /api/v1/dandorak/delivery`

- 업무 구분: 배송
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_order_detail, dandorak_order_header, order_availability; 등록: order_availability; 수정: dandorak_order_header, order_availability

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"date":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},"orderTime":{"type":"string","pattern":"^([01]\\d|2[0-3]):[0-5]\\d$"},"checklistIds":{"maxItems":100,"type":"array","items":{"type":"integer","exclusiveMinimum":0,"maximum":4294967295}},"remarks":{"anyOf":[{"type":"string","maxLength":16000},{"type":"null"}]},"completeFlag":{"type":"string","enum":["0","1"]},"idx":{"anyOf":[{"type":"integer","minimum":0,"maximum":32767},{"type":"null"}]},"title":{"anyOf":[{"type":"string","maxLength":255},{"type":"null"}]},"sender":{"anyOf":[{"type":"integer","minimum":1,"maximum":127},{"type":"null"}]},"departTime":{"anyOf":[{"type":"string","pattern":"^([01]\\d|2[0-3])[0-5]\\d$"},{"type":"null"}]},"receiver":{"anyOf":[{"type":"string","maxLength":16},{"type":"null"}]}},"required":["id"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-026"></a>

## DDK-026 · 주문·견적 기반 거래명세서 생성

`GET /api/v1/dandorak/invoice`

- 업무 구분: 견적·문서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_checklist, dandorak_item, dandorak_item_client, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | id | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-025](#p-025) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"id","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"string","format":"binary"}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-027"></a>

## DDK-027 · 주방 주문·카테고리 수량·기사 목록 조회

`GET /api/v1/dandorak/kitchen`

- 업무 구분: 주문·주방
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_checklist, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header, dandorak_sender, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | date | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-005](#p-005) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"itemQuantities":{"type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"quantity":{"type":"string"}},"required":["itemId","quantity"],"additionalProperties":false}},"quoteTotal":{"type":"string"},"categoryQuantities":{"type":"array","items":{"type":"object","properties":{"categoryId":{"type":"string"},"quantity":{"type":"string"}},"required":["categoryId","quantity"],"additionalProperties":false}},"senders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"name":{"type":["string","null"]},"phone":{"type":["string","null"]}},"required":["id","name","phone"],"additionalProperties":false}}},"required":["orders","itemQuantities","quoteTotal","categoryQuantities","senders"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-028"></a>

## DDK-028 · 주방 주문 배차 변경

`PATCH /api/v1/dandorak/kitchen`

- 업무 구분: 주문·주방
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, push_rules, push_templates; 등록: push_jobs; 수정: dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"headerId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"senderId":{"anyOf":[{"type":"integer","minimum":1,"maximum":127},{"type":"null"}]},"idx":{"anyOf":[{"type":"integer","minimum":0,"maximum":32767},{"type":"null"}]}},"required":["headerId","senderId","idx"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-029"></a>

## DDK-029 · 장부 내역 조회 · 장부 연결 주문 검색

`GET /api/v1/dandorak/ledger-management/orders`

- 업무 구분: 장부
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_ledger, dandorak_order_detail, dandorak_order_header, dandorak_quote_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | ledgerKey | 필수 | string; pattern="^\\d{1,30}$" |  / 정확한 정의: [P-026](#p-026) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"order_date":{"type":["string","null"]}},"required":["id","phone","order_date"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-030"></a>

## DDK-030 · 장부 내역 조회 · 장부 잔액·내역 조회

`GET /api/v1/dandorak/ledger-management/entries`

- 업무 구분: 장부
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_ledger, dandorak_order_header, information_schema.columns

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | ledgerKey | 필수 | string; minLength=1; maxLength=30 |  / 정확한 정의: [P-027](#p-027) |
| query | from | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-028](#p-028) |
| query | to | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-029](#p-029) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"ledger_key":{"type":"string"},"order_id":{"type":["string","null"]},"previous_balance":{"type":"string"},"order_amount":{"type":"string"},"payment_amount":{"type":"string"},"payment_date":{"type":["string","null"]},"adjustment_amount":{"type":"string"},"current_balance":{"type":"string"},"memo":{"type":["string","null"]},"created_at":{"type":"string"},"updated_at":{"type":"string"},"version":{"type":"string"}},"required":["id","ledger_key","order_id","previous_balance","order_amount","payment_amount","payment_date","adjustment_amount","current_balance","memo","created_at","updated_at","version"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-031"></a>

## DDK-031 · 장부 등록 및 잔액 계산

`POST /api/v1/dandorak/ledger-management`

- 업무 구분: 장부
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_ledger, dandorak_order_header, push_rules, push_templates; 등록: dandorak_ledger, push_jobs

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"ledgerKey":{"type":"string","pattern":"^\\d{1,30}$"},"orderId":{"anyOf":[{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},{"type":"null"}]},"orderAmount":{"anyOf":[{"type":"string","pattern":"^-?(0|[1-9]\\d*)$"},{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}]},"paymentAmount":{"anyOf":[{"type":"string","pattern":"^-?(0|[1-9]\\d*)$"},{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}]},"adjustmentAmount":{"anyOf":[{"type":"string","pattern":"^-?(0|[1-9]\\d*)$"},{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}]},"paymentDate":{"anyOf":[{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},{"type":"null"}]},"memo":{"anyOf":[{"type":"string","maxLength":16000},{"type":"null"}]}},"required":["ledgerKey","orderAmount","paymentAmount"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"},"closingBalance":{"type":"string"}},"required":["id","version","closingBalance"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-032"></a>

## DDK-032 · 장부 수정 및 후속 잔액 재계산

`PATCH /api/v1/dandorak/ledger-management`

- 업무 구분: 장부
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_ledger, dandorak_order_header, push_rules, push_templates; 등록: push_jobs; 수정: dandorak_ledger

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"ledgerKey":{"type":"string","pattern":"^\\d{1,30}$"},"orderId":{"anyOf":[{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},{"type":"null"}]},"orderAmount":{"anyOf":[{"type":"string","pattern":"^-?(0|[1-9]\\d*)$"},{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}]},"paymentAmount":{"anyOf":[{"type":"string","pattern":"^-?(0|[1-9]\\d*)$"},{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}]},"adjustmentAmount":{"anyOf":[{"type":"string","pattern":"^-?(0|[1-9]\\d*)$"},{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}]},"paymentDate":{"anyOf":[{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},{"type":"null"}]},"memo":{"anyOf":[{"type":"string","maxLength":16000},{"type":"null"}]}},"required":["id","ledgerKey","orderAmount","paymentAmount"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"},"closingBalance":{"type":"string"}},"required":["id","version","closingBalance"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-033"></a>

## DDK-033 · 수집 완료 통계 원본·지표 저장

`POST /api/v1/dandorak/marketing-analysis/extension/import`

- 업무 구분: 마케팅
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: sp_business, sp_extension_raw_import, sp_metric, sp_metric_value, sp_period; 등록: sp_api_collection, sp_business, sp_extension_raw_import, sp_metric, sp_metric_value, sp_period; 수정: sp_business, sp_extension_raw_import, sp_metric, sp_metric_value, sp_period; 삭제: sp_metric

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"captureId":{"type":"string","minLength":1,"maxLength":80},"source":{"type":"string","minLength":1,"maxLength":50},"targetType":{"type":"string","enum":["report","place","smartcall"]},"extensionVersion":{"type":"string","maxLength":50},"capturedAt":{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},"placeId":{"type":"string","minLength":1,"maxLength":50},"bookingBusinessId":{"type":"string","maxLength":50},"requestUrl":{"type":"string","maxLength":1000},"requestMethod":{"type":"string","enum":["GET","POST"]},"responseStatus":{"type":"integer","minimum":100,"maximum":599},"responseBodyJson":{"type":"string","maxLength":80000},"dataset":{"type":"object","properties":{"businessId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"periodType":{"type":"string","enum":["daily","weekly","monthly","custom"]},"startDate":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},"endDate":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},"metrics":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"source":{"type":"string","enum":["place","booking","review","report","smartcall"]},"category":{"type":"string","minLength":1,"maxLength":100},"reportKey":{"default":"","type":"string","maxLength":150},"metricCode":{"type":"string","maxLength":150},"metricName":{"type":"string","minLength":1,"maxLength":200},"valueScope":{"type":"string","enum":["daily","period_total","dimension"]},"metricDate":{"anyOf":[{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},{"type":"null"}]},"segmentKey":{"default":"","type":"string","maxLength":200},"dimensionName":{"default":"","type":"string","maxLength":150},"dimensionValue":{"default":"","type":"string","maxLength":500},"value":{"type":"string","pattern":"^-?\\d{1,14}(\\.\\d{1,4})?$"},"ranking":{"anyOf":[{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},{"type":"null"}]},"version":{"type":"string"}},"required":["source","category","metricCode","metricName","valueScope","metricDate","value"],"additionalProperties":false}}},"required":["businessId","periodType","startDate","endDate","metrics"],"additionalProperties":false}},"required":["captureId","source","targetType","extensionVersion","capturedAt","placeId","bookingBusinessId","requestUrl","requestMethod","responseStatus","responseBodyJson","dataset"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"captureId":{"type":"string"},"created":{"type":"boolean"},"periodId":{"type":"string"},"valueIds":{"type":"array","items":{"type":"string"}}},"required":["captureId","created"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-034"></a>

## DDK-034 · 스마트플레이스 운영 통계표 조회

`GET /api/v1/dandorak/marketing-analysis/monthly`

- 업무 구분: 마케팅
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: sp_metric, sp_metric_value

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | businessId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-030](#p-030) |
| query | month | 필수 | string; pattern="^\\d{4}-(0[1-9]&#124;1[0-2])$" |  / 정확한 정의: [P-031](#p-031) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"businessId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},{"name":"month","required":true,"in":"query","schema":{"type":"string","pattern":"^\\d{4}-(0[1-9]|1[0-2])$"}},{"name":"page","required":false,"in":"query","schema":{"default":1,"type":"integer","minimum":1,"maximum":1000000}},{"name":"pageSize","required":false,"in":"query","schema":{"default":20,"type":"integer","minimum":1,"maximum":100}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"period_id":{"type":"string"},"metric_id":{"type":"string"},"value_scope":{"type":"string"},"metric_date":{"type":["string","null"]},"segment_key":{"type":"string"},"dimension_name":{"type":"string"},"dimension_value":{"type":"string"},"metric_value":{"type":["string","null"]},"ranking":{"type":["number","null"]},"metric_name":{"type":"string"},"metric_code":{"type":"string"},"version":{"type":"string"}},"required":["id","period_id","metric_id","value_scope","metric_date","segment_key","dimension_name","dimension_value","metric_value","ranking","metric_name","metric_code","version"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-035"></a>

## DDK-035 · 정규화된 네이버 통계 저장

`POST /api/v1/dandorak/marketing-analysis/naver/import`

- 업무 구분: 마케팅
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: sp_business, sp_metric, sp_metric_value, sp_period; 등록: sp_api_collection, sp_business, sp_metric, sp_metric_value, sp_period; 수정: sp_business, sp_metric, sp_metric_value, sp_period; 삭제: sp_metric

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"businessId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"periodType":{"type":"string","enum":["daily","weekly","monthly","custom"]},"startDate":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},"endDate":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},"metrics":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"source":{"type":"string","enum":["place","booking","review","report","smartcall"]},"category":{"type":"string","minLength":1,"maxLength":100},"reportKey":{"default":"","type":"string","maxLength":150},"metricCode":{"type":"string","maxLength":150},"metricName":{"type":"string","minLength":1,"maxLength":200},"valueScope":{"type":"string","enum":["daily","period_total","dimension"]},"metricDate":{"anyOf":[{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},{"type":"null"}]},"segmentKey":{"default":"","type":"string","maxLength":200},"dimensionName":{"default":"","type":"string","maxLength":150},"dimensionValue":{"default":"","type":"string","maxLength":500},"value":{"type":"string","pattern":"^-?\\d{1,14}(\\.\\d{1,4})?$"},"ranking":{"anyOf":[{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},{"type":"null"}]},"version":{"type":"string"}},"required":["source","category","metricCode","metricName","valueScope","metricDate","value"],"additionalProperties":false}}},"required":["businessId","periodType","startDate","endDate","metrics"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"periodId":{"type":"string"},"valueIds":{"type":"array","items":{"type":"string"}}},"required":["periodId","valueIds"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-036"></a>

## DDK-036 · 월간현황 미처리 주문 알림 조회

`GET /api/v1/dandorak/monthly-status/notifications`

- 업무 구분: 알림
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-037"></a>

## DDK-037 · 월간현황 주문 알림 완료 처리

`PATCH /api/v1/dandorak/monthly-status/notifications`

- 업무 구분: 알림
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_order_header; 수정: dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orderId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["orderId"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-038"></a>

## DDK-038 · 내부 주문 검수 데이터 조회

`GET /api/v1/dandorak/order-audit`

- 업무 구분: 주문검수
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_order_detail, dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | date | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-005](#p-005) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"itemQuantities":{"type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"quantity":{"type":"string"}},"required":["itemId","quantity"],"additionalProperties":false}},"quoteTotal":{"type":"string"},"categoryQuantities":{"type":"array","items":{"type":"object","properties":{"categoryId":{"type":"string"},"quantity":{"type":"string"}},"required":["categoryId","quantity"],"additionalProperties":false}},"senders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"name":{"type":["string","null"]},"phone":{"type":["string","null"]}},"required":["id","name","phone"],"additionalProperties":false}}},"required":["orders","itemQuantities","quoteTotal","categoryQuantities","senders"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-039"></a>

## DDK-039 · 주문 배송위치·비고·체크리스트 수정

`PUT /api/v1/dandorak/order-audit`

- 업무 구분: 주문검수
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_order_header; 수정: dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"recordId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"deliveryLocation":{"anyOf":[{"type":"string","maxLength":255},{"type":"null"}]},"remarks":{"anyOf":[{"type":"string","maxLength":5000},{"type":"null"}]},"checklistIds":{"maxItems":100,"type":"array","items":{"type":"integer","exclusiveMinimum":0,"maximum":4294967295}}},"required":["recordId"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-040"></a>

## DDK-040 · 주문 상세 및 결제요청 조회

`GET /api/v1/dandorak/order-detail`

- 업무 구분: 주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_checklist, dandorak_item, dandorak_item_client, dandorak_order_detail, dandorak_order_header, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | id | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-025](#p-025) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"id","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"order":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false},"items":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"header_id":{"type":["string","null"]},"item_id":{"type":["number","null"]},"menu_name":{"type":["string","null"]},"quantity":{"type":["number","null"]},"unit_price":{"type":["number","null"]}},"required":["id","header_id","item_id","menu_name","quantity","unit_price"],"additionalProperties":false}},"quotes":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_header_id":{"type":"string"},"title":{"type":["string","null"]},"client_name":{"type":["string","null"]},"phone":{"type":["string","null"]},"address":{"type":["string","null"]},"total_amount":{"type":"number"},"discount_amount":{"type":"number"},"final_amount":{"type":"number"},"status":{"type":"string"},"split_group_no":{"type":["number","null"]},"split_label":{"type":["string","null"]},"memo":{"type":["string","null"]},"is_edited":{"type":"number"},"first_edited_at":{"type":["string","null"]},"last_edited_at":{"type":["string","null"]}},"required":["id","order_header_id","title","client_name","phone","address","total_amount","discount_amount","final_amount","status","split_group_no","split_label","memo","is_edited","first_edited_at","last_edited_at"],"additionalProperties":false}},"paymentRequests":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_id":{"type":"string"},"payment_method":{"type":"string"},"receipt_type":{"type":"string"},"requested_at":{"type":["string","null"]},"completed_yn":{"type":"number"},"tax_completed_yn":{"type":"number"}},"required":["id","order_id","payment_method","receipt_type","requested_at","completed_yn","tax_completed_yn"],"additionalProperties":false}},"version":{"type":"string"}},"required":["order","items","quotes","paymentRequests","version"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-041"></a>

## DDK-041 · 주문 사무실 결제 여부 변경

`PATCH /api/v1/dandorak/order-detail`

- 업무 구분: 주문
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_checklist, dandorak_item, dandorak_item_client, dandorak_order_detail, dandorak_order_header, order_payment_request; 수정: dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"officePaymentYn":{"type":"boolean"}},"required":["id","officePaymentYn"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-042"></a>

## DDK-042 · 비교견적서 초안 또는 HTML 생성 · 편집 견적 기반 비교견적 수동초안 조회

`GET /api/v1/dandorak/order-lookup/{id}/comparative-quote/draft`

- 업무 구분: 견적·문서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_category, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orderId":{"type":"string"},"quoteId":{"type":"string"},"title":{"type":["string","null"]},"clientName":{"type":["string","null"]},"phone":{"type":["string","null"]},"address":{"type":["string","null"]},"lines":{"type":"array","items":{"type":"object","properties":{"menuName":{"type":"string","minLength":1,"maxLength":100},"quantity":{"type":"integer","minimum":1,"maximum":32767},"unitPrice":{"anyOf":[{"type":"string","pattern":"^(0|[1-9]\\d*)$"},{}]}},"required":["menuName","quantity","unitPrice"],"additionalProperties":false}},"total":{"type":"string"},"discount":{"type":"string"},"final":{"type":"string"}},"required":["orderId","quoteId","title","clientName","phone","address","lines","total","discount","final"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-043"></a>

## DDK-043 · 비교견적서 초안 또는 HTML 생성 · 주문 기반 비교견적 HTML 생성

`GET /api/v1/dandorak/order-lookup/{id}/comparative-quote/html`

- 업무 구분: 견적·문서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_category, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"string","format":"binary"}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-044"></a>

## DDK-044 · 편집 초안 기반 비교견적서 HTML 생성

`POST /api/v1/dandorak/order-lookup/{id}/comparative-quote`

- 업무 구분: 견적·문서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_category, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"lines":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"menuName":{"type":"string","minLength":1,"maxLength":100},"quantity":{"type":"integer","minimum":1,"maximum":32767},"unitPrice":{"anyOf":[{"type":"string","pattern":"^(0|[1-9]\\d*)$"},{"type":"integer","minimum":0,"maximum":9007199254740991}]}},"required":["menuName","quantity","unitPrice"],"additionalProperties":false}}},"required":["lines"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"string","format":"binary"}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-045"></a>

## DDK-045 · 주문 인쇄 완료 표시

`PATCH /api/v1/dandorak/order-lookup/{id}/printed`

- 업무 구분: 주문
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 수정: dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-046"></a>

## DDK-046 · 주문조회 상세·분할견적 조회

`GET /api/v1/dandorak/order-lookup/{id}`

- 업무 구분: 주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"order":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false},"items":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"header_id":{"type":["string","null"]},"item_id":{"type":["number","null"]},"menu_name":{"type":["string","null"]},"quantity":{"type":["number","null"]},"unit_price":{"type":["number","null"]}},"required":["id","header_id","item_id","menu_name","quantity","unit_price"],"additionalProperties":false}},"quotes":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_header_id":{"type":"string"},"title":{"type":["string","null"]},"client_name":{"type":["string","null"]},"phone":{"type":["string","null"]},"address":{"type":["string","null"]},"total_amount":{"type":"number"},"discount_amount":{"type":"number"},"final_amount":{"type":"number"},"status":{"type":"string"},"split_group_no":{"type":["number","null"]},"split_label":{"type":["string","null"]},"memo":{"type":["string","null"]},"is_edited":{"type":"number"},"first_edited_at":{"type":["string","null"]},"last_edited_at":{"type":["string","null"]}},"required":["id","order_header_id","title","client_name","phone","address","total_amount","discount_amount","final_amount","status","split_group_no","split_label","memo","is_edited","first_edited_at","last_edited_at"],"additionalProperties":false}},"paymentRequests":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_id":{"type":"string"},"payment_method":{"type":"string"},"receipt_type":{"type":"string"},"requested_at":{"type":["string","null"]},"completed_yn":{"type":"number"},"tax_completed_yn":{"type":"number"}},"required":["id","order_id","payment_method","receipt_type","requested_at","completed_yn","tax_completed_yn"],"additionalProperties":false}},"version":{"type":"string"}},"required":["order","items","quotes","paymentRequests","version"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-047"></a>

## DDK-047 · 주문 취소 및 주문가능 상태 갱신

`POST /api/v1/dandorak/orders/{orderId}/cancel`

- 업무 구분: 주문
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header, order_availability, push_rules, push_templates; 등록: order_availability, push_jobs; 수정: dandorak_order_header, order_availability

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"},"totalAmount":{"type":"string"},"notification":{"anyOf":[{"type":"object","properties":{"eventId":{"type":"string"},"type":{"type":"string","enum":["ORDER_ACCEPTED","ORDER_UPDATED","ORDER_CANCELLED","ORDER_RESTORED"]},"orderId":{"type":"string"},"phone":{"type":"string"},"orderDateTime":{"type":"string"}},"required":["eventId","type","orderId","phone","orderDateTime"],"additionalProperties":false},{"type":"null"}]}},"required":["id","version","totalAmount","notification"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-048"></a>

## DDK-048 · 통합견적 대상 주문·기본견적 조회

`GET /api/v1/dandorak/order-lookup/consolidated-quote`

- 업무 구분: 견적·문서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | orderId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-032](#p-032) |
| query | offset | 선택 | integer; minimum=0; maximum=10000; default=0 |  / 정확한 정의: [P-033](#p-033) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"orderId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},{"name":"offset","required":false,"in":"query","schema":{"default":0,"type":"integer","minimum":0,"maximum":10000}},{"name":"page","required":false,"in":"query","schema":{"default":1,"type":"integer","minimum":1,"maximum":1000000}},{"name":"pageSize","required":false,"in":"query","schema":{"default":20,"type":"integer","minimum":1,"maximum":100}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]},"quotes":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_header_id":{"type":"string"},"title":{"type":["string","null"]},"client_name":{"type":["string","null"]},"phone":{"type":["string","null"]},"address":{"type":["string","null"]},"total_amount":{"type":"number"},"discount_amount":{"type":"number"},"final_amount":{"type":"number"},"status":{"type":"string"},"split_group_no":{"type":["number","null"]},"split_label":{"type":["string","null"]},"memo":{"type":["string","null"]},"is_edited":{"type":"number"},"first_edited_at":{"type":["string","null"]},"last_edited_at":{"type":["string","null"]}},"required":["id","order_header_id","title","client_name","phone","address","total_amount","discount_amount","final_amount","status","split_group_no","split_label","memo","is_edited","first_edited_at","last_edited_at"],"additionalProperties":false}}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type","quotes"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-049"></a>

## DDK-049 · 선택 주문의 통합견적 문서 생성

`POST /api/v1/dandorak/order-lookup/consolidated-quote`

- 업무 구분: 견적·문서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_checklist, dandorak_item, dandorak_item_client, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"quoteIds":{"minItems":1,"maxItems":100,"type":"array","items":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"clientTitle":{"type":"string","maxLength":100},"quoteDate":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},"required":["quoteIds","clientTitle","quoteDate"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"string","format":"binary"}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-050"></a>

## DDK-050 · 기간·전화번호·상호·활동순 주문 검색

`GET /api/v1/dandorak/order-lookup`

- 업무 구분: 주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-013](#p-013) |
| query | endDate | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-014](#p-014) |
| query | date | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-015](#p-015) |
| query | phone | 선택 | string; maxLength=32 |  / 정확한 정의: [P-016](#p-016) |
| query | title | 선택 | string; maxLength=255 |  / 정확한 정의: [P-017](#p-017) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-051"></a>

## DDK-051 · 배송비·수거비 서비스 품목 가격 조회

`GET /api/v1/dandorak/order-service-prices`

- 업무 구분: 주문정책
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_item

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"delivery":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pickup":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["delivery","pickup"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-052"></a>

## DDK-052 · 서비스 가격 기반 배송·수거 요금 계산

`POST /api/v1/dandorak/order-service-prices`

- 업무 구분: 주문정책
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_client, dandorak_item, dandorak_item_position

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"items":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"itemId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"quantity":{"type":"integer","minimum":1,"maximum":32767}},"required":["itemId","quantity"],"additionalProperties":false}},"deliveryFee":{"anyOf":[{"type":"string","pattern":"^(0|[1-9]\\d*)$"},{"type":"integer","minimum":0,"maximum":9007199254740991}]},"pickupRequired":{"type":"boolean"},"pickupFeeWaived":{"default":false,"type":"boolean"},"fulfillmentMethod":{"default":"DELIVERY","type":"string","enum":["DELIVERY","STORE_PICKUP"]}},"required":["items","deliveryFee","pickupRequired"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"lines":{"type":"array","items":{"type":"object","properties":{"itemId":{"type":"string","enum":["91","119"]},"quantity":{"type":"string"},"unitPrice":{"type":"string"},"amount":{"type":"string"}},"required":["itemId","quantity","unitPrice","amount"],"additionalProperties":false}},"totalAmount":{"type":"string"}},"required":["lines","totalAmount"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-053"></a>

## DDK-053 · 확정 주소의 지역 정책·배송비 계산

`POST /api/v1/dandorak/order/address-resolve`

- 업무 구분: 주문 입력 지원
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_item, district_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"province":{"type":"string","minLength":1,"maxLength":50},"district":{"type":"string","minLength":1,"maxLength":50}},"required":["province","district"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"province":{"type":"string"},"district":{"type":"string"},"deliveryFee":{"type":"string"},"minimumOrderAmount":{"type":"string"}},"required":["province","district","deliveryFee","minimumOrderAmount"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-054"></a>

## DDK-054 · 전화번호별 선택 가능한 실시간 메뉴 후보 조회

`GET /api/v1/dandorak/order/menu-candidates`

- 업무 구분: 주문 입력 지원
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_category, dandorak_client, dandorak_item, dandorak_item_client, dandorak_item_position

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | phone | 선택 | string; minLength=1; maxLength=32 |  / 정확한 정의: [P-020](#p-020) |
| query | q | 선택 | string; maxLength=100; default="" |  / 정확한 정의: [P-034](#p-034) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"categoryId":{"type":"number"},"categoryName":{"type":"string"},"name":{"type":"string"},"longName":{"type":"string"},"price":{"type":"number"},"itemType":{"type":"string"},"seq":{"type":["number","null"]},"includedItemSetJson":{"type":["string","null"]}},"required":["itemId","categoryId","categoryName","name","longName","price","itemType","seq","includedItemSetJson"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-055"></a>

## DDK-055 · 요청 품목 ID의 현재 메뉴·배송품목 검증

`POST /api/v1/dandorak/order/verified-items`

- 업무 구분: 주문 입력 지원
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_category, dandorak_client, dandorak_item, dandorak_item_client, dandorak_item_position

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"phone":{"type":"string","minLength":1,"maxLength":32},"ids":{"minItems":1,"maxItems":100,"type":"array","items":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}},"required":["ids"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"number"},"name":{"type":"string"},"long_name":{"type":"string"},"main_dish":{"type":"string"},"price":{"type":"number"},"included_item_set":{"type":["string","null"]},"item_type":{"type":"string"}},"required":["id","name","long_name","main_dish","price","included_item_set","item_type"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-056"></a>

## DDK-056 · 주문 입력 화면용 상세 조회

`GET /api/v1/dandorak/orders/{orderId}`

- 업무 구분: 주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_checklist, dandorak_item, dandorak_item_client, dandorak_order_detail, dandorak_order_header, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"order":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false},"items":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"header_id":{"type":["string","null"]},"item_id":{"type":["number","null"]},"menu_name":{"type":["string","null"]},"quantity":{"type":["number","null"]},"unit_price":{"type":["number","null"]}},"required":["id","header_id","item_id","menu_name","quantity","unit_price"],"additionalProperties":false}},"quotes":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_header_id":{"type":"string"},"title":{"type":["string","null"]},"client_name":{"type":["string","null"]},"phone":{"type":["string","null"]},"address":{"type":["string","null"]},"total_amount":{"type":"number"},"discount_amount":{"type":"number"},"final_amount":{"type":"number"},"status":{"type":"string"},"split_group_no":{"type":["number","null"]},"split_label":{"type":["string","null"]},"memo":{"type":["string","null"]},"is_edited":{"type":"number"},"first_edited_at":{"type":["string","null"]},"last_edited_at":{"type":["string","null"]}},"required":["id","order_header_id","title","client_name","phone","address","total_amount","discount_amount","final_amount","status","split_group_no","split_label","memo","is_edited","first_edited_at","last_edited_at"],"additionalProperties":false}},"paymentRequests":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_id":{"type":"string"},"payment_method":{"type":"string"},"receipt_type":{"type":"string"},"requested_at":{"type":["string","null"]},"completed_yn":{"type":"number"},"tax_completed_yn":{"type":"number"}},"required":["id","order_id","payment_method","receipt_type","requested_at","completed_yn","tax_completed_yn"],"additionalProperties":false}},"version":{"type":"string"}},"required":["order","items","quotes","paymentRequests","version"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-057"></a>

## DDK-057 · 거래처별 접근 가능한 메뉴 카테고리 조회

`GET /api/v1/dandorak/orders/categories`

- 업무 구분: 상품·메뉴
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_category, dandorak_client, dandorak_item, dandorak_item_client, dandorak_item_position

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | phone | 선택 | string; minLength=1; maxLength=32 |  / 정확한 정의: [P-020](#p-020) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"number"},"name":{"type":"string"}},"required":["id","name"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-058"></a>

## DDK-058 · 주문 체크리스트 조회

`GET /api/v1/dandorak/orders/checklist`

- 업무 구분: 상품·메뉴
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_checklist

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"number"},"name":{"type":"string"}},"required":["id","name"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-059"></a>

## DDK-059 · 카테고리별 키맵 메뉴 및 수거 품목 조회

`GET /api/v1/dandorak/orders/keymap`

- 업무 구분: 상품·메뉴
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_category, dandorak_client, dandorak_item, dandorak_item_client, dandorak_item_position

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | phone | 선택 | string; minLength=1; maxLength=32 |  / 정확한 정의: [P-020](#p-020) |
| query | categoryId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-035](#p-035) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"phone","required":false,"in":"query","schema":{"type":"string","minLength":1,"maxLength":32}},{"name":"categoryId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"categoryId":{"type":"number"},"categoryName":{"type":"string"},"name":{"type":"string"},"longName":{"type":"string"},"price":{"type":"number"},"itemType":{"type":"string"},"seq":{"type":["number","null"]},"includedItemSetJson":{"type":["string","null"]}},"required":["itemId","categoryId","categoryName","name","longName","price","itemType","seq","includedItemSetJson"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-060"></a>

## DDK-060 · 주문 조회 · 최근 결제요청·채널닉네임 조회

`GET /api/v1/dandorak/orders/payment-profile`

- 업무 구분: 주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_order_header, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | phone | 필수 | string; minLength=1; maxLength=32 |  / 정확한 정의: [P-008](#p-008) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orderId":{"type":["string","null"]},"channelNickname":{"type":["string","null"]},"requests":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_id":{"type":"string"},"payment_method":{"type":"string"},"receipt_type":{"type":"string"},"requested_at":{"type":["string","null"]},"completed_yn":{"type":"number"},"tax_completed_yn":{"type":"number"}},"required":["id","order_id","payment_method","receipt_type","requested_at","completed_yn","tax_completed_yn"],"additionalProperties":false}}},"required":["orderId","channelNickname","requests"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-061"></a>

## DDK-061 · 주문 조회 · 고객 주문이력 검색

`GET /api/v1/dandorak/orders/history`

- 업무 구분: 주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-013](#p-013) |
| query | endDate | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-014](#p-014) |
| query | date | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-015](#p-015) |
| query | phone | 선택 | string; maxLength=32 |  / 정확한 정의: [P-016](#p-016) |
| query | title | 선택 | string; maxLength=255 |  / 정확한 정의: [P-017](#p-017) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-062"></a>

## DDK-062 · 주문 조회 · 최근 주문 페이징 조회

`GET /api/v1/dandorak/orders/recent`

- 업무 구분: 주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-013](#p-013) |
| query | endDate | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-014](#p-014) |
| query | date | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-015](#p-015) |
| query | phone | 선택 | string; maxLength=32 |  / 정확한 정의: [P-016](#p-016) |
| query | title | 선택 | string; maxLength=255 |  / 정확한 정의: [P-017](#p-017) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-063"></a>

## DDK-063 · 주문 조회 · 일자별 주문 조회

`GET /api/v1/dandorak/orders/by-date`

- 업무 구분: 주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header, dandorak_sender, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | date | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-005](#p-005) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-064"></a>

## DDK-064 · 관리자·거래처 주문 생성 및 견적·결제요청 저장

`POST /api/v1/dandorak/orders`

- 업무 구분: 주문
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_checklist, dandorak_client, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header, district_master, order_availability, order_payment_request, push_rules, push_templates; 등록: dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header, order_availability, order_payment_request, push_jobs; 수정: order_availability

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orderDateTime":{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},"phone":{"type":"string","minLength":1,"maxLength":32},"title":{"anyOf":[{"type":"string","maxLength":100},{"type":"null"}]},"address":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"roadAddress":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"detailedAddress":{"anyOf":[{"type":"string","maxLength":255},{"type":"null"}]},"province":{"anyOf":[{"type":"string","maxLength":50},{"type":"null"}]},"district":{"anyOf":[{"type":"string","maxLength":50},{"type":"null"}]},"receiverPhone":{"anyOf":[{"type":"string","maxLength":30},{"type":"null"}]},"latitude":{"anyOf":[{"type":"number","minimum":-90,"maximum":90},{"type":"null"}]},"longitude":{"anyOf":[{"type":"number","minimum":-180,"maximum":180},{"type":"null"}]},"remarks":{"anyOf":[{"type":"string","maxLength":5000},{"type":"null"}]},"checklistIds":{"maxItems":100,"type":"array","items":{"type":"integer","minimum":1,"maximum":4294967295}},"fulfillmentMethod":{"type":"string","enum":["DELIVERY","STORE_PICKUP"]},"pickupRequired":{"type":"boolean"},"pickupFeeWaived":{"type":"boolean"},"serviceChargeMode":{"type":"string","enum":["AUTO","MANUAL","PRESERVE"]},"channelNickname":{"anyOf":[{"type":"string","maxLength":20},{"type":"null"}]},"pickupReadyAt":{"anyOf":[{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},{"type":"null"}]},"pickupScheduleType":{"anyOf":[{"type":"string","enum":["timed","next_morning"]},{"type":"null"}]},"paymentRequest":{"anyOf":[{"type":"object","properties":{"paymentMethod":{"type":"string","enum":["CARD_ONLINE","CARD_ONSITE","CASH","BANK_TRANSFER","MIXED","OTHER"]},"receiptType":{"default":"NONE","type":"string","enum":["NONE","CASH_RECEIPT","TAX_INVOICE"]},"requestedAt":{"anyOf":[{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},{"type":"null"}]},"cardNumber":{"type":"string","pattern":"^\\d{12,19}$"},"cardExpiryMonth":{"type":"integer","minimum":1,"maximum":12},"cardExpiryYear":{"type":"integer","minimum":2000,"maximum":9999},"cashReceiptPurpose":{"type":"string","enum":["INCOME_DEDUCTION","EXPENSE_PROOF"]},"receiptIdentifierType":{"type":"string","enum":["PHONE","RESIDENT_NO","BUSINESS_NO","OTHER"]},"receiptIdentifier":{"type":"string","maxLength":100},"taxInvoiceBusinessNumber":{"type":"string","maxLength":50},"taxInvoiceCompanyName":{"type":"string","maxLength":255},"taxInvoiceCeoName":{"type":"string","maxLength":100},"taxInvoiceAddress":{"type":"string","maxLength":500},"taxInvoiceBusinessType":{"type":"string","maxLength":100},"taxInvoiceBusinessItem":{"type":"string","maxLength":100},"taxInvoiceEmail":{"type":"string","maxLength":255,"format":"email","pattern":"^(?:[A-Za-z0-9_'+\\-]+\\.)*[A-Za-z0-9_'+\\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$"},"paymentMemo":{"type":"string","maxLength":16000}},"required":["paymentMethod"],"additionalProperties":false},{"type":"null"}]},"marketingResults":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"qId":{"type":"string","minLength":1,"maxLength":50},"aId":{"type":"string","minLength":1,"maxLength":50},"comment":{"anyOf":[{"type":"string","maxLength":4000},{"type":"null"}]}},"required":["qId","aId"],"additionalProperties":false}},"items":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"itemId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"menuName":{"type":"string","maxLength":48},"quantity":{"type":"integer","minimum":1,"maximum":32767}},"required":["itemId","quantity"],"additionalProperties":false}}},"required":["orderDateTime","phone","items"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"},"totalAmount":{"type":"string"},"notification":{"anyOf":[{"type":"object","properties":{"eventId":{"type":"string"},"type":{"type":"string","enum":["ORDER_ACCEPTED","ORDER_UPDATED","ORDER_CANCELLED","ORDER_RESTORED"]},"orderId":{"type":"string"},"phone":{"type":"string"},"orderDateTime":{"type":"string"}},"required":["eventId","type","orderId","phone","orderDateTime"],"additionalProperties":false},{"type":"null"}]}},"required":["id","version","totalAmount","notification"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-065"></a>

## DDK-065 · 관리자·거래처 주문 수정 및 견적·결제요청 동기화

`PATCH /api/v1/dandorak/orders/{orderId}`

- 업무 구분: 주문
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_checklist, dandorak_client, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header, dandorak_quote_header, district_master, order_availability, order_payment_request, push_rules, push_templates; 등록: dandorak_order_detail, dandorak_quote_detail, order_availability, order_payment_request, push_jobs; 수정: dandorak_order_detail, dandorak_order_header, dandorak_quote_header, order_availability, order_payment_request; 삭제: dandorak_order_detail, dandorak_quote_detail

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orderDateTime":{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},"phone":{"type":"string","minLength":1,"maxLength":32},"title":{"anyOf":[{"type":"string","maxLength":100},{"type":"null"}]},"address":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"roadAddress":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"detailedAddress":{"anyOf":[{"type":"string","maxLength":255},{"type":"null"}]},"province":{"anyOf":[{"type":"string","maxLength":50},{"type":"null"}]},"district":{"anyOf":[{"type":"string","maxLength":50},{"type":"null"}]},"receiverPhone":{"anyOf":[{"type":"string","maxLength":30},{"type":"null"}]},"latitude":{"anyOf":[{"type":"number","minimum":-90,"maximum":90},{"type":"null"}]},"longitude":{"anyOf":[{"type":"number","minimum":-180,"maximum":180},{"type":"null"}]},"remarks":{"anyOf":[{"type":"string","maxLength":5000},{"type":"null"}]},"checklistIds":{"maxItems":100,"type":"array","items":{"type":"integer","minimum":1,"maximum":4294967295}},"fulfillmentMethod":{"type":"string","enum":["DELIVERY","STORE_PICKUP"]},"pickupRequired":{"type":"boolean"},"pickupFeeWaived":{"type":"boolean"},"serviceChargeMode":{"type":"string","enum":["AUTO","MANUAL","PRESERVE"]},"channelNickname":{"anyOf":[{"type":"string","maxLength":20},{"type":"null"}]},"pickupReadyAt":{"anyOf":[{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},{"type":"null"}]},"pickupScheduleType":{"anyOf":[{"type":"string","enum":["timed","next_morning"]},{"type":"null"}]},"paymentRequest":{"anyOf":[{"type":"object","properties":{"paymentMethod":{"type":"string","enum":["CARD_ONLINE","CARD_ONSITE","CASH","BANK_TRANSFER","MIXED","OTHER"]},"receiptType":{"default":"NONE","type":"string","enum":["NONE","CASH_RECEIPT","TAX_INVOICE"]},"requestedAt":{"anyOf":[{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},{"type":"null"}]},"cardNumber":{"type":"string","pattern":"^\\d{12,19}$"},"cardExpiryMonth":{"type":"integer","minimum":1,"maximum":12},"cardExpiryYear":{"type":"integer","minimum":2000,"maximum":9999},"cashReceiptPurpose":{"type":"string","enum":["INCOME_DEDUCTION","EXPENSE_PROOF"]},"receiptIdentifierType":{"type":"string","enum":["PHONE","RESIDENT_NO","BUSINESS_NO","OTHER"]},"receiptIdentifier":{"type":"string","maxLength":100},"taxInvoiceBusinessNumber":{"type":"string","maxLength":50},"taxInvoiceCompanyName":{"type":"string","maxLength":255},"taxInvoiceCeoName":{"type":"string","maxLength":100},"taxInvoiceAddress":{"type":"string","maxLength":500},"taxInvoiceBusinessType":{"type":"string","maxLength":100},"taxInvoiceBusinessItem":{"type":"string","maxLength":100},"taxInvoiceEmail":{"type":"string","maxLength":255,"format":"email","pattern":"^(?:[A-Za-z0-9_'+\\-]+\\.)*[A-Za-z0-9_'+\\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$"},"paymentMemo":{"type":"string","maxLength":16000}},"required":["paymentMethod"],"additionalProperties":false},{"type":"null"}]},"marketingResults":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"qId":{"type":"string","minLength":1,"maxLength":50},"aId":{"type":"string","minLength":1,"maxLength":50},"comment":{"anyOf":[{"type":"string","maxLength":4000},{"type":"null"}]}},"required":["qId","aId"],"additionalProperties":false}},"items":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"itemId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"menuName":{"type":"string","maxLength":48},"quantity":{"type":"integer","minimum":1,"maximum":32767}},"required":["itemId","quantity"],"additionalProperties":false}}},"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"},"totalAmount":{"type":"string"},"notification":{"anyOf":[{"type":"object","properties":{"eventId":{"type":"string"},"type":{"type":"string","enum":["ORDER_ACCEPTED","ORDER_UPDATED","ORDER_CANCELLED","ORDER_RESTORED"]},"orderId":{"type":"string"},"phone":{"type":"string"},"orderDateTime":{"type":"string"}},"required":["eventId","type","orderId","phone","orderDateTime"],"additionalProperties":false},{"type":"null"}]}},"required":["id","version","totalAmount","notification"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-066"></a>

## DDK-066 · 자동매핑 승인 적용 · 자동매핑 1단계 apply

`POST /api/v1/dandorak/payment-management/auto-mapping/apply/step1`

- 업무 구분: 결제매핑
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales; 등록: dandorak_payment_order_map; 수정: card_approval_details, dandorak_quote_header, settle_remained, tax_invoice_sales; 삭제: dandorak_payment_order_map

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"from":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},"to":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},"stage":{"default":"card","type":"string","enum":["card","tax"]},"candidateIds":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"string","minLength":64,"maxLength":64}},"previewKeys":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"string","minLength":64,"maxLength":64}}},"required":["from","to","candidateIds","previewKeys"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"groupIds":{"type":"array","items":{"type":"string"}}},"required":["groupIds"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-067"></a>

## DDK-067 · 자동매핑 승인 적용 · 자동매핑 2단계 apply

`POST /api/v1/dandorak/payment-management/auto-mapping/apply/step2`

- 업무 구분: 결제매핑
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales; 등록: dandorak_payment_order_map; 수정: card_approval_details, dandorak_quote_header, settle_remained, tax_invoice_sales; 삭제: dandorak_payment_order_map

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"selectedQuotes":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"selectedPayments":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"previewKey":{"type":"string","minLength":64,"maxLength":64}},"required":["selectedQuotes","selectedPayments","previewKey"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"groupId":{"type":"string"},"mapCount":{"type":"number"},"remainId":{"type":["string","null"]}},"required":["groupId","mapCount","remainId"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-068"></a>

## DDK-068 · 자동매핑 후보 추천 · 자동매핑 1단계 preview

`POST /api/v1/dandorak/payment-management/auto-mapping/preview/step1`

- 업무 구분: 결제매핑
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"from":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},"to":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},"stage":{"default":"card","type":"string","enum":["card","tax"]}},"required":["from","to"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"candidates":{"type":"array","items":{"type":"object","properties":{"candidateId":{"type":"string"},"previewKey":{"type":"string"},"left":{"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{}]}},"required":["type","id"],"additionalProperties":false}},"right":{"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{}]}},"required":["type","id"],"additionalProperties":false}},"amount":{"type":"string"}},"required":["candidateId","previewKey","left","right","amount"],"additionalProperties":false}}},"required":["candidates"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-069"></a>

## DDK-069 · 자동매핑 후보 추천 · 자동매핑 2단계 preview

`POST /api/v1/dandorak/payment-management/auto-mapping/preview/step2`

- 업무 구분: 결제매핑
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"selectedQuotes":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"selectedPayments":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}}},"required":["selectedQuotes","selectedPayments"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"groupId":{"type":["string","null"]},"sources":{"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"type":"string"},"side":{"type":"string","enum":["LEFT","RIGHT"]},"amount":{"type":"string"},"date":{"type":["string","null"]},"status":{"type":"string"},"groupId":{"type":["string","null"]},"version":{"type":"string"}},"required":["type","id","side","amount","date","status","groupId","version"],"additionalProperties":false}},"leftTotal":{"type":"string"},"rightTotal":{"type":"string"},"difference":{"type":"string"},"previewKey":{"type":"string"},"canComplete":{"type":"boolean"}},"required":["groupId","sources","leftTotal","rightTotal","difference","previewKey","canComplete"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-070"></a>

## DDK-070 · 수동매핑 임시 저장

`POST /api/v1/dandorak/payment-management/manual-mapping/apply-temporary`

- 업무 구분: 결제매핑
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales; 등록: dandorak_payment_order_map; 수정: card_approval_details, dandorak_payment_order_map, dandorak_quote_header, settle_remained, tax_invoice_sales; 삭제: dandorak_payment_order_map

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"groupId":{"anyOf":[{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},{"type":"null"}]},"left":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"right":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"previewKey":{"type":"string","minLength":64,"maxLength":64},"memo":{"type":"string","maxLength":255}},"required":["left","right","previewKey"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"groupId":{"type":"string"},"mapCount":{"type":"number"},"remainId":{"type":["string","null"]}},"required":["groupId","mapCount","remainId"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-071"></a>

## DDK-071 · 수동매핑 적용

`POST /api/v1/dandorak/payment-management/manual-mapping/apply`

- 업무 구분: 결제매핑
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales; 등록: dandorak_payment_order_map; 수정: card_approval_details, dandorak_quote_header, settle_remained, tax_invoice_sales; 삭제: dandorak_payment_order_map

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"groupId":{"anyOf":[{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},{"type":"null"}]},"left":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"right":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"previewKey":{"type":"string","minLength":64,"maxLength":64},"memo":{"type":"string","maxLength":255}},"required":["left","right","previewKey"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"groupId":{"type":"string"},"mapCount":{"type":"number"},"remainId":{"type":["string","null"]}},"required":["groupId","mapCount","remainId"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-072"></a>

## DDK-072 · 수동매핑 완료 및 잔액 생성

`POST /api/v1/dandorak/payment-management/manual-mapping/complete`

- 업무 구분: 결제매핑
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales; 등록: dandorak_payment_order_map, settle_remained; 수정: card_approval_details, dandorak_payment_order_map, dandorak_quote_header, settle_remained, tax_invoice_sales; 삭제: dandorak_payment_order_map

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"groupId":{"anyOf":[{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},{"type":"null"}]},"left":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"right":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"previewKey":{"type":"string","minLength":64,"maxLength":64},"memo":{"type":"string","maxLength":255}},"required":["left","right","previewKey"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"groupId":{"type":"string"},"mapCount":{"type":"number"},"remainId":{"type":["string","null"]}},"required":["groupId","mapCount","remainId"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-073"></a>

## DDK-073 · 수동매핑 저장된 그룹 원천자료 불러오기

`POST /api/v1/dandorak/payment-management/manual-mapping/group-load`

- 업무 구분: 결제매핑
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"groupId":{"type":["string","null"]},"sources":{"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"type":"string"},"side":{"type":"string","enum":["LEFT","RIGHT"]},"amount":{"type":"string"},"date":{"type":["string","null"]},"status":{"type":"string"},"groupId":{"type":["string","null"]},"version":{"type":"string"}},"required":["type","id","side","amount","date","status","groupId","version"],"additionalProperties":false}}},"required":["groupId","sources"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-074"></a>

## DDK-074 · 수동매핑 원천자료 검색

`GET /api/v1/dandorak/payment-management/manual-mapping/sources`

- 업무 구분: 결제매핑
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, settle_remained, tax_invoice_sales

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | from | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-036](#p-036) |
| query | to | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-037](#p-037) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"type":"string"},"side":{"type":"string","enum":["LEFT","RIGHT"]},"amount":{"type":"string"},"date":{"type":["string","null"]},"status":{"type":"string"},"groupId":{"type":["string","null"]},"version":{"type":"string"}},"required":["type","id","side","amount","date","status","groupId","version"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-075"></a>

## DDK-075 · 잔액매핑 임시 저장 또는 완료 적용 · 잔액 매핑 임시 저장

`POST /api/v1/dandorak/payment-management/remain-mapping/apply/temporary`

- 업무 구분: 결제매핑
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales; 등록: dandorak_payment_order_map, settle_remained; 수정: card_approval_details, dandorak_quote_header, settle_remained, tax_invoice_sales; 삭제: dandorak_payment_order_map

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"groupId":{"anyOf":[{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},{"type":"null"}]},"left":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"right":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"previewKey":{"type":"string","minLength":64,"maxLength":64},"memo":{"type":"string","maxLength":255}},"required":["left","right","previewKey"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"groupId":{"type":"string"},"mapCount":{"type":"number"},"remainId":{"type":["string","null"]}},"required":["groupId","mapCount","remainId"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-076"></a>

## DDK-076 · 잔액매핑 임시 저장 또는 완료 적용 · 잔액 매핑 완료 및 소진 처리

`POST /api/v1/dandorak/payment-management/remain-mapping/apply/complete`

- 업무 구분: 결제매핑
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales; 등록: dandorak_payment_order_map, settle_remained; 수정: card_approval_details, dandorak_quote_header, settle_remained, tax_invoice_sales; 삭제: dandorak_payment_order_map

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"groupId":{"anyOf":[{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},{"type":"null"}]},"left":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"right":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"previewKey":{"type":"string","minLength":64,"maxLength":64},"memo":{"type":"string","maxLength":255}},"required":["left","right","previewKey"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"groupId":{"type":"string"},"mapCount":{"type":"number"},"remainId":{"type":["string","null"]}},"required":["groupId","mapCount","remainId"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-077"></a>

## DDK-077 · 잔액 강제 소진 완료 및 메모 저장

`POST /api/v1/dandorak/payment-management/remain-mapping/force-complete`

- 업무 구분: 결제매핑
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: settle_remained; 수정: settle_remained

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"remainId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"memo":{"type":"string","minLength":1,"maxLength":255},"version":{"type":"string"}},"required":["remainId","memo","version"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"}},"required":["id"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-078"></a>

## DDK-078 · 잔액매핑 금액·소진 결과 미리보기

`POST /api/v1/dandorak/payment-management/remain-mapping/preview`

- 업무 구분: 결제매핑
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"groupId":{"anyOf":[{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},{"type":"null"}]},"left":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}},"right":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["type","id"],"additionalProperties":false}}},"required":["left","right"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"groupId":{"type":["string","null"]},"sources":{"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"type":"string"},"side":{"type":"string","enum":["LEFT","RIGHT"]},"amount":{"type":"string"},"date":{"type":["string","null"]},"status":{"type":"string"},"groupId":{"type":["string","null"]},"version":{"type":"string"}},"required":["type","id","side","amount","date","status","groupId","version"],"additionalProperties":false}},"leftTotal":{"type":"string"},"rightTotal":{"type":"string"},"difference":{"type":"string"},"previewKey":{"type":"string"},"canComplete":{"type":"boolean"}},"required":["groupId","sources","leftTotal","rightTotal","difference","previewKey","canComplete"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-079"></a>

## DDK-079 · 미소진 잔액 및 매핑 후보 원천 검색

`GET /api/v1/dandorak/payment-management/remain-mapping/sources`

- 업무 구분: 결제매핑
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, settle_remained, tax_invoice_sales

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | from | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-036](#p-036) |
| query | to | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-037](#p-037) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"type":"string"},"side":{"type":"string","enum":["LEFT","RIGHT"]},"amount":{"type":"string"},"date":{"type":["string","null"]},"status":{"type":"string"},"groupId":{"type":["string","null"]},"version":{"type":"string"}},"required":["type","id","side","amount","date","status","groupId","version"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-080"></a>

## DDK-080 · 결제 매핑 그룹·원천자료·상태 조회

`GET /api/v1/dandorak/payment-management`

- 업무 구분: 결제매핑
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_order_detail, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_header, information_schema.columns, settle_remained, tax_invoice_sales

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | from | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-036](#p-036) |
| query | to | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-037](#p-037) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"type":{"type":"string","enum":["quote","card","tax","remain"]},"id":{"type":"string"},"side":{"type":"string","enum":["LEFT","RIGHT"]},"amount":{"type":"string"},"date":{"type":["string","null"]},"status":{"type":"string"},"groupId":{"type":"string"},"version":{"type":"string"}},"required":["type","id","side","amount","date","status","groupId","version"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-081"></a>

## DDK-081 · 승인·세금계산서·현금영수증 엑셀 선택행 저장

`POST /api/v1/dandorak/payment-management/upload/apply`

- 업무 구분: 결제매핑
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, dandorak_payment_order_map, tax_invoice_sales; 등록: card_approval_details, tax_invoice_sales

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"oneOf":[{"type":"object","required":["file","selectedExternalIds","previewKey"],"additionalProperties":false,"properties":{"file":{"type":"string","format":"binary"},"selectedExternalIds":{"type":"string","description":"JSON array of external IDs"},"previewKey":{"type":"string"}}},{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"fileBase64":{"type":"string","minLength":1,"maxLength":2796204,"pattern":"^[A-Za-z0-9+/]*={0,2}$"},"selectedExternalIds":{"minItems":1,"maxItems":500,"type":"array","items":{"type":"string","maxLength":100}},"previewKey":{"type":"string","minLength":64,"maxLength":64}},"required":["fileBase64","selectedExternalIds","previewKey"],"additionalProperties":false}]}
```

Content-Type: `multipart/form-data`

```json
{"oneOf":[{"type":"object","required":["file","selectedExternalIds","previewKey"],"additionalProperties":false,"properties":{"file":{"type":"string","format":"binary"},"selectedExternalIds":{"type":"string","description":"JSON array of external IDs"},"previewKey":{"type":"string"}}},{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"fileBase64":{"type":"string","minLength":1,"maxLength":2796204,"pattern":"^[A-Za-z0-9+/]*={0,2}$"},"selectedExternalIds":{"minItems":1,"maxItems":500,"type":"array","items":{"type":"string","maxLength":100}},"previewKey":{"type":"string","minLength":64,"maxLength":64}},"required":["fileBase64","selectedExternalIds","previewKey"],"additionalProperties":false}]}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"insertedIds":{"type":"array","items":{"type":"string"}}},"required":["insertedIds"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-082"></a>

## DDK-082 · 엑셀 업로드 원천 분류·검증·DB 중복 확인

`POST /api/v1/dandorak/payment-management/upload`

- 업무 구분: 결제매핑
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: card_approval_details, tax_invoice_sales

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"oneOf":[{"type":"object","required":["file"],"additionalProperties":false,"properties":{"file":{"type":"string","format":"binary"}}},{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"fileBase64":{"type":"string","minLength":1,"maxLength":2796204,"pattern":"^[A-Za-z0-9+/]*={0,2}$"}},"required":["fileBase64"],"additionalProperties":false}]}
```

Content-Type: `multipart/form-data`

```json
{"oneOf":[{"type":"object","required":["file"],"additionalProperties":false,"properties":{"file":{"type":"string","format":"binary"}}},{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"fileBase64":{"type":"string","minLength":1,"maxLength":2796204,"pattern":"^[A-Za-z0-9+/]*={0,2}$"}},"required":["fileBase64"],"additionalProperties":false}]}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"kind":{"type":"string","enum":["card","tax","cash_receipt"]},"sheetName":{"type":"string"},"headerRowNumber":{"type":"number"},"rows":{"type":"array","items":{"type":"object","properties":{"externalId":{"type":"string"},"rowNumber":{"type":"number"},"kind":{"type":"string","enum":["card","tax","cash_receipt"]},"duplicate":{"type":"boolean"},"cancelled":{"type":"boolean"},"insertable":{"type":"boolean"},"errors":{"type":"array","items":{"type":"string"}},"data":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":["string","number","null"]}}},"required":["externalId","rowNumber","kind","duplicate","cancelled","insertable","errors","data"],"additionalProperties":false}},"previewKey":{"type":"string"}},"required":["kind","sheetName","headerRowNumber","rows","previewKey"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-083"></a>

## DDK-083 · 결제요청 조회 · 월 정산 결제요청 조회

`GET /api/v1/dandorak/payment-requests/monthly`

- 업무 구분: 결제요청
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | orderId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-032](#p-032) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"orderId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_id":{"type":"string"},"payment_method":{"type":"string"},"receipt_type":{"type":"string"},"requested_at":{"type":["string","null"]},"completed_yn":{"type":"number"},"tax_completed_yn":{"type":"number"},"card_expiry_month":{"type":["number","null"]},"card_expiry_year":{"type":["number","null"]},"cash_receipt_purpose":{"type":["string","null"]},"receipt_identifier_type":{"type":["string","null"]},"tax_invoice_business_number":{"type":["string","null"]},"tax_invoice_company_name":{"type":["string","null"]},"tax_invoice_ceo_name":{"type":["string","null"]},"tax_invoice_address":{"type":["string","null"]},"tax_invoice_business_type":{"type":["string","null"]},"tax_invoice_business_item":{"type":["string","null"]},"tax_invoice_email":{"type":["string","null"]},"payment_memo":{"type":["string","null"]},"receiptIdentifierMasked":{"type":["string","null"]},"hasStoredCard":{"type":"boolean"},"version":{"type":"string"},"orderDate":{"type":"string"},"orderTotalAmount":{"type":"string"}},"required":["id","order_id","payment_method","receipt_type","requested_at","completed_yn","tax_completed_yn","card_expiry_month","card_expiry_year","cash_receipt_purpose","receipt_identifier_type","tax_invoice_business_number","tax_invoice_company_name","tax_invoice_ceo_name","tax_invoice_address","tax_invoice_business_type","tax_invoice_business_item","tax_invoice_email","payment_memo","receiptIdentifierMasked","hasStoredCard","version","orderDate","orderTotalAmount"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-084"></a>

## DDK-084 · 결제요청 조회 · 주문별 결제요청 조회

`GET /api/v1/dandorak/payment-requests/by-order`

- 업무 구분: 결제요청
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | orderId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-032](#p-032) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"orderId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_id":{"type":"string"},"payment_method":{"type":"string"},"receipt_type":{"type":"string"},"requested_at":{"type":["string","null"]},"completed_yn":{"type":"number"},"tax_completed_yn":{"type":"number"},"card_expiry_month":{"type":["number","null"]},"card_expiry_year":{"type":["number","null"]},"cash_receipt_purpose":{"type":["string","null"]},"receipt_identifier_type":{"type":["string","null"]},"tax_invoice_business_number":{"type":["string","null"]},"tax_invoice_company_name":{"type":["string","null"]},"tax_invoice_ceo_name":{"type":["string","null"]},"tax_invoice_address":{"type":["string","null"]},"tax_invoice_business_type":{"type":["string","null"]},"tax_invoice_business_item":{"type":["string","null"]},"tax_invoice_email":{"type":["string","null"]},"payment_memo":{"type":["string","null"]},"receiptIdentifierMasked":{"type":["string","null"]},"hasStoredCard":{"type":"boolean"},"version":{"type":"string"}},"required":["id","order_id","payment_method","receipt_type","requested_at","completed_yn","tax_completed_yn","card_expiry_month","card_expiry_year","cash_receipt_purpose","receipt_identifier_type","tax_invoice_business_number","tax_invoice_company_name","tax_invoice_ceo_name","tax_invoice_address","tax_invoice_business_type","tax_invoice_business_item","tax_invoice_email","payment_memo","receiptIdentifierMasked","hasStoredCard","version"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-085"></a>

## DDK-085 · 결제요청 조회 · 결제요청 상세 조회

`GET /api/v1/dandorak/payment-requests/detail`

- 업무 구분: 결제요청
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | detailId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-038](#p-038) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"detailId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"string"},"order_id":{"type":"string"},"payment_method":{"type":"string"},"receipt_type":{"type":"string"},"requested_at":{"type":["string","null"]},"completed_yn":{"type":"number"},"tax_completed_yn":{"type":"number"},"card_expiry_month":{"type":["number","null"]},"card_expiry_year":{"type":["number","null"]},"cash_receipt_purpose":{"type":["string","null"]},"receipt_identifier_type":{"type":["string","null"]},"tax_invoice_business_number":{"type":["string","null"]},"tax_invoice_company_name":{"type":["string","null"]},"tax_invoice_ceo_name":{"type":["string","null"]},"tax_invoice_address":{"type":["string","null"]},"tax_invoice_business_type":{"type":["string","null"]},"tax_invoice_business_item":{"type":["string","null"]},"tax_invoice_email":{"type":["string","null"]},"payment_memo":{"type":["string","null"]},"receiptIdentifierMasked":{"type":["string","null"]},"hasStoredCard":{"type":"boolean"},"version":{"type":"string"}},"required":["id","order_id","payment_method","receipt_type","requested_at","completed_yn","tax_completed_yn","card_expiry_month","card_expiry_year","cash_receipt_purpose","receipt_identifier_type","tax_invoice_business_number","tax_invoice_company_name","tax_invoice_ceo_name","tax_invoice_address","tax_invoice_business_type","tax_invoice_business_item","tax_invoice_email","payment_memo","receiptIdentifierMasked","hasStoredCard","version"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-086"></a>

## DDK-086 · 결제요청 조회 · 결제요청 목록 조회

`GET /api/v1/dandorak/payment-requests/list`

- 업무 구분: 결제요청
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_client, dandorak_item, dandorak_order_detail, dandorak_order_header, dandorak_quote_header, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | orderId | 선택 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-039](#p-039) |
| query | startDate | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-013](#p-013) |
| query | endDate | 선택 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-014](#p-014) |
| query | completed | 선택 | string; enum=["true","false"] |  / 정확한 정의: [P-040](#p-040) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"orderId","required":false,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},{"name":"startDate","required":false,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"endDate","required":false,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"completed","required":false,"in":"query","schema":{"type":"string","enum":["true","false"]}},{"name":"page","required":false,"in":"query","schema":{"default":1,"type":"integer","minimum":1,"maximum":1000000}},{"name":"pageSize","required":false,"in":"query","schema":{"default":20,"type":"integer","minimum":1,"maximum":100}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_id":{"type":"string"},"payment_method":{"type":"string"},"receipt_type":{"type":"string"},"requested_at":{"type":["string","null"]},"completed_yn":{"type":"number"},"tax_completed_yn":{"type":"number"},"card_expiry_month":{"type":["number","null"]},"card_expiry_year":{"type":["number","null"]},"cash_receipt_purpose":{"type":["string","null"]},"receipt_identifier_type":{"type":["string","null"]},"tax_invoice_business_number":{"type":["string","null"]},"tax_invoice_company_name":{"type":["string","null"]},"tax_invoice_ceo_name":{"type":["string","null"]},"tax_invoice_address":{"type":["string","null"]},"tax_invoice_business_type":{"type":["string","null"]},"tax_invoice_business_item":{"type":["string","null"]},"tax_invoice_email":{"type":["string","null"]},"payment_memo":{"type":["string","null"]},"receiptIdentifierMasked":{"type":["string","null"]},"hasStoredCard":{"type":"boolean"},"version":{"type":"string"}},"required":["id","order_id","payment_method","receipt_type","requested_at","completed_yn","tax_completed_yn","card_expiry_month","card_expiry_year","cash_receipt_purpose","receipt_identifier_type","tax_invoice_business_number","tax_invoice_company_name","tax_invoice_ceo_name","tax_invoice_address","tax_invoice_business_type","tax_invoice_business_item","tax_invoice_email","payment_memo","receiptIdentifierMasked","hasStoredCard","version"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-087"></a>

## DDK-087 · 주문 결제요청 추가

`POST /api/v1/dandorak/payment-requests`

- 업무 구분: 결제요청
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_order_header; 등록: order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orderId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"paymentMethod":{"type":"string","enum":["CARD_ONLINE","CARD_ONSITE","CASH","BANK_TRANSFER","MIXED","OTHER"]},"receiptType":{"default":"NONE","type":"string","enum":["NONE","CASH_RECEIPT","TAX_INVOICE"]},"requestedAt":{"anyOf":[{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},{"type":"null"}]},"cardNumber":{"type":"string","pattern":"^\\d{12,19}$"},"cardExpiryMonth":{"type":"integer","minimum":1,"maximum":12},"cardExpiryYear":{"type":"integer","minimum":2000,"maximum":9999},"cashReceiptPurpose":{"type":"string","enum":["INCOME_DEDUCTION","EXPENSE_PROOF"]},"receiptIdentifierType":{"type":"string","enum":["PHONE","RESIDENT_NO","BUSINESS_NO","OTHER"]},"receiptIdentifier":{"type":"string","maxLength":100},"taxInvoiceBusinessNumber":{"type":"string","maxLength":50},"taxInvoiceCompanyName":{"type":"string","maxLength":255},"taxInvoiceCeoName":{"type":"string","maxLength":100},"taxInvoiceAddress":{"type":"string","maxLength":500},"taxInvoiceBusinessType":{"type":"string","maxLength":100},"taxInvoiceBusinessItem":{"type":"string","maxLength":100},"taxInvoiceEmail":{"type":"string","maxLength":255,"format":"email","pattern":"^(?:[A-Za-z0-9_'+\\-]+\\.)*[A-Za-z0-9_'+\\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$"},"paymentMemo":{"type":"string","maxLength":16000}},"required":["orderId","paymentMethod"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"},"deleted":{"type":"boolean"}},"required":["id"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-088"></a>

## DDK-088 · 주문 결제요청 삭제

`DELETE /api/v1/dandorak/payment-requests`

- 업무 구분: 결제요청
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 삭제: order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["id"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"},"deleted":{"type":"boolean"}},"required":["id"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-089"></a>

## DDK-089 · 결제요청 완료 여부 변경 · 세금계산서·현금영수증 발행 완료 변경

`PATCH /api/v1/dandorak/payment-requests/tax-completed`

- 업무 구분: 결제요청
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, order_payment_request, push_rules, push_templates; 등록: push_jobs; 수정: order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"completed":{"type":"boolean"}},"required":["id","completed"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"},"deleted":{"type":"boolean"}},"required":["id"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-090"></a>

## DDK-090 · 결제요청 완료 여부 변경 · 결제업무 완료 변경

`PATCH /api/v1/dandorak/payment-requests/completed`

- 업무 구분: 결제요청
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, order_payment_request, push_rules, push_templates; 등록: push_jobs; 수정: order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"completed":{"type":"boolean"}},"required":["id","completed"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"},"deleted":{"type":"boolean"}},"required":["id"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-091"></a>

## DDK-091 · 주문별 세금계산서 발급자료 검증 및 엑셀 생성 · 세금계산서 발급자료 검증·미리보기

`POST /api/v1/dandorak/payment-requests/tax-invoice-excel/preview`

- 업무 구분: 세금계산서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_client, dandorak_order_header, dandorak_quote_header, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orderIds":{"minItems":1,"maxItems":100,"type":"array","items":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"amounts":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"anyOf":[{"type":"string","pattern":"^(0|[1-9]\\d*)$"},{"type":"integer","minimum":0,"maximum":9007199254740991}]}},"dates":{"default":{},"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},"grouping":{"default":{},"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","enum":["combined","separate"]}},"emails":{"default":{},"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","maxLength":255}}},"required":["orderIds"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"drafts":{"type":"array","items":{"type":"object","properties":{"key":{"type":"string"},"date":{"type":"string"},"combined":{"type":"boolean"},"sources":{"type":"array","items":{"type":"object","properties":{"paymentRequestId":{"type":"string"},"orderId":{"type":"string"},"orderDate":{"type":"string"},"requestedDate":{"type":["string","null"]},"monthly":{"type":"boolean"},"split":{"type":"boolean"},"quoteAmount":{"type":"string"},"businessNumber":{"type":"string"},"companyName":{"type":"string"},"ceoName":{"type":"string"},"address":{"type":"string"},"businessType":{"type":"string"},"businessItem":{"type":"string"},"email":{"type":"string"}},"required":["paymentRequestId","orderId","orderDate","requestedDate","monthly","split","quoteAmount","businessNumber","companyName","ceoName","address","businessType","businessItem","email"],"additionalProperties":false}},"total":{"type":"string"},"supply":{"type":"string"},"tax":{"type":"string"},"item":{"type":"string"},"issues":{"type":"array","items":{"type":"string"}}},"required":["key","date","combined","sources","total","supply","tax","item","issues"],"additionalProperties":false}},"valid":{"type":"boolean"}},"required":["drafts","valid"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-092"></a>

## DDK-092 · 주문별 세금계산서 발급자료 검증 및 엑셀 생성 · 세금계산서 발급 엑셀 다운로드

`POST /api/v1/dandorak/payment-requests/tax-invoice-excel/download`

- 업무 구분: 세금계산서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_client, dandorak_order_header, dandorak_quote_header, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orderIds":{"minItems":1,"maxItems":100,"type":"array","items":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"amounts":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"anyOf":[{"type":"string","pattern":"^(0|[1-9]\\d*)$"},{"type":"integer","minimum":0,"maximum":9007199254740991}]}},"dates":{"default":{},"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},"grouping":{"default":{},"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","enum":["combined","separate"]}},"emails":{"default":{},"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","maxLength":255}}},"required":["orderIds"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"string","format":"binary"}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-093"></a>

## DDK-093 · 디바이스 푸시 구독 상태 조회

`PATCH /api/v1/dandorak/push/subscription`

- 업무 구분: 알림
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: push_subscriptions

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"deviceFingerprint":{"type":"string","minLength":1,"maxLength":255},"fcmToken":{"type":"string","minLength":1,"maxLength":8192}},"required":["deviceFingerprint","fcmToken"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"registered":{"type":"boolean"},"enabled":{"type":"boolean"},"id":{"type":["string","null"]},"version":{"type":["string","null"]}},"required":["registered","enabled","id","version"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-094"></a>

## DDK-094 · 디바이스 푸시 구독 등록·갱신

`POST /api/v1/dandorak/push/subscription`

- 업무 구분: 알림
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: push_subscriptions; 등록: push_subscriptions; 수정: push_subscriptions

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"deviceFingerprint":{"type":"string","minLength":1,"maxLength":255},"fcmToken":{"type":"string","minLength":1,"maxLength":8192},"browser":{"type":"string","maxLength":100},"platform":{"type":"string","maxLength":100},"locale":{"type":"string","maxLength":20}},"required":["deviceFingerprint","fcmToken"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"registered":{"type":"boolean"},"enabled":{"type":"boolean"},"id":{"type":["string","null"]},"version":{"type":["string","null"]}},"required":["registered","enabled","id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-095"></a>

## DDK-095 · 견적서 인쇄용 HTML 생성

`GET /api/v1/dandorak/quote/print`

- 업무 구분: 견적·문서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_checklist, dandorak_item, dandorak_item_client, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | id | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-025](#p-025) |
| query | watermark | 선택 | string; maxLength=100 |  / 정확한 정의: [P-041](#p-041) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"id","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},{"name":"watermark","required":false,"in":"query","schema":{"type":"string","maxLength":100}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"string","format":"binary"}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-096"></a>

## DDK-096 · 견적 조회 · 견적 상세 조회

`GET /api/v1/dandorak/quote/detail`

- 업무 구분: 견적·문서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | id | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-025](#p-025) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"id","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"string"},"order_header_id":{"type":"string"},"title":{"type":["string","null"]},"client_name":{"type":["string","null"]},"phone":{"type":["string","null"]},"address":{"type":["string","null"]},"total_amount":{"type":"number"},"discount_amount":{"type":"number"},"final_amount":{"type":"number"},"status":{"type":"string"},"split_group_no":{"type":["number","null"]},"split_label":{"type":["string","null"]},"memo":{"type":["string","null"]},"is_edited":{"type":"number"},"first_edited_at":{"type":["string","null"]},"last_edited_at":{"type":["string","null"]},"details":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"quote_header_id":{"type":"string"},"sort_order":{"type":["number","null"]},"menu_name":{"type":"string"},"quantity":{"type":"number"},"unit_price":{"type":"number"},"line_amount":{"type":"number"},"memo":{"type":["string","null"]}},"required":["id","quote_header_id","sort_order","menu_name","quantity","unit_price","line_amount","memo"],"additionalProperties":false}},"version":{"type":"string"}},"required":["id","order_header_id","title","client_name","phone","address","total_amount","discount_amount","final_amount","status","split_group_no","split_label","memo","is_edited","first_edited_at","last_edited_at","details","version"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-097"></a>

## DDK-097 · 견적 조회 · 주문 연결 견적 목록 조회

`GET /api/v1/dandorak/quote/by-order`

- 업무 구분: 견적·문서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_quote_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | orderId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-032](#p-032) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"orderId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_header_id":{"type":"string"},"title":{"type":["string","null"]},"client_name":{"type":["string","null"]},"phone":{"type":["string","null"]},"address":{"type":["string","null"]},"total_amount":{"type":"number"},"discount_amount":{"type":"number"},"final_amount":{"type":"number"},"status":{"type":"string"},"split_group_no":{"type":["number","null"]},"split_label":{"type":["string","null"]},"memo":{"type":["string","null"]},"is_edited":{"type":"number"},"first_edited_at":{"type":["string","null"]},"last_edited_at":{"type":["string","null"]},"details":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"quote_header_id":{"type":"string"},"sort_order":{"type":["number","null"]},"menu_name":{"type":"string"},"quantity":{"type":"number"},"unit_price":{"type":"number"},"line_amount":{"type":"number"},"memo":{"type":["string","null"]}},"required":["id","quote_header_id","sort_order","menu_name","quantity","unit_price","line_amount","memo"],"additionalProperties":false}},"version":{"type":"string"}},"required":["id","order_header_id","title","client_name","phone","address","total_amount","discount_amount","final_amount","status","split_group_no","split_label","memo","is_edited","first_edited_at","last_edited_at","details","version"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-098"></a>

## DDK-098 · 주문으로 기본 가견적 생성

`POST /api/v1/dandorak/quote`

- 업무 구분: 견적·문서
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header; 등록: dandorak_quote_detail, dandorak_quote_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"order_header_id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},"required":["order_header_id"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-099"></a>

## DDK-099 · 견적 정보·상세 수정 및 금액 재계산

`PUT /api/v1/dandorak/quote`

- 업무 구분: 견적·문서
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header, push_rules, push_templates; 등록: dandorak_quote_detail, push_jobs; 수정: dandorak_quote_header; 삭제: dandorak_quote_detail

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"quote_id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"discount_amount":{"anyOf":[{"type":"string","pattern":"^(0|[1-9]\\d*)$"},{"type":"integer","minimum":0,"maximum":9007199254740991}]},"title":{"anyOf":[{"type":"string","maxLength":100},{"type":"null"}]},"client_name":{"anyOf":[{"type":"string","maxLength":100},{"type":"null"}]},"phone":{"anyOf":[{"type":"string","maxLength":32},{"type":"null"}]},"address":{"anyOf":[{"type":"string","maxLength":255},{"type":"null"}]},"memo":{"anyOf":[{"type":"string","maxLength":16000},{"type":"null"}]},"details":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"menu_name":{"type":"string","minLength":1,"maxLength":100},"quantity":{"type":"integer","minimum":1,"maximum":2147483647},"unit_price":{"anyOf":[{"type":"string","pattern":"^(0|[1-9]\\d*)$"},{"type":"integer","minimum":0,"maximum":9007199254740991}]},"sort_order":{"default":1,"type":"integer","minimum":0,"maximum":32767},"memo":{"anyOf":[{"type":"string","maxLength":255},{"type":"null"}]}},"required":["menu_name","quantity","unit_price"],"additionalProperties":false}}},"required":["quote_id","details"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-107"></a>

## DDK-107 · 정기주문 거래명세서 일괄 생성

`GET /api/v1/dandorak/regular-orders/invoice-batch`

- 업무 구분: 견적·문서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_checklist, dandorak_item, dandorak_item_client, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | ids | 필수 | string; maxLength=2100 |  / 정확한 정의: [P-042](#p-042) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"string","format":"binary"}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-108"></a>

## DDK-108 · 정기주문 조회 · 정기주문 초기 거래처·메뉴·운송품목 조회

`GET /api/v1/dandorak/regular-orders/bootstrap`

- 업무 구분: 정기주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_category, dandorak_client, dandorak_item, dandorak_item_client, dandorak_item_position, district_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"clients":{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"number"},"phone":{"type":"string"},"title":{"type":["string","null"]},"manager_name":{"type":["string","null"]},"manager_phone":{"type":"string"},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAdress":{"type":["string","null"]},"item_set":{"type":["string","null"]},"category_set":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"delivery_qty":{"type":["number","null"]},"pickup_qty":{"type":["number","null"]},"minimun_order":{"type":["number","null"]},"remarks":{"type":["string","null"]},"type_qty_limit_yn":{"type":["number","null"]},"tax_invoice_settle_type":{"type":"number"},"payment_settle_type":{"type":"number"},"payment_method":{"type":"string"}},"required":["id","phone","title","manager_name","manager_phone","address","roadAddress","detailedAdress","item_set","category_set","latitude","longitude","delivery_qty","pickup_qty","minimun_order","remarks","type_qty_limit_yn","tax_invoice_settle_type","payment_settle_type","payment_method"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"servicePrices":{"type":"object","properties":{"delivery":{"type":"number"},"pickup":{"type":"number"}},"required":["delivery","pickup"],"additionalProperties":false},"menus":{"type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"categoryId":{"type":"number"},"categoryName":{"type":"string"},"name":{"type":"string"},"longName":{"type":"string"},"price":{"type":"number"},"itemType":{"type":"string"},"seq":{"type":"number"},"includedItemSetJson":{"type":["string","null"]}},"required":["itemId","categoryId","categoryName","name","longName","price","itemType","seq","includedItemSetJson"],"additionalProperties":false}}},"required":["clients","servicePrices","menus"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-109"></a>

## DDK-109 · 정기주문 조회 · 거래처 주문이력 조회

`GET /api/v1/dandorak/regular-orders/history`

- 업무 구분: 정기주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_client, dandorak_item, dandorak_item_client, dandorak_order_detail, dandorak_order_header, district_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | clientId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-043](#p-043) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"clientId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},{"name":"page","required":false,"in":"query","schema":{"default":1,"type":"integer","minimum":1,"maximum":1000000}},{"name":"pageSize","required":false,"in":"query","schema":{"default":20,"type":"integer","minimum":1,"maximum":100}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-110"></a>

## DDK-110 · 정기주문 조회 · 최근 결제 프로필 조회

`GET /api/v1/dandorak/regular-orders/payment-profile`

- 업무 구분: 정기주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_client, dandorak_order_header, district_master, order_payment_request, vendor_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | clientId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-043](#p-043) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"clientId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"orderId":{"type":["string","null"]},"channelNickname":{"type":["string","null"]},"requests":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"order_id":{"type":"string"},"payment_method":{"type":"string"},"receipt_type":{"type":"string"},"requested_at":{"type":["string","null"]},"completed_yn":{"type":"number"},"tax_completed_yn":{"type":"number"}},"required":["id","order_id","payment_method","receipt_type","requested_at","completed_yn","tax_completed_yn"],"additionalProperties":false}}},"required":["orderId","channelNickname","requests"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-111"></a>

## DDK-111 · 정기주문 조회 · 거래처 월별 정산 조회

`GET /api/v1/dandorak/regular-orders/settlement`

- 업무 구분: 정기주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_client, dandorak_item, dandorak_order_detail, dandorak_order_header, district_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | clientId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-043](#p-043) |
| query | startMonth | 필수 | string; pattern="^\\d{4}-(0[1-9]&#124;1[0-2])$" |  / 정확한 정의: [P-044](#p-044) |
| query | endMonth | 필수 | string; pattern="^\\d{4}-(0[1-9]&#124;1[0-2])$" |  / 정확한 정의: [P-045](#p-045) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"clientId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},{"name":"startMonth","required":true,"in":"query","schema":{"type":"string","pattern":"^\\d{4}-(0[1-9]|1[0-2])$"}},{"name":"endMonth","required":true,"in":"query","schema":{"type":"string","pattern":"^\\d{4}-(0[1-9]|1[0-2])$"}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"month":{"type":"string"},"amount":{"type":"string"}},"required":["month","amount"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-112"></a>

## DDK-112 · 정기주문 조회 · 명세서 대상 주문 ID 조회

`GET /api/v1/dandorak/regular-orders/invoice-range`

- 업무 구분: 정기주문
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_client, dandorak_order_header, district_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | clientId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-043](#p-043) |
| query | startMonth | 필수 | string; pattern="^\\d{4}-(0[1-9]&#124;1[0-2])$" |  / 정확한 정의: [P-044](#p-044) |
| query | endMonth | 필수 | string; pattern="^\\d{4}-(0[1-9]&#124;1[0-2])$" |  / 정확한 정의: [P-045](#p-045) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"clientId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},{"name":"startMonth","required":true,"in":"query","schema":{"type":"string","pattern":"^\\d{4}-(0[1-9]|1[0-2])$"}},{"name":"endMonth","required":true,"in":"query","schema":{"type":"string","pattern":"^\\d{4}-(0[1-9]|1[0-2])$"}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"string"}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-113"></a>

## DDK-113 · 직원 목록 및 근무 일정 조회

`GET /api/v1/dandorak/schedule`

- 업무 구분: 근무일정
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_employee, dandorak_schedule

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-046](#p-046) |
| query | endDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-047](#p-047) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"employees":{"type":"array","items":{"type":"object","properties":{"id":{"type":"number"},"name":{"type":"string"},"role":{"type":"number"},"break_days":{"type":["string","null"]}},"required":["id","name","role","break_days"],"additionalProperties":false}},"schedules":{"type":"array","items":{"type":"object","properties":{"id":{"type":"number"},"employee_id":{"type":"number"},"date":{"type":"string"},"role":{"type":"number"},"version":{"type":"string"}},"required":["id","employee_id","date","role","version"],"additionalProperties":false}}},"required":["employees","schedules"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-114"></a>

## DDK-114 · 직원 일자별 역할 등록·수정

`PATCH /api/v1/dandorak/schedule`

- 업무 구분: 근무일정
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_schedule; 등록: dandorak_schedule; 수정: dandorak_schedule

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"employee_id":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"date":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},"role":{"type":"integer","minimum":1,"maximum":4}},"required":["employee_id","date","role"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-115"></a>

## DDK-115 · 매출 조회 · 일별 매출

`GET /api/v1/dandorak/settlement/daily`

- 업무 구분: 매출정산
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_category, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-046](#p-046) |
| query | endDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-047](#p-047) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |
| query | itemTypes | 선택 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-048](#p-048) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"startDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"endDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"page","required":false,"in":"query","schema":{"default":1,"type":"integer","minimum":1,"maximum":1000000}},{"name":"pageSize","required":false,"in":"query","schema":{"default":20,"type":"integer","minimum":1,"maximum":100}},{"name":"itemTypes","required":false,"in":"query","schema":{"anyOf":[{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]},{"maxItems":4,"type":"array","items":{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]}}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"period":{"type":"string"},"itemId":{"type":["string","null"]},"categoryId":{"type":["string","null"]},"itemType":{"type":["string","null"]},"weekday":{"anyOf":[{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},{"type":"null"}]},"quantity":{"type":"string"},"grossOrderAmount":{"type":"string"}},"required":["period","itemId","categoryId","itemType","weekday","quantity","grossOrderAmount"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-116"></a>

## DDK-116 · 매출 조회 · 일별·품목유형별 매출 및 요일 표시

`GET /api/v1/dandorak/settlement/weekday-monthly`

- 업무 구분: 매출정산
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_category, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-046](#p-046) |
| query | endDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-047](#p-047) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |
| query | itemTypes | 선택 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-048](#p-048) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"startDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"endDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"page","required":false,"in":"query","schema":{"default":1,"type":"integer","minimum":1,"maximum":1000000}},{"name":"pageSize","required":false,"in":"query","schema":{"default":20,"type":"integer","minimum":1,"maximum":100}},{"name":"itemTypes","required":false,"in":"query","schema":{"anyOf":[{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]},{"maxItems":4,"type":"array","items":{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]}}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"period":{"type":"string"},"itemId":{"type":["string","null"]},"categoryId":{"type":["string","null"]},"itemType":{"type":["string","null"]},"weekday":{"anyOf":[{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},{"type":"null"}]},"quantity":{"type":"string"},"grossOrderAmount":{"type":"string"}},"required":["period","itemId","categoryId","itemType","weekday","quantity","grossOrderAmount"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-117"></a>

## DDK-117 · 매출 조회 · 일별 품목 매출

`GET /api/v1/dandorak/settlement/daily-item`

- 업무 구분: 매출정산
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_category, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-046](#p-046) |
| query | endDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-047](#p-047) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |
| query | itemTypes | 선택 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-048](#p-048) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"startDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"endDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"page","required":false,"in":"query","schema":{"default":1,"type":"integer","minimum":1,"maximum":1000000}},{"name":"pageSize","required":false,"in":"query","schema":{"default":20,"type":"integer","minimum":1,"maximum":100}},{"name":"itemTypes","required":false,"in":"query","schema":{"anyOf":[{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]},{"maxItems":4,"type":"array","items":{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]}}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"period":{"type":"string"},"itemId":{"type":["string","null"]},"categoryId":{"type":["string","null"]},"itemType":{"type":["string","null"]},"weekday":{"anyOf":[{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},{"type":"null"}]},"quantity":{"type":"string"},"grossOrderAmount":{"type":"string"}},"required":["period","itemId","categoryId","itemType","weekday","quantity","grossOrderAmount"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-118"></a>

## DDK-118 · 매출 조회 · 일별 카테고리 매출

`GET /api/v1/dandorak/settlement/daily-category`

- 업무 구분: 매출정산
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_category, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-046](#p-046) |
| query | endDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-047](#p-047) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |
| query | itemTypes | 선택 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-048](#p-048) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"startDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"endDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"page","required":false,"in":"query","schema":{"default":1,"type":"integer","minimum":1,"maximum":1000000}},{"name":"pageSize","required":false,"in":"query","schema":{"default":20,"type":"integer","minimum":1,"maximum":100}},{"name":"itemTypes","required":false,"in":"query","schema":{"anyOf":[{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]},{"maxItems":4,"type":"array","items":{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]}}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"period":{"type":"string"},"itemId":{"type":["string","null"]},"categoryId":{"type":["string","null"]},"itemType":{"type":["string","null"]},"weekday":{"anyOf":[{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},{"type":"null"}]},"quantity":{"type":"string"},"grossOrderAmount":{"type":"string"}},"required":["period","itemId","categoryId","itemType","weekday","quantity","grossOrderAmount"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-119"></a>

## DDK-119 · 매출 조회 · 월별 품목 매출

`GET /api/v1/dandorak/settlement/monthly-item`

- 업무 구분: 매출정산
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_category, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-046](#p-046) |
| query | endDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-047](#p-047) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |
| query | itemTypes | 선택 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-048](#p-048) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"startDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"endDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"page","required":false,"in":"query","schema":{"default":1,"type":"integer","minimum":1,"maximum":1000000}},{"name":"pageSize","required":false,"in":"query","schema":{"default":20,"type":"integer","minimum":1,"maximum":100}},{"name":"itemTypes","required":false,"in":"query","schema":{"anyOf":[{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]},{"maxItems":4,"type":"array","items":{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]}}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"period":{"type":"string"},"itemId":{"type":["string","null"]},"categoryId":{"type":["string","null"]},"itemType":{"type":["string","null"]},"weekday":{"anyOf":[{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},{"type":"null"}]},"quantity":{"type":"string"},"grossOrderAmount":{"type":"string"}},"required":["period","itemId","categoryId","itemType","weekday","quantity","grossOrderAmount"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-120"></a>

## DDK-120 · 매출 조회 · 월별 카테고리 매출

`GET /api/v1/dandorak/settlement/monthly-category`

- 업무 구분: 매출정산
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_category, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-046](#p-046) |
| query | endDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-047](#p-047) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |
| query | itemTypes | 선택 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-048](#p-048) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"startDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"endDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},{"name":"page","required":false,"in":"query","schema":{"default":1,"type":"integer","minimum":1,"maximum":1000000}},{"name":"pageSize","required":false,"in":"query","schema":{"default":20,"type":"integer","minimum":1,"maximum":100}},{"name":"itemTypes","required":false,"in":"query","schema":{"anyOf":[{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]},{"maxItems":4,"type":"array","items":{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]}}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"period":{"type":"string"},"itemId":{"type":["string","null"]},"categoryId":{"type":["string","null"]},"itemType":{"type":["string","null"]},"weekday":{"anyOf":[{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},{"type":"null"}]},"quantity":{"type":"string"},"grossOrderAmount":{"type":"string"}},"required":["period","itemId","categoryId","itemType","weekday","quantity","grossOrderAmount"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-121"></a>

## DDK-121 · 거래처 검색 별칭 등록

`POST /api/v1/dandorak/tax-invoice/entities/{id}/alias`

- 업무 구분: 세금계산서
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 등록: vendor_keyword; 수정: vendor_keyword

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"keyword":{"type":"string","minLength":1,"maxLength":255},"keywordType":{"type":"string","minLength":1,"maxLength":30}},"required":["keyword","keywordType"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-122"></a>

## DDK-122 · 거래처 검색 별칭 삭제

`DELETE /api/v1/dandorak/tax-invoice/entities/{id}/alias`

- 업무 구분: 세금계산서
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 삭제: vendor_keyword

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | keywordId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-049](#p-049) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":true,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"keywordId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}},{"name":"Idempotency-Key","in":"header","required":true,"schema":{"type":"string","maxLength":128}},{"name":"If-Match","in":"header","description":"version from the corresponding detail response","required":true,"schema":{"type":"string"}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-123"></a>

## DDK-123 · 세금계산서 거래처·별칭 상세 조회

`GET /api/v1/dandorak/tax-invoice/entities/{id}`

- 업무 구분: 세금계산서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: vendor_keyword, vendor_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"vendor_id":{"type":"string"},"official_name":{"type":"string"},"business_no":{"type":["string","null"]},"unique_no":{"type":["string","null"]},"representative_name":{"type":["string","null"]},"address":{"type":["string","null"]},"primary_email":{"type":["string","null"]},"phone":{"type":"string"},"channel_nickname":{"type":"string"},"memo":{"type":["string","null"]},"aliases":{"type":"array","items":{"type":"object","properties":{"keyword_id":{"type":"string"},"vendor_id":{"type":"string"},"keyword":{"type":"string"},"keyword_normalized":{"type":"string"},"keyword_type":{"type":"string"}},"required":["keyword_id","vendor_id","keyword","keyword_normalized","keyword_type"],"additionalProperties":false}},"version":{"type":"string"}},"required":["vendor_id","official_name","business_no","unique_no","representative_name","address","primary_email","phone","channel_nickname","memo","aliases","version"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-124"></a>

## DDK-124 · 세금계산서 거래처 기본정보 수정

`PATCH /api/v1/dandorak/tax-invoice/entities/{id}`

- 업무 구분: 세금계산서
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 수정: vendor_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"phone":{"type":"string","maxLength":32},"channelNickname":{"type":"string","maxLength":20},"primaryEmail":{"anyOf":[{"type":"string","maxLength":255,"format":"email","pattern":"^(?:[A-Za-z0-9_'+\\-]+\\.)*[A-Za-z0-9_'+\\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$"},{"type":"null"}]},"memo":{"anyOf":[{"type":"string","maxLength":16000},{"type":"null"}]},"address":{"anyOf":[{"type":"string","maxLength":500},{"type":"null"}]}},"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-125"></a>

## DDK-125 · 세금계산서 거래처 검색

`GET /api/v1/dandorak/tax-invoice/entities`

- 업무 구분: 세금계산서
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: vendor_keyword, vendor_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | keyword | 선택 | string; maxLength=255; default="" |  / 정확한 정의: [P-050](#p-050) |
| query | page | 선택 | integer; minimum=1; maximum=1000000; default=1 |  / 정확한 정의: [P-018](#p-018) |
| query | pageSize | 선택 | integer; minimum=1; maximum=100; default=20 |  / 정확한 정의: [P-019](#p-019) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"vendor_id":{"type":"string"},"official_name":{"type":"string"},"business_no":{"type":["string","null"]},"unique_no":{"type":["string","null"]},"representative_name":{"type":["string","null"]},"address":{"type":["string","null"]},"primary_email":{"type":["string","null"]},"phone":{"type":"string"},"channel_nickname":{"type":"string"},"memo":{"type":["string","null"]}},"required":["vendor_id","official_name","business_no","unique_no","representative_name","address","primary_email","phone","channel_nickname","memo"],"additionalProperties":false}},"page":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"pageSize":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"total":{"type":"string"}},"required":["rows","page","pageSize","total"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-126"></a>

## DDK-126 · 세금계산서 거래처 및 기본 키워드 등록

`POST /api/v1/dandorak/tax-invoice/entities`

- 업무 구분: 세금계산서
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 등록: vendor_keyword, vendor_master; 수정: vendor_keyword, vendor_master

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"phone":{"type":"string","maxLength":32},"channelNickname":{"type":"string","maxLength":20},"primaryEmail":{"anyOf":[{"type":"string","maxLength":255,"format":"email","pattern":"^(?:[A-Za-z0-9_'+\\-]+\\.)*[A-Za-z0-9_'+\\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$"},{"type":"null"}]},"memo":{"anyOf":[{"type":"string","maxLength":16000},{"type":"null"}]},"address":{"anyOf":[{"type":"string","maxLength":500},{"type":"null"}]},"officialName":{"type":"string","minLength":1,"maxLength":255},"businessNo":{"anyOf":[{"type":"string","maxLength":20},{"type":"null"}]},"uniqueNo":{"anyOf":[{"type":"string","maxLength":20},{"type":"null"}]},"representativeName":{"anyOf":[{"type":"string","maxLength":255},{"type":"null"}]}},"required":["phone","channelNickname","officialName"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"}},"required":["id","version"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-127"></a>

## DDK-127 · 주문 등록·변경 계산 미리보기

`POST /api/v1/dandorak/orders/preview`

- 업무 구분: 주문·공통
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_category, dandorak_checklist, dandorak_client, dandorak_item, dandorak_item_client, dandorak_item_position, dandorak_ledger, dandorak_order_detail, dandorak_order_header, dandorak_payment_order_map, dandorak_quote_detail, dandorak_quote_header, district_master, order_availability, order_payment_request

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","anyOf":[{"type":"object","properties":{"orderDateTime":{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},"phone":{"type":"string","minLength":1,"maxLength":32},"title":{"anyOf":[{"type":"string","maxLength":100},{"type":"null"}]},"address":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"roadAddress":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"detailedAddress":{"anyOf":[{"type":"string","maxLength":255},{"type":"null"}]},"province":{"anyOf":[{"type":"string","maxLength":50},{"type":"null"}]},"district":{"anyOf":[{"type":"string","maxLength":50},{"type":"null"}]},"receiverPhone":{"anyOf":[{"type":"string","maxLength":30},{"type":"null"}]},"latitude":{"anyOf":[{"type":"number","minimum":-90,"maximum":90},{"type":"null"}]},"longitude":{"anyOf":[{"type":"number","minimum":-180,"maximum":180},{"type":"null"}]},"remarks":{"anyOf":[{"type":"string","maxLength":5000},{"type":"null"}]},"checklistIds":{"maxItems":100,"type":"array","items":{"type":"integer","minimum":1,"maximum":4294967295}},"fulfillmentMethod":{"type":"string","enum":["DELIVERY","STORE_PICKUP"]},"pickupRequired":{"type":"boolean"},"pickupFeeWaived":{"type":"boolean"},"serviceChargeMode":{"type":"string","enum":["AUTO","MANUAL","PRESERVE"]},"channelNickname":{"anyOf":[{"type":"string","maxLength":20},{"type":"null"}]},"pickupReadyAt":{"anyOf":[{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},{"type":"null"}]},"pickupScheduleType":{"anyOf":[{"type":"string","enum":["timed","next_morning"]},{"type":"null"}]},"paymentRequest":{"anyOf":[{"type":"object","properties":{"paymentMethod":{"type":"string","enum":["CARD_ONLINE","CARD_ONSITE","CASH","BANK_TRANSFER","MIXED","OTHER"]},"receiptType":{"default":"NONE","type":"string","enum":["NONE","CASH_RECEIPT","TAX_INVOICE"]},"requestedAt":{"anyOf":[{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},{"type":"null"}]},"cardNumber":{"type":"string","pattern":"^\\d{12,19}$"},"cardExpiryMonth":{"type":"integer","minimum":1,"maximum":12},"cardExpiryYear":{"type":"integer","minimum":2000,"maximum":9999},"cashReceiptPurpose":{"type":"string","enum":["INCOME_DEDUCTION","EXPENSE_PROOF"]},"receiptIdentifierType":{"type":"string","enum":["PHONE","RESIDENT_NO","BUSINESS_NO","OTHER"]},"receiptIdentifier":{"type":"string","maxLength":100},"taxInvoiceBusinessNumber":{"type":"string","maxLength":50},"taxInvoiceCompanyName":{"type":"string","maxLength":255},"taxInvoiceCeoName":{"type":"string","maxLength":100},"taxInvoiceAddress":{"type":"string","maxLength":500},"taxInvoiceBusinessType":{"type":"string","maxLength":100},"taxInvoiceBusinessItem":{"type":"string","maxLength":100},"taxInvoiceEmail":{"type":"string","maxLength":255,"format":"email","pattern":"^(?:[A-Za-z0-9_'+\\-]+\\.)*[A-Za-z0-9_'+\\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$"},"paymentMemo":{"type":"string","maxLength":16000}},"required":["paymentMethod"],"additionalProperties":false},{"type":"null"}]},"marketingResults":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"qId":{"type":"string","minLength":1,"maxLength":50},"aId":{"type":"string","minLength":1,"maxLength":50},"comment":{"anyOf":[{"type":"string","maxLength":4000},{"type":"null"}]}},"required":["qId","aId"],"additionalProperties":false}},"items":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"itemId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"menuName":{"type":"string","maxLength":48},"quantity":{"type":"integer","minimum":1,"maximum":32767}},"required":["itemId","quantity"],"additionalProperties":false}}},"required":["orderDateTime","phone","items"],"additionalProperties":false},{"type":"object","properties":{"orderId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"changes":{"type":"object","properties":{"orderDateTime":{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},"phone":{"type":"string","minLength":1,"maxLength":32},"title":{"anyOf":[{"type":"string","maxLength":100},{"type":"null"}]},"address":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"roadAddress":{"anyOf":[{"type":"string","maxLength":128},{"type":"null"}]},"detailedAddress":{"anyOf":[{"type":"string","maxLength":255},{"type":"null"}]},"province":{"anyOf":[{"type":"string","maxLength":50},{"type":"null"}]},"district":{"anyOf":[{"type":"string","maxLength":50},{"type":"null"}]},"receiverPhone":{"anyOf":[{"type":"string","maxLength":30},{"type":"null"}]},"latitude":{"anyOf":[{"type":"number","minimum":-90,"maximum":90},{"type":"null"}]},"longitude":{"anyOf":[{"type":"number","minimum":-180,"maximum":180},{"type":"null"}]},"remarks":{"anyOf":[{"type":"string","maxLength":5000},{"type":"null"}]},"checklistIds":{"maxItems":100,"type":"array","items":{"type":"integer","minimum":1,"maximum":4294967295}},"fulfillmentMethod":{"type":"string","enum":["DELIVERY","STORE_PICKUP"]},"pickupRequired":{"type":"boolean"},"pickupFeeWaived":{"type":"boolean"},"serviceChargeMode":{"type":"string","enum":["AUTO","MANUAL","PRESERVE"]},"channelNickname":{"anyOf":[{"type":"string","maxLength":20},{"type":"null"}]},"pickupReadyAt":{"anyOf":[{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},{"type":"null"}]},"pickupScheduleType":{"anyOf":[{"type":"string","enum":["timed","next_morning"]},{"type":"null"}]},"paymentRequest":{"anyOf":[{"type":"object","properties":{"paymentMethod":{"type":"string","enum":["CARD_ONLINE","CARD_ONSITE","CASH","BANK_TRANSFER","MIXED","OTHER"]},"receiptType":{"default":"NONE","type":"string","enum":["NONE","CASH_RECEIPT","TAX_INVOICE"]},"requestedAt":{"anyOf":[{"type":"string","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d))|(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?)$"},{"type":"null"}]},"cardNumber":{"type":"string","pattern":"^\\d{12,19}$"},"cardExpiryMonth":{"type":"integer","minimum":1,"maximum":12},"cardExpiryYear":{"type":"integer","minimum":2000,"maximum":9999},"cashReceiptPurpose":{"type":"string","enum":["INCOME_DEDUCTION","EXPENSE_PROOF"]},"receiptIdentifierType":{"type":"string","enum":["PHONE","RESIDENT_NO","BUSINESS_NO","OTHER"]},"receiptIdentifier":{"type":"string","maxLength":100},"taxInvoiceBusinessNumber":{"type":"string","maxLength":50},"taxInvoiceCompanyName":{"type":"string","maxLength":255},"taxInvoiceCeoName":{"type":"string","maxLength":100},"taxInvoiceAddress":{"type":"string","maxLength":500},"taxInvoiceBusinessType":{"type":"string","maxLength":100},"taxInvoiceBusinessItem":{"type":"string","maxLength":100},"taxInvoiceEmail":{"type":"string","maxLength":255,"format":"email","pattern":"^(?:[A-Za-z0-9_'+\\-]+\\.)*[A-Za-z0-9_'+\\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$"},"paymentMemo":{"type":"string","maxLength":16000}},"required":["paymentMethod"],"additionalProperties":false},{"type":"null"}]},"marketingResults":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"qId":{"type":"string","minLength":1,"maxLength":50},"aId":{"type":"string","minLength":1,"maxLength":50},"comment":{"anyOf":[{"type":"string","maxLength":4000},{"type":"null"}]}},"required":["qId","aId"],"additionalProperties":false}},"items":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"itemId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"menuName":{"type":"string","maxLength":48},"quantity":{"type":"integer","minimum":1,"maximum":32767}},"required":["itemId","quantity"],"additionalProperties":false}}},"additionalProperties":false}},"required":["orderId","changes"],"additionalProperties":false}]}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"items":{"type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"name":{"type":"string"},"quantity":{"type":"number"},"unitPrice":{"type":"string"},"amount":{"type":"string"}},"required":["itemId","name","quantity","unitPrice","amount"],"additionalProperties":false}},"totalAmount":{"type":"string"},"serviceAmount":{"type":"string"},"productQuantity":{"type":"number"}},"required":["items","totalAmount","serviceAmount","productQuantity"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-128"></a>

## DDK-128 · 공통 저장 요청 결과 조회

`GET /api/v1/dandorak/operations/{requestId}`

- 업무 구분: 공통 실행
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_kakao_order_mutations

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"requestId":{"type":"string"},"state":{"type":"string","enum":["UNKNOWN","EXECUTING","FAILED","ABORTED","COMMITTED"]},"committed":{"type":"boolean"},"safeRetryWithOriginalKeyAndPayload":{"type":"boolean"},"result":{"$ref":"#/components/schemas/TenApiOperationResultJsonValue"}},"required":["requestId","state","committed","safeRetryWithOriginalKeyAndPayload"],"additionalProperties":false,"$defs":{"__schema0":{"anyOf":[{"type":"string"},{"type":"number"},{"type":"boolean"},{"type":"null"},{"type":"array","items":{"$ref":"#/components/schemas/TenApiOperationResultJsonValue"}},{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"$ref":"#/components/schemas/TenApiOperationResultJsonValue"}}]}}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-129"></a>

## DDK-129 · 공통 저장 요청 복구 상태 확인

`POST /api/v1/dandorak/operations/{requestId}/resolve`

- 업무 구분: 공통 실행
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_kakao_order_mutations; 등록: dandorak_kakao_order_mutations; 수정: dandorak_kakao_order_mutations

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"requestId":{"type":"string"},"state":{"type":"string","enum":["UNKNOWN","EXECUTING","FAILED","ABORTED","COMMITTED"]},"committed":{"type":"boolean"},"safeRetryWithOriginalKeyAndPayload":{"type":"boolean"},"result":{"$ref":"#/components/schemas/TenApiOperationResultJsonValue"}},"required":["requestId","state","committed","safeRetryWithOriginalKeyAndPayload"],"additionalProperties":false,"$defs":{"__schema0":{"anyOf":[{"type":"string"},{"type":"number"},{"type":"boolean"},{"type":"null"},{"type":"array","items":{"$ref":"#/components/schemas/TenApiOperationResultJsonValue"}},{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"$ref":"#/components/schemas/TenApiOperationResultJsonValue"}}]}}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-130"></a>

## DDK-130 · 미커밋 저장 요청 중단

`POST /api/v1/dandorak/operations/{requestId}/abort`

- 업무 구분: 공통 실행
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_kakao_quote_requests; 등록: dandorak_kakao_quote_requests; 수정: dandorak_kakao_quote_requests

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"action":{"type":"string","pattern":"^(DDK|JOB)-\\d{3}$"},"resource":{"type":"string","minLength":1,"maxLength":255}},"required":["action","resource"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"requestId":{"type":"string"},"state":{"type":"string","enum":["UNKNOWN","EXECUTING","FAILED","ABORTED","COMMITTED"]},"committed":{"type":"boolean"},"safeRetryWithOriginalKeyAndPayload":{"type":"boolean"},"result":{"$ref":"#/components/schemas/TenApiOperationResultJsonValue"}},"required":["requestId","state","committed","safeRetryWithOriginalKeyAndPayload"],"additionalProperties":false,"$defs":{"__schema0":{"anyOf":[{"type":"string"},{"type":"number"},{"type":"boolean"},{"type":"null"},{"type":"array","items":{"$ref":"#/components/schemas/TenApiOperationResultJsonValue"}},{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"$ref":"#/components/schemas/TenApiOperationResultJsonValue"}}]}}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-131"></a>

## DDK-131 · 배송 담당 연락처 조회

`GET /api/v1/dandorak/delivery-contacts`

- 업무 구분: 주문·공통
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_order_header, dandorak_sender

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | orderId | 필수 | 대안·조합 조건: 아래 원문 참조 |  / 정확한 정의: [P-032](#p-032) |

<details><summary>파라미터 원문 스키마</summary>

```json
[{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}},{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}},{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}},{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}},{"name":"orderId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}]
```

</details>

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"sender":{"anyOf":[{"type":"object","properties":{"id":{"type":"number"},"name":{"type":["string","null"]},"phone":{"type":["string","null"]}},"required":["id","name","phone"],"additionalProperties":false},{"type":"null"}]}},"required":["sender"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-132"></a>

## DDK-132 · 취소 주문 복원

`POST /api/v1/dandorak/orders/{orderId}/restore`

- 업무 구분: 주문·공통
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, dandorak_quote_detail, dandorak_quote_header, order_availability, push_rules, push_templates; 등록: order_availability, push_jobs; 수정: dandorak_order_header, order_availability

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |
| header | If-Match | 필수 | string | version from the corresponding detail response / 정확한 정의: [P-024](#p-024) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"id":{"type":"string"},"version":{"type":"string"},"totalAmount":{"type":"string"},"notification":{"anyOf":[{"type":"object","properties":{"eventId":{"type":"string"},"type":{"type":"string","enum":["ORDER_ACCEPTED","ORDER_UPDATED","ORDER_CANCELLED","ORDER_RESTORED"]},"orderId":{"type":"string"},"phone":{"type":"string"},"orderDateTime":{"type":"string"}},"required":["eventId","type","orderId","phone","orderDateTime"],"additionalProperties":false},{"type":"null"}]}},"required":["id","version","totalAmount","notification"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-133"></a>

## DDK-133 · 공개 메뉴·카테고리·포함 품목 조회

`GET /api/v1/dandorak/public/menu`

- 업무 구분: 주문·공통
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_category, dandorak_item_position, dandorak_item

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"number"},"name":{"type":"string"},"remark":{"type":["string","null"]},"comparative_quote_name":{"type":["string","null"]},"items":{"type":"array","items":{"type":"object","properties":{"id":{"type":"number"},"name":{"type":"string"},"long_name":{"type":"string"},"main_dish":{"type":"string"},"price":{"type":"number"},"included_item_set":{"type":["string","null"]},"item_type":{"type":"string"}},"required":["id","name","long_name","main_dish","price","included_item_set","item_type"],"additionalProperties":false}}},"required":["id","name","remark","comparative_quote_name","items"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-134"></a>

## DDK-134 · DB 준비 상태 확인

`GET /api/v1/health/ready`

- 업무 구분: 주문·공통
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 없음 / 별도 확인

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"ready":{"type":"boolean"}},"required":["ready"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-ddk-135"></a>

## DDK-135 · 고객·담당자 신원 및 주문이력 확인

`POST /api/v1/dandorak/identity/resolve`

- 업무 구분: 주문·공통
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 별도 ADMIN 진입 표시 없음. 객체/사용자/업무 조건은 서비스에서 검증.
- DB 대응 참고: 조회: dandorak_client

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"value":{"type":"string","minLength":1,"maxLength":32}},"required":["value"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"number"},"phone":{"type":"string"},"title":{"type":["string","null"]},"manager_name":{"type":["string","null"]},"manager_phone":{"type":"string"}},"required":["id","phone","title","manager_name","manager_phone"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-job-001"></a>

## JOB-001 · 월간현황 28일 주문·상품수량·근무자 집계

`GET /api/v1/dandorak/internal/jobs/monthly-status`

- 업무 구분: 주문·근무현황
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_category, dandorak_employee, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header, dandorak_schedule

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| query | startDate | 필수 | string; format="date"; pattern="^(?:(?:\\d\\d[2468][048]&#124;\\d\\d[13579][26]&#124;\\d\\d0[48]&#124;[02468][048]00&#124;[13579][26]00)-02-29&#124;\\d{4}-(?:(?:0[13578]&#124;1[02])-(?:0[1-9]&#124;[12]\\d&#124;3[01])&#124;(?:0[469]&#124;11)-(?:0[1-9]&#124;[12]\\d&#124;30)&#124;(?:02)-(?:0[1-9]&#124;1\\d&#124;2[0-8])))$" |  / 정확한 정의: [P-046](#p-046) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"date":{"type":"string"},"orderCount":{"type":"number"},"itemQuantities":{"type":"array","items":{"type":"object","properties":{"itemId":{"type":"string"},"quantity":{"type":"string"}},"required":["itemId","quantity"],"additionalProperties":false}},"quoteTotal":{"type":"string"},"employees":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"name":{"type":"string"},"role":{"type":"number"}},"required":["id","name","role"],"additionalProperties":false}}},"required":["date","orderCount","itemQuantities","quoteTotal","employees"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-job-002"></a>

## JOB-002 · 다음날 활성 주문 고객 문자 대상 조회

`GET /api/v1/dandorak/internal/jobs/next-day-sms-targets`

- 업무 구분: 배치알림
- 처리: 조회/검증/계산. POST/PATCH인 경우에도 아래 헤더·본문 계약을 기준으로 호출.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_category, dandorak_item, dandorak_item_position, dandorak_order_detail, dandorak_order_header

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 선택 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-001](#p-001) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |

### 요청 본문

정의된 요청 본문이 없습니다. 조회 조건은 URL query/path로 전달합니다.

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"order":{"type":"object","properties":{"id":{"type":"string"},"phone":{"type":"string"},"title":{"type":["string","null"]},"address":{"type":["string","null"]},"roadAddress":{"type":["string","null"]},"detailedAddress":{"type":["string","null"]},"latitude":{"type":["number","null"]},"longitude":{"type":["number","null"]},"remarks":{"type":["string","null"]},"sender":{"type":["number","null"]},"receiver":{"type":["string","null"]},"depart_time":{"type":["string","null"]},"product_count":{"type":["number","null"]},"order_date":{"type":["string","null"]},"idx":{"type":["number","null"]},"complete_flag":{"type":["string","null"]},"office_payment_yn":{"type":"number"},"printed":{"type":["number","null"]},"cancel_yn":{"type":"number"},"province":{"type":["string","null"]},"district":{"type":["string","null"]},"receiver_phone":{"type":["string","null"]},"channel_nickname":{"type":["string","null"]},"notify_status":{"type":"number"},"notify_type":{"type":"number"},"pickup_ready_at":{"type":["string","null"]},"pickup_schedule_type":{"type":["string","null"]}},"required":["id","phone","title","address","roadAddress","detailedAddress","latitude","longitude","remarks","sender","receiver","depart_time","product_count","order_date","idx","complete_flag","office_payment_yn","printed","cancel_yn","province","district","receiver_phone","channel_nickname","notify_status","notify_type","pickup_ready_at","pickup_schedule_type"],"additionalProperties":false},"items":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"header_id":{"type":["string","null"]},"item_id":{"type":["number","null"]},"menu_name":{"type":["string","null"]},"quantity":{"type":["number","null"]},"unit_price":{"type":["number","null"]}},"required":["id","header_id","item_id","menu_name","quantity","unit_price"],"additionalProperties":false}}},"required":["order","items"],"additionalProperties":false}},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-job-003"></a>

## JOB-003 · 요청시각 10분 이내 미완료 결제업무 관리자 푸시 작업 생성

`POST /api/v1/dandorak/internal/jobs/payment-imminent`

- 업무 구분: 배치알림
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_order_header, order_payment_request, push_rules, push_templates; 등록: push_jobs

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"created":{"type":"number"},"existing":{"type":"number"},"skipped":{"type":"number"}},"required":["created","existing","skipped"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-job-004"></a>

## JOB-004 · 11시30분 이후 당일 미완료 결제업무 관리자 일일 푸시 작업 생성

`POST /api/v1/dandorak/internal/jobs/payment-daily`

- 업무 구분: 배치알림
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_order_header, order_payment_request, push_rules, push_templates; 등록: push_jobs

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"created":{"type":"number"},"existing":{"type":"number"},"skipped":{"type":"number"}},"required":["created","existing","skipped"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-job-005"></a>

## JOB-005 · 15시 이후 다음날 활성 주문 고객 안내 푸시 작업 생성

`POST /api/v1/dandorak/internal/jobs/tomorrow-reminders`

- 업무 구분: 배치알림
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, push_rules, push_templates; 등록: push_jobs

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"created":{"type":"number"},"existing":{"type":"number"},"skipped":{"type":"number"}},"required":["created","existing","skipped"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-job-006"></a>

## JOB-006 · 15시 이후 위약금 구간 진입 고객 푸시 작업 생성

`POST /api/v1/dandorak/internal/jobs/penalty-notices`

- 업무 구분: 배치알림
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_item, dandorak_order_detail, dandorak_order_header, push_rules, push_templates; 등록: push_jobs

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"created":{"type":"number"},"existing":{"type":"number"},"skipped":{"type":"number"}},"required":["created","existing","skipped"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-job-007-ack"></a>

## JOB-007-ack · 푸시 작업 선점·결과 및 토큰 상태 저장

`POST /api/v1/dandorak/internal/jobs/push/ack`

- 업무 구분: 알림
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: push_jobs, push_subscriptions; 등록: push_message_logs; 수정: push_jobs, push_subscriptions

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"jobId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"leaseToken":{"type":"string","pattern":"^[a-f0-9]{32}\\.[a-f0-9]{64}$"},"results":{"maxItems":500,"type":"array","items":{"type":"object","properties":{"subscriptionId":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]},"status":{"type":"string","enum":["SENT","FAILED","EXPIRED"]},"httpStatus":{"anyOf":[{"type":"integer","minimum":100,"maximum":599},{"type":"null"}]},"errorCode":{"anyOf":[{"type":"string","pattern":"^[A-Z0-9_-]{1,100}$"},{"type":"null"}]}},"required":["subscriptionId","status"],"additionalProperties":false}}},"required":["jobId","leaseToken","results"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"jobId":{"type":"string"},"status":{"type":"string","enum":["DONE","FAILED"]}},"required":["jobId","status"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-job-007-claim"></a>

## JOB-007-claim · 푸시 작업 선점·결과 및 토큰 상태 저장

`POST /api/v1/dandorak/internal/jobs/push/claim`

- 업무 구분: 알림
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: push_jobs, push_subscriptions; 등록: push_message_logs; 수정: push_jobs, push_subscriptions

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"job":{"anyOf":[{"type":"object","properties":{"jobId":{"type":"string"},"leaseToken":{"type":"string"},"title":{"type":"string"},"body":{"type":"string"},"targetUrl":{"type":["string","null"]},"payloadJson":{"type":["string","null"]},"recipients":{"type":"array","items":{"type":"object","properties":{"subscriptionId":{"type":"string"},"fcmToken":{"type":"string"}},"required":["subscriptionId","fcmToken"],"additionalProperties":false}}},"required":["jobId","leaseToken","title","body","targetUrl","payloadJson","recipients"],"additionalProperties":false},{"type":"null"}]}},"required":["job"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

<a id="api-job-008"></a>

## JOB-008 · 기존 주문 시간대별 주문가능 상태 일괄 재계산

`POST /api/v1/dandorak/internal/jobs/availability-recalculate`

- 업무 구분: 운영보정
- 처리: 데이터 변경. 중복 방지 키와 호출 프로젝트 이름 필요.
- 관리자 전용 진입 검사: 있음 (ADMIN)
- DB 대응 참고: 조회: dandorak_order_detail, dandorak_order_header, order_availability; 등록: order_availability; 수정: order_availability

### 주소·조회 조건·헤더

| 위치 | 이름 | 필수 | 형식·조건 | 설명 |
|---|---|---|---|---|
| header | X-Internal-Client | 필수 | string; maxLength=64 | 공통 내부 호출 계약 / 정확한 정의: [P-022](#p-022) |
| header | X-Actor-Id | 선택 | string; maxLength=128 | 공통 내부 호출 계약 / 정확한 정의: [P-002](#p-002) |
| header | X-Actor-Role | 선택 | string; enum=["ADMIN","CUSTOMER"] | 공통 내부 호출 계약 / 정확한 정의: [P-003](#p-003) |
| header | X-Actor-Phone | 선택 | string; maxLength=32 | 공통 내부 호출 계약 / 정확한 정의: [P-004](#p-004) |
| header | Idempotency-Key | 필수 | string; maxLength=128 |  / 정확한 정의: [P-023](#p-023) |

### 요청 본문

본문 필수: 예

Content-Type: `application/json`

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"startDate":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"},"endDate":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}},"required":["startDate","endDate"],"additionalProperties":false}
```

### 정상 응답

HTTP 200 · Content-Type: `application/json`

```json
{"type":"object","required":["data","requestId"],"properties":{"data":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"result":{"type":"object","properties":{"updated":{"type":"number"}},"required":["updated"],"additionalProperties":false},"replayed":{"type":"boolean"},"operationId":{"type":"string"}},"required":["result","replayed","operationId"],"additionalProperties":false},"requestId":{"type":"string","format":"uuid"}}}
```

### 명시된 응답 코드

200, [400 · R-001](#r-001), [403 · R-001](#r-001), [404 · R-001](#r-001), [409 · R-001](#r-001), [422 · R-001](#r-001), [503 · R-001](#r-001) — 공통 오류 처리와 위 R 원문 정의를 적용합니다.

## 파라미터 원문 정의

API별 표의 P 번호는 아래의 정확한 원문 정의를 참조합니다. 표에 요약하지 않은 검증 키도 보존합니다.

<a id="p-001"></a>

### P-001 · header / X-Internal-Client

```json
{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":false,"schema":{"type":"string","maxLength":64}}
```

<a id="p-002"></a>

### P-002 · header / X-Actor-Id

```json
{"name":"X-Actor-Id","in":"header","description":"Stable actor ID asserted by the internal caller. Omit all actor headers for system operations.","required":false,"schema":{"type":"string","maxLength":128}}
```

<a id="p-003"></a>

### P-003 · header / X-Actor-Role

```json
{"name":"X-Actor-Role","in":"header","description":"ADMIN or CUSTOMER, with X-Actor-Id. Omitted actor context means a trusted internal system operation.","required":false,"schema":{"type":"string","enum":["ADMIN","CUSTOMER"]}}
```

<a id="p-004"></a>

### P-004 · header / X-Actor-Phone

```json
{"name":"X-Actor-Phone","in":"header","description":"Phone asserted by the trusted internal caller; required for CUSTOMER context.","required":false,"schema":{"type":"string","maxLength":32}}
```

<a id="p-005"></a>

### P-005 · query / date

```json
{"name":"date","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}}
```

<a id="p-006"></a>

### P-006 · query / province

```json
{"name":"province","required":true,"in":"query","schema":{"maxLength":50,"type":"string"}}
```

<a id="p-007"></a>

### P-007 · query / district

```json
{"name":"district","required":true,"in":"query","schema":{"maxLength":50,"type":"string"}}
```

<a id="p-008"></a>

### P-008 · query / phone

```json
{"name":"phone","required":true,"in":"query","schema":{"type":"string","minLength":1,"maxLength":32}}
```

<a id="p-009"></a>

### P-009 · query / type

```json
{"name":"type","required":true,"in":"query","schema":{"type":"integer","minimum":1,"maximum":2}}
```

<a id="p-010"></a>

### P-010 · query / time

```json
{"name":"time","required":true,"in":"query","schema":{"type":"string","pattern":"^(1[0-8]):[0-5]\\d$"}}
```

<a id="p-011"></a>

### P-011 · query / province

```json
{"name":"province","required":true,"in":"query","schema":{"type":"string","minLength":1,"maxLength":50}}
```

<a id="p-012"></a>

### P-012 · query / district

```json
{"name":"district","required":true,"in":"query","schema":{"type":"string","minLength":1,"maxLength":50}}
```

<a id="p-013"></a>

### P-013 · query / startDate

```json
{"name":"startDate","required":false,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}}
```

<a id="p-014"></a>

### P-014 · query / endDate

```json
{"name":"endDate","required":false,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}}
```

<a id="p-015"></a>

### P-015 · query / date

```json
{"name":"date","required":false,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}}
```

<a id="p-016"></a>

### P-016 · query / phone

```json
{"name":"phone","required":false,"in":"query","schema":{"type":"string","maxLength":32}}
```

<a id="p-017"></a>

### P-017 · query / title

```json
{"name":"title","required":false,"in":"query","schema":{"type":"string","maxLength":255}}
```

<a id="p-018"></a>

### P-018 · query / page

```json
{"name":"page","required":false,"in":"query","schema":{"default":1,"type":"integer","minimum":1,"maximum":1000000}}
```

<a id="p-019"></a>

### P-019 · query / pageSize

```json
{"name":"pageSize","required":false,"in":"query","schema":{"default":20,"type":"integer","minimum":1,"maximum":100}}
```

<a id="p-020"></a>

### P-020 · query / phone

```json
{"name":"phone","required":false,"in":"query","schema":{"type":"string","minLength":1,"maxLength":32}}
```

<a id="p-021"></a>

### P-021 · query / keyword

```json
{"name":"keyword","required":false,"in":"query","schema":{"default":"","type":"string","maxLength":100}}
```

<a id="p-022"></a>

### P-022 · header / X-Internal-Client

```json
{"name":"X-Internal-Client","in":"header","description":"Local caller label for operation namespacing. Not a credential.","required":true,"schema":{"type":"string","maxLength":64}}
```

<a id="p-023"></a>

### P-023 · header / Idempotency-Key

```json
{"name":"Idempotency-Key","in":"header","required":true,"schema":{"type":"string","maxLength":128}}
```

<a id="p-024"></a>

### P-024 · header / If-Match

```json
{"name":"If-Match","in":"header","description":"version from the corresponding detail response","required":true,"schema":{"type":"string"}}
```

<a id="p-025"></a>

### P-025 · query / id

```json
{"name":"id","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}
```

<a id="p-026"></a>

### P-026 · query / ledgerKey

```json
{"name":"ledgerKey","required":true,"in":"query","schema":{"type":"string","pattern":"^\\d{1,30}$"}}
```

<a id="p-027"></a>

### P-027 · query / ledgerKey

```json
{"name":"ledgerKey","required":true,"in":"query","schema":{"type":"string","minLength":1,"maxLength":30}}
```

<a id="p-028"></a>

### P-028 · query / from

```json
{"name":"from","required":false,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}}
```

<a id="p-029"></a>

### P-029 · query / to

```json
{"name":"to","required":false,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}}
```

<a id="p-030"></a>

### P-030 · query / businessId

```json
{"name":"businessId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}
```

<a id="p-031"></a>

### P-031 · query / month

```json
{"name":"month","required":true,"in":"query","schema":{"type":"string","pattern":"^\\d{4}-(0[1-9]|1[0-2])$"}}
```

<a id="p-032"></a>

### P-032 · query / orderId

```json
{"name":"orderId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}
```

<a id="p-033"></a>

### P-033 · query / offset

```json
{"name":"offset","required":false,"in":"query","schema":{"default":0,"type":"integer","minimum":0,"maximum":10000}}
```

<a id="p-034"></a>

### P-034 · query / q

```json
{"name":"q","required":false,"in":"query","schema":{"default":"","type":"string","maxLength":100}}
```

<a id="p-035"></a>

### P-035 · query / categoryId

```json
{"name":"categoryId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}
```

<a id="p-036"></a>

### P-036 · query / from

```json
{"name":"from","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}}
```

<a id="p-037"></a>

### P-037 · query / to

```json
{"name":"to","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}}
```

<a id="p-038"></a>

### P-038 · query / detailId

```json
{"name":"detailId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}
```

<a id="p-039"></a>

### P-039 · query / orderId

```json
{"name":"orderId","required":false,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}
```

<a id="p-040"></a>

### P-040 · query / completed

```json
{"name":"completed","required":false,"in":"query","schema":{"type":"string","enum":["true","false"]}}
```

<a id="p-041"></a>

### P-041 · query / watermark

```json
{"name":"watermark","required":false,"in":"query","schema":{"type":"string","maxLength":100}}
```

<a id="p-042"></a>

### P-042 · query / ids

```json
{"name":"ids","required":true,"in":"query","schema":{"type":"string","maxLength":2100}}
```

<a id="p-043"></a>

### P-043 · query / clientId

```json
{"name":"clientId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}
```

<a id="p-044"></a>

### P-044 · query / startMonth

```json
{"name":"startMonth","required":true,"in":"query","schema":{"type":"string","pattern":"^\\d{4}-(0[1-9]|1[0-2])$"}}
```

<a id="p-045"></a>

### P-045 · query / endMonth

```json
{"name":"endMonth","required":true,"in":"query","schema":{"type":"string","pattern":"^\\d{4}-(0[1-9]|1[0-2])$"}}
```

<a id="p-046"></a>

### P-046 · query / startDate

```json
{"name":"startDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}}
```

<a id="p-047"></a>

### P-047 · query / endDate

```json
{"name":"endDate","required":true,"in":"query","schema":{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}}
```

<a id="p-048"></a>

### P-048 · query / itemTypes

```json
{"name":"itemTypes","required":false,"in":"query","schema":{"anyOf":[{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]},{"maxItems":4,"type":"array","items":{"type":"string","enum":["PRODUCT","GOODS","SERVICE","OTHER"]}}]}}
```

<a id="p-049"></a>

### P-049 · query / keywordId

```json
{"name":"keywordId","required":true,"in":"query","schema":{"anyOf":[{"type":"string","pattern":"^[1-9]\\d{0,19}$"},{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}]}}
```

<a id="p-050"></a>

### P-050 · query / keyword

```json
{"name":"keyword","required":false,"in":"query","schema":{"default":"","type":"string","maxLength":255}}
```

## 공통 오류 응답 원문 정의

다음은 업무 API의 HTTP 200 이외 응답 정의를 중복 제거한 목록입니다. 각 상태 코드의 API별 선언은 원본 OpenAPI와 위 목록을 대조합니다.

<a id="r-001"></a>

### R-001

```json
{"description":"","content":{"application/json":{"schema":{"type":"object","required":["error","requestId"],"properties":{"error":{"type":"object","required":["code","message"],"properties":{"code":{"type":"string"},"message":{"type":"string"}}},"requestId":{"type":"string","format":"uuid"}}}}}}
```

<a id="r-002"></a>

### R-002

```json
{"description":"","content":{"application/json":{"schema":{"$ref":"#/components/schemas/ErrorResponseDto"}}}}
```

## JSON Schema 공통 구성요소 정의

위 스키마의 $ref는 다음 정의를 참조합니다. 타입·범위·필수 조건을 임의로 생략하지 않습니다.

### HealthResponseDto

```json
{"type":"object","properties":{"status":{"type":"string","enum":["ok"]}},"required":["status"]}
```

### ErrorDetailDto

```json
{"type":"object","properties":{"code":{"type":"string"},"message":{"type":"string"}},"required":["code","message"]}
```

### ErrorResponseDto

```json
{"type":"object","properties":{"error":{"$ref":"#/components/schemas/ErrorDetailDto"},"requestId":{"type":"string","format":"uuid"}},"required":["error","requestId"]}
```

### DistrictPolicyResponseDto

```json
{"type":"object","properties":{"district":{"type":"string"},"deliveryFee":{"type":"integer","minimum":0,"maximum":4294967295},"minimumOrderAmount":{"type":"integer","minimum":0,"maximum":4294967295}},"required":["district","deliveryFee","minimumOrderAmount"]}
```

### DistrictPolicyEnvelopeDto

```json
{"type":"object","properties":{"data":{"$ref":"#/components/schemas/DistrictPolicyResponseDto"},"requestId":{"type":"string","format":"uuid"}},"required":["data","requestId"]}
```

### TenApiOperationResultJsonValue

```json
{"anyOf":[{"type":"string"},{"type":"number"},{"type":"boolean"},{"type":"null"},{"type":"array","items":{"$ref":"#/components/schemas/TenApiOperationResultJsonValue"}},{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"$ref":"#/components/schemas/TenApiOperationResultJsonValue"}}]}
```

## 상태 검사와 브라우저 콘솔 경로

| 경로 | 용도 | 판정 |
|---|---|---|
| GET /health/live | 프로세스 응답 가능 여부 | 정상 200, DB 일시 장애와 독립 |
| GET /health/ready | DB·필요 스키마 준비 | 준비 200 / 실패·종료 중 503 |
| GET / | localhost 배포 상태 검사 | Accept 없음·*/*·JSON이면 readiness 200/503; HTML 우선 브라우저는 /console로 302 |
| /console | 브라우저 테스트 화면 | 단일 관리자 로그인/서버 세션; 프로젝트 연계에는 사용하지 않음 |

서버는 loopback 주소에만 listen합니다. 전달 헤더가 붙은 업무 API 요청은 거부합니다. 공개 프록시는 콘솔 경로로 한정하며 업무 API를 외부에 공개하는 계약이 아닙니다.

## 이관 작업 체크리스트

- [ ] 운영 API의 실제 커밋·포트와 이 명세의 커밋 `6913c197bf4757800eea4bb26e6d9a931bb32637`을 대조했다.
- [ ] 기존 프로젝트의 기능별 DB 접근·트랜잭션·계산·객체 접근 조건을 분석했다.
- [ ] 각 기능의 대응 API ID·요청/응답·계약 차이를 이관 목록에 기록했다.
- [ ] 웹 프로젝트 서버의 실제 세션에서 사용자 ID/역할/전화번호를 확인하고 내부 메타데이터를 구성한다.
- [ ] 읽기 API 한 영역부터 기존 결과와 비교했다. 빈 결과·오류·금액·시간대도 비교했다.
- [ ] 쓰기 이전 시 같은 업무의 기존 직접 DB 쓰기와 API 쓰기를 동시 가동하지 않는다.
- [ ] 중복 방지 키·clientId/actorId·본문을 재시도와 결과 복구에서 보존한다.
- [ ] DB 트랜잭션을 여러 HTTP 요청으로 임의 분할하지 않는다.
- [ ] 계약이 부족하면 업무·기존 흐름·입출력·원자성 요구를 tenAPI 담당 스레드에 전달한다.
- [ ] 운영 DB/스키마 변경·배포·PR 병합 없이 프로젝트별 PR로 검토한다.

## 문서 생성·검증 범위

이 파일은 기준 커밋의 OpenAPI·현재 업무 계약·내부 호출 계약을 합친 자료입니다. API ID, 경로, 요청/성공 응답 스키마, 참조 정의, 커밋과 소스 해시를 대조했습니다. 별도 mock API나 가상의 데이터 행을 실제 연동 결과로 표시하지 않았습니다. 이번 문서 생성 작업에서 운영 API/DB를 호출하지 않았습니다. 기존 격리 검증 기록의 대상 수는 HTTP 118개 / 내부 작업 8개이며 실제 운영 데이터·배포 상태를 보증하지 않습니다.
