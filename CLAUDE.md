# EasyMoneyBook Web — Claude 작업 가이드

> Codex에서 이어받은 프로젝트입니다. Codex 대화 세션 대신, 56개 커밋 이력(2026-07-16 ~ 2026-10-02)과 소스 분석으로 작업 맥락을 정리했습니다.
> 이 파일은 Claude가 이 폴더에서 작업할 때 가장 먼저 읽는 안내서입니다.
> 작업 폴더: `~/Desktop/Claude/easy-moneybook-web` (원본 Codex 폴더 `~/Desktop/CODEX/가계부 홈페이지`는 참고용으로만 둠)

## 프로젝트 한 줄 요약
편한가계부(Android) 백업 Excel(.xlsx)을 업로드해 브라우저에서 거래·자산·연금·순자산을 분석하는 개인 가계부 웹앱.
배포: GitHub Pages (`https://github.com/hopeon0522/easy-moneybook-web`), 현재 버전 **v0.16.1**. 이전 상태 백업: 브랜치 `backup/v0.16.0`, `backup/v0.15.2`, `backup/v0.15.1`, `backup/v0.15.0`, `backup/v0.14.1`, `backup/v0.14.0`, `backup/v0.13.5`, `backup/v0.13.4`, `backup/v0.13.3`, `backup/v0.13.2`, `backup/v0.13.1`, `backup/v0.13.0`, `backup/v0.12.0`, `backup/v0.11.5`, `backup/v0.11.4`, `backup/v0.11.3`, `backup/v0.11.2`, `backup/v0.11.1`, `backup/v0.11.0`, `backup/v0.10.0`, 태그 `backup/v0.9.7-pre-claude`.

## 아키텍처 (중요)
- **실제 운영 경로는 100% 프론트엔드**입니다. 개인 데이터는 브라우저 **IndexedDB**(`easy-moneybook-local` DB / `state` 스토어 / `primary` 키)에만 저장됩니다. (커밋 `7c32470 Store personal data locally in browser`)
- `src/api/client.ts`의 `api` 객체가 백엔드 API처럼 보이지만, 내부적으로 `src/lib/localStore.ts`를 읽고 쓰는 로컬 구현입니다. 네트워크 fetch는 `public/market-benchmarks.json`, `public/korea-net-worth-latest.json` 두 정적 파일뿐입니다.
- `server/`(Express + SQLite)는 **초기 버전의 레거시**입니다. `pnpm dev`로 로컬에서만 같이 뜨며, GitHub Pages에는 배포되지 않습니다. 새 기능은 server가 아닌 `client.ts`/`localStore.ts`에 구현하세요.
- Supabase 연동은 시도 후 되돌렸습니다(`cc91fae` → `2f9a01a` revert). 다시 넣지 마세요.

## 폴더 구조
| 경로 | 역할 |
|---|---|
| `src/App.tsx` | 거의 모든 화면(약 2,600줄). 탭: 대시보드·거래내역·통계·캘린더·자산·연금·자산추정·데이터·설정 |
| `src/api/client.ts` | 데이터 계층(대시보드 집계, 연금, 벤치마크, 백업/복원, Excel 가져오기) |
| `src/lib/localStore.ts` | IndexedDB 스키마(`LocalData`, version 1) 및 로드/저장 |
| `src/lib/excelParser.ts` | 브라우저에서 편한가계부 xlsx 파싱 (exceljs) |
| `src/components/` | AnnualCategoryPanel, PeriodSelect, StatCard, TransactionTable, UploadDropzone |
| `src/utils/` | annualCategories(연간 카테고리 집계), format(금액 포맷) |
| `src/styles.css` | Tailwind + 커스텀 CSS |
| `scripts/update-wealth-benchmark.mjs` | 통계청(mods.go.kr) 가계금융복지조사 순자산 기준 갱신 → `public/korea-net-worth-latest.json` |
| `scripts/update-market-benchmarks.mjs` | FRED·네이버 금융 월말 지수 갱신 → `public/market-benchmarks.json` |
| `.github/workflows/pages.yml` | main push + 매일 06:17 KST(cron `17 21 * * *`) 자동 빌드/배포. 통계·지수 받기 단계는 `continue-on-error`(v0.16.1): 자료처가 막히면 저장소의 지난 JSON으로 배포 |
| `EasyMoneyBook.app` | 로컬 실행용 macOS 런처 (시스템 node/pnpm 사용) |
| `ROLLBACK.md` | 버전별 복구 절차와 백업 위치 |
| `scripts/backup-release.sh` | 배포 전 백업(브랜치 + 번들) 자동화 |
| `scripts/smoke-test.mjs` | 빌드 결과를 크롬으로 열어 모든 탭 오류 검사 (배포 전 자동 실행) |
| `.github/workflows/build-check.yml` | main 외 브랜치 push 시 빌드 + 스모크 테스트만 (배포 안 함) |

## 작업 규칙 (Codex 시절 관행을 그대로 따름)
1. **변경할 때마다 버전 3곳을 함께 올립니다** (patch +1):
   - `package.json` → `"version"`
   - `src/App.tsx` → `const appVersion = 'v0.x.y'`
   - `src/api/client.ts` → `const backupAppVersion = '0.x.y'`
2. **커밋 메시지**: 영어, 명령형, 한 줄 (예: `Add annual category analysis and compact net worth axes`).
3. **배포 흐름**: `main`에 commit → `git push origin main` → GitHub Actions가 자동으로 Pages 배포. 큰 UI 개편은 `codex/ui-redesign-preview`처럼 별도 브랜치에서 작업 후 fast-forward 병합한 전례가 있습니다.
4. **데이터 호환성 유지**: `LocalData.version`과 백업 `formatVersion`은 1로 고정. 스키마를 바꿔야 하면 기존 백업을 읽을 수 있는 마이그레이션을 반드시 함께 작성.
5. **절대 커밋하지 말 것**: `data/`, `uploads/`, `private-export/`, `*.sqlite3`, `.env*` (실제 개인 가계부 데이터). `.gitignore`에 이미 등록됨.
6. force-push, reset 금지 (ROLLBACK.md 원칙).
7. UI 문구는 한국어, 금액은 한국식 단위(만/억) 포맷.

## 제품 방향
사용자가 원하는 것은 **전문성 있는 개인 자산관리 시스템**입니다. 노트북 위주 사용, 모바일도 확인. 첫 화면은 순자산과 자산 구성.
작업 중 모르는 것이 있으면 추측하지 말고 사용자에게 물어보고 진행합니다.

## 자산 분류
`AssetKind`: savings(저축) · investment(투자) · realEstate(부동산, v0.11.3) · card(카드) · checkCard(체크카드) · loan(대출) · other(기타). 부채는 card·loan뿐이고 나머지는 모두 자산으로 합산됩니다. 새 분류를 추가할 때는 `types/domain.ts`, `lib/localStore.ts`의 타입, `App.tsx`의 `assetKindLabels`(순서 = 자산 탭 표시 순서)와 접힘 상태, `utils/insights.ts`의 자산 구성 그룹을 함께 고칩니다.

## 디자인 시스템 (v0.13.0~, 민트)
- 톤: 밝은 쿨그레이 바탕(#F5F7F9) · 흰 카드 · 민트 틸 포인트(#1F9697, 차트 #2BA3A4) · 굵은 고딕 제목(Pretendard 800). 사용자가 '오늘쓸돈' 앱 레퍼런스를 보고 고른 방향입니다(v0.12 테라코타·세리프에서 변경). 레퍼런스를 그대로 베끼지 않고 톤과 요소만 반영합니다.
- 색은 `src/styles.css` 상단의 `--c-*` 토큰(R G B)으로만 관리하고, Tailwind에서는 `accent / income / expense / gain / warn` (+ `-soft`) 클래스로 씁니다. 차트용 hex 팔레트는 `App.tsx`(pieColors 등), `AnnualCategoryPanel.tsx`, `insights.ts`, `SpendingStats.tsx`에 같은 값으로 맞춰 둡니다.
- 의미: income=수입(파랑), expense=지출·손실(코랄 레드), gain=수익·증가·무지출(초록), warn=주의(주황), accent=브랜드/선택 상태(민트).
- Tailwind `zinc`는 차가운 회색 `slate`로 매핑되어 있습니다(tailwind.config.js).
- 글꼴: Pretendard 하나(index.html 비동기 로딩). 제목·큰 숫자는 `--font-display` + 굵기 800. 숫자는 tabular-nums.
- 아이콘 칩: 카드 제목 `TitleIcon`, KPI `kpi-icon`, 요약 카드 `StatCard`, 카테고리 `CategoryIcon`(카테고리 이름 키워드 → lucide 아이콘·색, 표시 전용 규칙). lucide 아이콘 이름은 lucide-react 1.46.0에 있는 것만 씁니다(없는 이름은 빌드 실패).
- 강조(민트 채움) 버튼은 화면당 주요 동작 하나만. 나머지는 테두리 버튼.
- Claude 로고나 이름은 사용하지 않습니다.
- 대시보드 상단은 `src/components/WealthOverview.tsx`, 파생 지표는 `src/utils/insights.ts`, 통계 탭 지표는 `src/components/SpendingStats.tsx`(모두 기존 데이터를 읽기만 하는 표시용 계산).
- 계산/데이터 파일(`src/api/client.ts` 로직, `src/lib/*`, 기존 `src/utils/*`의 계산, `server/*`)은 디자인 작업에서 수정하지 않습니다. 커밋 전에 `git diff --stat`으로 확인하세요.

## 메뉴 구조 (v0.12.0~)
개요(대시보드) · 분석(거래내역·통계·캘린더) · 자산(자산·연금·자산추정) · 관리(데이터·설정). `App.tsx`의 `tabs`, `navGroups`, `mobilePrimaryTabs`. 탭 이름을 바꾸면 `scripts/smoke-test.mjs`의 목록도 함께 고칩니다. 데이터 탭 = 업로드 파일 + 백업/복원 + 통계/시장지수 갱신 + 과거 순자산. v0.15.2부터 왼쪽 메뉴(`data-nav`, 각 항목 아래 상태 한 줄) + 오른쪽 상세(`data-detail`) 두 칸 구조이고, 고른 항목은 `localStorage['emb-data-pane']`에 기억합니다. 상세는 `SettingsForm section="data" dataPane=...`가 해당 블록 하나만 그립니다(`show(key)`). 1023px 이하는 메뉴가 위쪽 가로 스크롤. 설정 탭도 v0.16.0부터 같은 두 칸 구조(메뉴: 이름·부제목 / 순자산 차트 / 연금 차트 / 대시보드 표시, `localStorage['emb-settings-pane']`, `SettingsForm section="settings" settingsPane=...`가 `showS(key)`로 한 블록만 그림. 저장 버튼은 모든 설정을 한 번에 저장).

## 설정 항목
설정은 `settings` 테이블의 key/value 행으로 저장됩니다(백업에 포함). 브라우저 탭 제목은 설정의 `appTitle`(이름)을 따릅니다(v0.14.1). 저장값의 줄바꿈은 그대로 두고 탭에서는 띄어쓰기로 바꿔 표시, `localStorage['emb-tab-title']`에 기억해 index.html이 첫 화면부터 적용. 새 설정을 추가할 때는 `AppSettings` 타입, `client.ts`의 `settingsDefaults`·`settings()`·`updateSettings()`, `App.tsx`의 `SettingsForm`을 함께 고칩니다. 예: `usIndexDollarBasis`, `hideAllocationAmounts`(대시보드 자산 구성 금액 숨기기, v0.11.5), `netWorthChangeYears`/`netWorthChangeMonths`(v0.16.0, 대시보드 '월별 순자산 변화' 요약을 최근 달 vs 직전 N년 M개월 전 달로 비교. 기본 0년 1개월, `normalizeChangePeriod`가 0~50년·0~11개월·최소 1개월로 맞춤. 그 달 기록이 없으면 그 이전 가장 가까운 달, 그것도 없으면 '비교할 수 없어요'. 요약은 차트 기간 버튼과 무관하게 월별 데이터 기준).

## 아이콘
`public/icons/teal/`(v0.13.1 민트, 사파리 캐시 때문에 v0.13.0의 `mint/`에서 이름 변경: favicon.svg·16·32·48 png, apple-touch-icon 180 꽉 찬 정사각형, mask-icon.svg; 이전 테라코타는 `public/icons/warm/`, 네이비는 `public/icons/`)와 `public/favicon.ico`(`?v=8`). 앱 큰 아이콘 원본은 `assets/app-icon/easy-moneybook-icon.svg`. 사파리는 아이콘을 오래 저장하므로 디자인을 바꿀 때는 파일 이름을 바꿉니다.

## 성능 메모 (v0.11.4)
- `client.ts`의 `localData()`는 읽는 중인 작업을 공유해 저장소를 한 번만 읽습니다. `persist()`가 캐시를 갱신합니다.
- 대시보드 계산은 계좌별·월별 합계를 한 번 만들어 재사용합니다. 계산 로직을 고칠 때는 기존 버전과 결과가 같은지 여러 데이터셋으로 비교한 뒤 배포합니다(소수점 금액은 기존 방식으로 계산하는 안전장치 있음).
- exceljs는 업로드 시에만 `import()`로 불러옵니다. 정적 import로 되돌리지 마세요.
- `dist/version.json` + `UpdateNotice`: 새 배포가 있으면 화면 상단에 새로고침 안내가 뜹니다.

## 검증 절차
- 빌드 설정·라이브러리·구조처럼 위험한 변경은 `claude/<주제>` 브랜치에 먼저 push → `Build check` 워크플로 통과 확인 → main에 fast-forward.
- `pages.yml`은 배포 직전에 스모크 테스트를 돌리고, 실패하면 배포하지 않습니다(기존 사이트 유지).
- 클라우드 세션에서는 npm/Actions artifact 다운로드가 막혀 있으므로 실제 vite 빌드 검증은 GitHub Actions에서 합니다. 로컬 미리보기는 esbuild + tailwind CLI로 대신합니다.

## 백업 프로토콜 (매 배포마다 필수)
1. push 전에 현재 GitHub `main`을 `backup/<직전 버전>` 브랜치로 push (`scripts/backup-release.sh <직전 버전>` 또는 `git push origin origin/main:refs/heads/backup/<버전>`). 클라우드 세션에서는 태그 push가 막혀 있어 브랜치를 씁니다.
2. 가능하면 사용자 맥 `~/Desktop/Claude/backups/<버전>/`에 `repository.bundle`과 `SHA256SUMS`를 남깁니다.
3. `ROLLBACK.md`에 해당 버전의 되돌리기 방법을 추가합니다.
4. 사용자 가계부 데이터는 브라우저 IndexedDB에만 있으므로, 큰 변경 전에는 데이터 탭 → 전체 데이터 백업을 안내합니다.

## 실행/빌드
```bash
pnpm install --frozen-lockfile
pnpm dev                 # 프론트 5173 + 레거시 서버 4000
pnpm exec vite build     # Pages와 동일한 빌드 (결과: dist/)
pnpm build               # tsc 타입체크 + 빌드
```
Node 22 + pnpm 11을 사용합니다.

## 최근 작업 흐름 (마지막 Codex 세션 맥락)
- v0.9.1~0.9.7 (2026-10-01~02): 대시보드에 최근 12개월 현금흐름 표 + 월별 순자산 → 연간 카테고리 분석 패널(`AnnualCategoryPanel`) 추가 → 연/월 선택기(`PeriodSelect`) 통일 → 막대 퍼센트 위치·숫자 셀 폭 미세 조정.
- 그 이전 주요 기능: 순자산 추정 시뮬레이터(자산추정 탭, 시나리오 표), 통계청 순자산 상위 분위 비교, 연금저축/퇴직연금 수기 원장 및 벤치마크(KOSPI·S&P 등) 비교, 단일 파일 백업/복원, iPhone 파일 선택 지원.

## 화면 메모 (v0.13)
- 거래내역: 왼쪽 필터 패널(검색·기간·구분·정렬·계좌·분류). 분류 목록은 지출 분류 / 수입 분류 / 자산(이체 계좌, 이름이 자산과 같은 분류를 자산 탭 순서로, 자산 분류 배지 표시) / 기타 이체로 나뉨(v0.13.1). 구분은 `api.transactions`의 `type` 파라미터. 모바일은 '필터' 버튼으로 접힘.
- 캘린더: 날짜를 누르면 오른쪽(모바일은 아래) 상세 패널. 선택 없으면 오늘 → 거래 있는 마지막 날.
- 통계(구 카테고리): 월간 보기에 KPI·지출 흐름(누적/일별, 전월 점선)·지출 히트맵(하루 평균 대비 0/0.5/1/1.5배)·요일 패턴, 그 아래 카테고리별 분석. 연간 보기는 기존 `AnnualCategoryPanel`.

## 자산 편집 (v0.15.0~)
- 사용자가 A안(민트 + 옆 패널)을 골랐고, UI/UX Pro Max 스킬에서는 스타일(다크·유리·파랑)이 아니라 폼 규칙만 가져왔습니다: 항상 보이는 라벨, 도움말, 44px 터치 영역, 한 번 저장, 칸 옆 오류/결과 메시지.
- 편집 모드: 각 그룹은 선택 목록(`asset-edit-list`, 끌어서 순서 변경 — 그룹이 쓰던 sortOrder 값을 재배치), 넓은 화면은 오른쪽 고정 패널(`asset-editor-dock`), 1023px 이하는 선택한 줄 바로 아래에 같은 패널(`useMediaQuery`).
- `AssetEditor`: 분류 칩, 체크카드면 연결 계좌, 초기 금액(쉼표 입력 + `formatKoreanMoney` 미리보기, '-' 허용), 계산 포함·목록 숨기기 스위치(`isHidden`의 반대가 '계산 포함'), 위로/아래로, 취소/저장. 저장 안 한 변경이 있으면 다른 계좌·편집 완료·닫기 때 확인 창. 저장 호출은 기존 `api.updateAsset` 그대로.
- v0.15.1에서 같은 규칙을 다른 입력 화면에 적용:
  - 연금저축·퇴직연금 월별 편집: 줄마다 저장 → `useLedgerDrafts`로 바꾼 달만 모아 `LedgerSaveBar`의 "변경 N건 저장" 한 번(달 순서대로 기존 `api.updatePensionMonth`/`updateRetirementMonth` 호출, 중간 실패 시 저장된 달까지만 반영하고 칸 옆 메시지). 바꾼 칸은 민트 표시 + `LedgerAmountInput`이 만/억·원래값 미리보기. 1023px 이하에서는 표가 달별 카드(`td[data-label]`). 편집 완료 시 저장 안 한 변경 확인. 자동값 복원·삭제는 확인 후 즉시.
  - 입력 폼 공용 클래스: `form-row`/`form-field`(보이는 라벨 + 아래 도움말·만/억 미리보기)/`form-submit`/`form-message`(팝업 대신 칸 아래 오류·완료). 퇴직연금 추가, 데이터 탭 과거 순자산 입력(쉼표 입력·`parseAmountInput`, 년 4자리·월 1~12 확인, 삭제 확인)에 사용.
  - 버튼: 검정 버튼 제거. 데이터 탭 주요 동작은 '전체 데이터 백업'(민트), 나머지는 `btn-outline`.
  - 설정 탭 체크박스 → `asset-switch` 스위치, 저장 후 '저장했어요' 메시지.
- 클라우드 세션 검증 팁: 맥 VM(device_bash)은 npm 레지스트리에 접근되므로 `$HOME/twbuild`에 소스를 풀고 `npx pnpm@11 install` → `tsc --noEmit` → `vite build`로 실제 타입체크·빌드를 할 수 있습니다(커넥트 폴더 밖, 끝나면 임시 파일 삭제).

## KPI 카드 (v0.14.0~, Tremor 스타일)
- 사용자가 GitHub 대시보드 스킨 중 Tremor 느낌을 골랐습니다. 카드 = 라벨 + 변화 배지(오른쪽 위) + 큰 숫자 + 설명 + 작은 추이(스파크라인/미니 막대/진행 막대).
- 부품은 `src/components/KpiParts.tsx`(`DeltaBadge`, `Sparkline`, `MiniBars`, `ProgressMeter`). 배지 색은 '좋은 방향'이면 초록, 나쁘면 빨강(지출·부채는 줄면 초록), 화살표는 값의 방향.
- 대시보드 KPI 4개: 저축률(전월 대비 %p + 12개월 선), 월평균 지출(이번 달 vs 평균 % + 12개월 막대), 비상자금(권장 6개월 대비 진행 막대), 부채비율(12개월 전 대비 %p + 선). 최근 월 수입·지출·순수익 카드: 전월 대비 % + 12개월 막대. 모두 `monthlyCashflow`·`debtRatioLine`을 읽기만 하는 표시용 계산(`WealthOverview.tsx`의 `kpiTrends`, App의 monthly-summary).

## 차트 규칙 (v0.13.2~)
- 툴팁은 모두 `src/components/ChartTip.tsx`(`ChartTip`, 여러 시리즈는 `SeriesTooltip`)로 같은 모양을 씁니다. 새 차트도 recharts 기본 툴팁 대신 이것을 쓰세요.
- 선은 `type="linear"`(누적 지출은 `stepAfter`), 점은 찍지 않습니다(v0.13.3에서 최근 달 점도 제거 — 선택된 것처럼 보여서). 마우스를 올린 점(activeDot)만 표시.
- 축 눈금 글씨색은 CSS(`.recharts-cartesian-axis-tick-value`)가 토큰 색으로 덮어써 다크 모드에서도 맞습니다. 금액 축은 `formatAxisMoney`(5.25억, 1,000만).
- 설정의 Y축 간격으로 눈금이 4개 미만이면 `densifyTicks`가 중간 눈금을 넣습니다(설정값은 그대로).
- 통계 탭 카테고리 차트는 가운데에 합계(마우스를 올리면 그 분류)를 보여주는 도넛입니다.
- 순자산 차트(월간)에 기간 버튼 1년·3년·전체 + 기간 증감 요약(v0.13.4). 기간을 줄이면 X축 눈금을 3·6개월로 촘촘하게(`gridMonthTicksFrom`). 연별 요약 표 등 다른 계산은 전체 데이터 그대로.
- 연금 차트 색(v0.13.5): 총액 민트 `pensionTotalColor`(#1F9697, 면 채움) · 납입금 회색 점선 `pensionPrincipalColor`(#94A3B8, 원금 기준선) · 수익률 주황 `pensionReturnColor`(#F0A23B, 옅게, 오른쪽 축 — 순자산 차트의 부채율과 같은 규칙). 지수 비교: 연금 TWR 민트 실선, 코스피 파랑·나스닥100 보라·S&P500 주황 점선.
- 대시보드 '월별 수입/지출'은 `monthlyCashflow`(최근 12개월, 표와 같은 값) 막대 + 순수익 선. 통계 탭 연간 보기 '분류별 월별 금액' 위에 상위 5개 분류 + 그 외 누적 막대.

## 다음 후보
App.tsx 탭별 분리 · 거래내역 Virtual Scroll · 날짜/금액 범위 필터 · 예산 CRUD/초과 알림 · xlsx/csv Export · PWA/오프라인 · 차트 lazy loading(현재 JS 번들 약 1.6MB) · App.tsx 분리 리팩터링
