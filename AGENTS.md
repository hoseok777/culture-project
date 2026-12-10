<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# 언어

모든 대화는 한글로 한다. 답변, 질문, 커밋 메시지, PR 문안까지 해당된다.

경로, 명령어, 식별자, 라이브러리 이름, 로그 인용은 원문을 유지한다.

# 브라우저 검증

- 실행 중인 앱의 런타임 검증은 `next-dev-loop` 스킬(`/_next/mcp` + `agent-browser`)로 한다. 브라우저 확인을 요구하는 다른 스킬(`implement`, `build-prototype` 등)도 같은 도구를 쓴다.
- `agent-browser`를 세션에서 처음 쓰기 전에 `agent-browser skills get core`를 실행해 설치된 버전의 사용법을 읽고 따른다.
- Playwright(`e2e/*.spec.ts`, `bun run test:e2e`)는 반복 실행할 E2E 테스트 코드 전용이다. 런타임 검증을 Playwright 스크립트로 대신하지 않는다.

<!-- BEGIN:seoul-culture-api-context -->

# 서울시 문화행사 정보 OpenAPI

- 행사 데이터는 서울 열린데이터광장의 「서울시 문화행사 정보」(`culturalEventInfo`) OpenAPI에서 가져온다.
- 이 API를 호출하거나 응답 필드를 다루는 작업을 시작할 때 공식 데이터셋 페이지 https://data.seoul.go.kr/dataList/OA-15486/S/1/datasetView.do 의 현재 명세(요청 인자, 출력 필드, 호출 제한)를 직접 확인하고, 이 저장소에 이미 쓰인 호출 방식과 맞춰 본다. 페이지 내용을 저장소에 복사해 두지 않는다.
- 공식 에이전트 스킬이나 `llms.txt`는 없다(2026-12-10 확인). 인증키는 커밋하지 않는다.

<!-- END:seoul-culture-api-context -->

<!-- BEGIN:kobis-openapi-context -->
# 영화진흥위원회 KOBIS 오픈API

- 현재 상영작 데이터는 영화진흥위원회 KOBIS 오픈API(일별 박스오피스, 영화 상세정보, 공통코드)에서 가져온다.
- 이 API를 호출하거나 응답 필드를 다루는 작업을 시작할 때 공식 제공서비스 페이지 https://www.kobis.or.kr/kobisopenapi/homepg/apiservice/searchServiceInfo.do 의 현재 명세(요청 변수, 응답 필드, 지역 코드)를 직접 확인하고, 이 저장소에 이미 쓰인 호출 방식과 맞춰 본다. 페이지 내용을 저장소에 복사해 두지 않는다.
- 공식 에이전트 스킬이나 `llms.txt`는 없다(2026-12-10 확인). 인증키는 서울시 키와 별도이며 커밋하지 않는다.
<!-- END:kobis-openapi-context -->

# 한국영상자료원 KMDb 오픈API

- 현재 상영작 포스터는 한국영상자료원 KMDb 오픈API(영화 상세정보, `search_json2.jsp`, `collection=kmdb_new2`)에서 가져온다.
- 이 API를 호출하거나 응답 필드를 다루는 작업을 시작할 때 공식 명세 페이지 https://www.kmdb.or.kr/info/api/apiDetail/6 의 현재 내용(요청 변수, 응답 필드, 외부 코드, 이용 조건)을 직접 확인하고, 이 저장소에 이미 쓰인 호출 방식과 맞춰 본다. 페이지 내용을 저장소에 복사해 두지 않는다.
- 공식 에이전트 스킬이나 `llms.txt`는 없다(2026-12-10 확인). 인증키는 서울시, KOBIS 키와 별도이며 커밋하지 않는다.
