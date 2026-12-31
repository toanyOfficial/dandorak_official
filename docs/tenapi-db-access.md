# 공식 웹사이트의 tenAPI 메뉴 연동

브라우저의 `GET /api/menu`는 [웹 서버](../server.js)가 처리한다. [메뉴 클라이언트](../lib/menu.js)는 tenAPI의 `POST /v1/menu/query`만 호출한다. 웹 서버의 DB 연결, 표본 CLI, 연결 점검 경로와 CLI는 폐기했다. 일반 `GET /api/health`는 그대로 제공한다.

## 배포 설정

1. 같은 호스트에서 tenAPI를 실행하고 웹 서버에 `TEN_API_URL=http://127.0.0.1:3900`을 설정한다. 클라이언트는 HTTP 루프백 주소 127.0.0.1만 허용하며 리다이렉트를 따르지 않는다.
2. 웹 서버의 `TEN_API_TOKEN`에 tenAPI의 메뉴 전용 `MENU_TOKEN`과 같은 비밀값을 설정한다. 값에 Bearer 접두사를 넣지 않는다. 기존 웹 서버의 DB 자격 증명을 제거한다.
3. 변경된 의존성을 설치하고 웹 서버를 재시작한다. `/menu`에서 필터와 정렬을 확인한다. 웹 상태 점검만으로는 메뉴 연동 성공을 확인할 수 없다.

## 호환 규칙

- [API 명세](https://github.com/toanyOfficial/tenAPI/blob/d887504/docs/dandorak_official-api.md)와 [OpenAPI 1.1](https://github.com/toanyOfficial/tenAPI/blob/d887504/docs/dandorak_official.openapi.yaml)을 따른다.
- 시작 시 수집한 1~2147483647 범위의 고유 이미지 ID와 정규화된 네 가지 필터를 전송한다. 이미지 변경 후에는 재시작해야 한다. 디렉터리 읽기 실패 시 빈 배열을 전송한다. 브라우저가 보낸 이미지 ID는 무시한다.
- 가격은 정수로 price와 item_price 양쪽에 넣고 카테고리 이름, 비고, 최저가는 categoryId로 복원한다. 행 순서와 중복을 유지한다. tenAPI는 음수 가격을 집계에서 제외한다.
- 설정 누락, 내부 호출 실패, 10초 제한 초과, 잘못된 응답은 HTTP 500과 `{"ok":false,"message":"Menu query failed"}`로 처리한다. 브라우저에 내부 오류나 토큰을 보내지 않는다.
- Node.js 24에서 `npm test`로 로컬 HTTP 대역을 사용한 호환성 테스트와 기존 회귀 테스트를 실행한다.

---

## 이관 전 DB 접근 기록

> 아래 내용은 커밋 `4e6a1e8` 당시의 조회 규칙과 호출 경로를 비교용으로 보존한 것이다. 현재 웹 서버의 실행 방법과 설정은 위 내용을 따른다.

현재 저장소에서 MySQL에 직접 접근하는 기능은 공개 메뉴 조회, 진단용 메뉴 표본 조회, 연결 점검 세 가지다. 아래 HTTP 경로와 CLI는 현재 호출처다. tenAPI의 경로, 인증, 서비스 간 요청 형식은 아직 정해지지 않았다.

| 기능 | 현재 호출 경로 | 구현 | 요청당 DB 작업 |
| --- | --- | --- | --- |
| M01 공개 메뉴 | [public/menu.js](https://github.com/toanyOfficial/dandorak_official/blob/4e6a1e8/public/menu.js) → [server.js](https://github.com/toanyOfficial/dandorak_official/blob/4e6a1e8/server.js) `GET /api/menu` | [getPublicMenu](https://github.com/toanyOfficial/dandorak_official/blob/4e6a1e8/lib/menu.js) | SELECT 2회 + 구성품이 있으면 1회 |
| M02 진단 표본 | `npm run menu:query` → [scripts/menu-query.js](https://github.com/toanyOfficial/dandorak_official/blob/4e6a1e8/scripts/menu-query.js) | [getMenuSample](https://github.com/toanyOfficial/dandorak_official/blob/4e6a1e8/lib/menu.js) | SELECT 1회 |
| H01 연결 점검 | `GET /api/db-health`, `npm run db:health` → [scripts/db-health.js](https://github.com/toanyOfficial/dandorak_official/blob/4e6a1e8/scripts/db-health.js) | [checkDatabaseConnection](https://github.com/toanyOfficial/dandorak_official/blob/4e6a1e8/lib/db.js) | 연결 대여 후 ping 1회 |

쓰기, 삭제, DDL, 명시적 트랜잭션은 없다. M01의 각 쿼리는 풀에서 개별 실행하므로 같은 시점의 스냅샷을 보장하지 않는다. 정적 파일, 일반 `/api/health`, 외부 FAQ 알림 등 DB에 직접 접근하지 않는 처리는 제외했다.

## 공통 데이터와 연결

| 테이블 | 읽는 열 | 사용 방식 |
| --- | --- | --- |
| `dandorak_category` (c) | id, name, remark | 카테고리 정보. 조회 범위는 ID 1~9 |
| `dandorak_item_position` (ip) | category_id, item_id | `ip.category_id = c.id`, `ip.item_id = i.id`로 연결 |
| `dandorak_item` (i) | id, name, long_name, main_dish, price, included_item_set | 상품 정보 및 구성품 이름 |

- 가격 비교와 집계에는 `CAST(REPLACE(i.price, ',', '') AS UNSIGNED)`를 사용한다. 응답의 `price`는 원본 값이다. ID·가격 조건은 매개변수로 바인딩한다.
- [lib/db.js](https://github.com/toanyOfficial/dandorak_official/blob/4e6a1e8/lib/db.js)의 `getPool()`은 DB_HOST, DB_USER, DB_PASSWORD, DB_PORT, DB_NAME을 검사하고 mysql2/promise 풀을 프로세스별로 지연 생성한다. 최대 연결 10개, 대기 허용, 대기열 제한 없음.
- 저장소에 테이블 DDL이 없다. 아래 필드는 SELECT 결과와 코드의 변환 기준이다. 원본 열의 타입, NULL 허용 여부, 큰 정수의 직렬화는 실제 MySQL에서 확인해야 한다.

## M01 공개 메뉴 조회

### 입력

| 입력 | 현재 값과 범위 |
| --- | --- |
| `imageIds` | 서버 시작 시 `public/assets/images/goods`에서 숫자 파일명을 가진 PNG/JPG/JPEG/WebP의 ID를 수집한 숫자 배열. HTTP 요청자가 지정하지 않는다. 읽기 실패 또는 빈 배열이면 공개 상품 0건 |
| `categories` | 쉼표로 구분한 문자열 또는 반복 파라미터 배열에서 1~9 정수만 중복 제거. 빈 배열이면 전체 범위 |
| `minPrice`, `maxPrice` | 기본값 9000, 50000. 유한 숫자로 변환 후 반올림해 9000~100000으로 제한한다. 두 값이 역순이면 교환하며 양 끝을 포함한다 |
| `sort` | category(기본), price_asc, price_desc. 허용 목록 밖이면 기본값 |

### DB 작업 순서

1. **카테고리 및 가격 범위**. c에서 ip, i 순으로 LEFT JOIN한다. 이미지 조건은 i의 조인에만 적용한다. 선택 카테고리와 요청 가격 범위에 관계없이 1~9에 존재하는 카테고리를 ID 오름차순으로 반환한다. 공개 상품이 없으면 최저가와 최고가가 모두 NULL이다.
2. **상품 목록**. ip, c, i를 INNER JOIN한다. 이미지 ID, 카테고리 범위, 선택 카테고리, 가격 범위를 적용한다. 별도 집계 서브쿼리에서 요청 가격 필터 적용 전의 카테고리별 공개 상품 최저가를 구해 조인한다. 배치 행 단위로 반환하며 페이지 제한과 DISTINCT는 없다.
3. **구성품 이름**. `included_item_set`의 배열 또는 JSON 배열 문자열에서 각 원소의 id 또는 원소 자체를 양의 정수로 변환한다. 잘못된 JSON과 비배열은 빈 목록으로 처리한다. 전체 고유 ID가 있으면 i에서 id, name을 IN 조건으로 한 번에 조회한다. **구성품에는 이미지·카테고리·가격 조건이 없다.** 상품별로 첫 등장 순서를 유지하고 중복, 미조회, 이름이 비어 있는 항목을 제외한다.

| sort | 우선순위가 높은 순서 |
| --- | --- |
| category | 카테고리 7 → 나머지 → 9, 카테고리 최저가 ↑, 카테고리 ID ↑, 상품 ID ↑ |
| price_asc | 카테고리 최저가 ↑, 카테고리 ID ↑, 상품 가격 ↑, 상품 ID ↑ |
| price_desc | 카테고리 최저가 ↓, 카테고리 ID ↑, 상품 가격 ↓, 상품 ID ↑ |

### 결과

HTTP 200에서 `{ ok: true, filters, categories, items }`를 반환한다. filters에는 정규화한 categories, minPrice, maxPrice, sort가 들어간다. 조회 결과가 없으면 해당 배열은 비어 있다.

| 필드 | 값의 출처 |
| --- | --- |
| categories[] | c.id, c.name, c.remark와 숫자 가격의 min_price, max_price |
| items[].id, category_id, category_name, category_remark | i.id, ip.category_id, c.name, c.remark |
| items[].short_name, long_name, main_dish, price | i.name, i.long_name, i.main_dish, i.price |
| items[].item_price, category_min_price | 변환한 숫자 가격과 해당 카테고리 공개 상품 최저가 |
| items[].included_items | `[{ id, name }]`. 원본 included_item_set은 응답에서 제외 |

## M02 진단용 메뉴 표본

입력 인자 없이 ip, c, i를 INNER JOIN한다. 카테고리 1~9, 숫자 가격 9000~50000 양 끝을 포함하고 카테고리 ID, 상품 ID 오름차순 최대 20행을 읽는다. 이미지 조건, 구성품 조회, 최저가 집계가 없다.

성공 시 표준 출력은 `{ ok: true, count, sample }`이다. count는 반환 행 수이며 sample의 각 행은 M01과 같은 출처의 category_id, category_name, short_name, long_name, main_dish, price 여섯 필드만 갖는다.

## H01 연결 점검

입력 없이 풀에서 연결을 빌려 ping하고 성공과 실패 모두 finally에서 연결을 반환한다. 성공 시 HTTP 200 또는 CLI 표준 출력으로 `{ ok: true }`를 반환한다. 테이블 조회 권한과 스키마는 검사하지 않는다.

## 실패 처리

HTTP는 500, CLI는 표준 오류 출력과 종료 코드 1을 사용한다. 공통 형식은 `{ ok: false, message }`이다. M01은 중간에 실패해도 부분 결과를 반환하지 않는다.

| 조건 | message | 추가 정보 |
| --- | --- | --- |
| 필수 DB 환경 변수 누락 | DB environment variables are missing | 없음 |
| H01 연결 또는 ping 실패 | DB connection failed | 없음 |
| M01, M02의 기타 오류 | Menu query failed | M01은 MENU_API_DEBUG=true 또는 NODE_ENV가 production이 아닐 때, M02는 항상 error 객체 포함 |

error에는 가능한 경우 code, errno, sqlState, sqlMessage가 담긴다. sqlMessage가 없으면 예외 메시지를 사용한다.

## 정리 결과와 이관 시 확인 사항

- 서버와 CLI의 SQL을 lib/menu.js로 모으고 공통 열, 조인, 가격 변환, 범위 조건을 공유한다. 구성품 ID는 상품별로 한 번만 파싱한다. 환경 변수 검사는 lib/db.js 내부로 한정했다.
- 저장소의 HTTP 라우트와 package.json 실행 경로를 추적한 결과 삭제할 미사용 쿼리는 없었다. 외부 호출 빈도는 확인하지 않았다. M02는 이미지가 없는 상품을 포함하므로 공개 조회와 분리했다.
- tenAPI 이관 전 공개 이미지 ID의 관리 주체와 갱신 방법을 정해야 한다. 현재 목록은 웹 서버의 로컬 파일에 의존한다. 신뢰할 수 있는 서버가 이 조건을 관리해야 공개 범위가 유지된다.
- DB 직접 접근을 tenAPI로 한정하려면 웹 서버와 두 CLI 모두 전환해야 한다. M02는 운영용으로 접근을 제한하고 H01은 tenAPI에서 DB까지의 연결을 확인하도록 설계한다. 외부 응답에 SQL 오류 세부 정보가 노출되지 않도록 검토한다.
- [메뉴 회귀 테스트](https://github.com/toanyOfficial/dandorak_official/blob/4e6a1e8/scripts/menu.test.mjs)는 Node.js 24에서 `node --test scripts/*.test.mjs`로 실행한다. 메모리 SQLite로 조인, 필터, 정렬, 구성품과 표본을 검사한다. MySQL 고유의 UNSIGNED 변환, 연결 및 실제 데이터 검증은 별도로 필요하다.
