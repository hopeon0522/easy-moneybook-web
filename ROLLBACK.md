# UI preview and v0.8.1 recovery

Baseline commit: `3db0ae61c03435d634a959e7f7a2537142a7bc55`.

Backup directory: `/Users/sangbin_park/Documents/가계부 홈페이지-backups/v0.8.1`.

- `repository.bundle`: complete Git history, verified with `git bundle verify` and a fresh clone.
- `workspace.tar.gz`: original working folder including built files and local files, excluding Git internals, node_modules and pnpm cache.
- SHA256 repository.bundle: `0521a6f17d6b5d98ece401aa756d3337aee8a46c4e644b154e7fc52da80c13db`
- SHA256 workspace.tar.gz: `900f47da70b82329b9d2fc72bcccce4d1e63cc660b0975aecf37e1f9b904119c`

Restore into a new empty folder with `git clone <backup-directory>/repository.bundle <new-folder>` and check out the baseline commit. Install packages with `pnpm install --frozen-lockfile`, then run `pnpm build`. The built site is in `dist`.

To restore the public site later, create a new commit with the baseline tree and deploy it. Preserve newer history; do not force-push or reset a working tree containing user changes.

Browser IndexedDB data is separate from these filesystem backups. Before deploying or testing imports with real data, use Settings > full data backup in the browser containing the current records. Keep that dedicated backup locally. This UI revision does not change the API client, parser, storage schema or calculation utilities.

Version 0.9.0 uses the same IndexedDB database, store and key as 0.8.1. LocalData.version and backup formatVersion remain 1. Backup appVersion is informational only; both versions can read this format. No data migration is required. Localhost previews use a separate origin and do not automatically contain GitHub Pages data.

# v0.10.0 design refresh (Claude) recovery

Baseline commit: `911f992cda4238fdd3a3faa6c78f268e553c773e` (v0.9.7), tagged `backup/v0.9.7-pre-claude`.

v0.10.0 changes styling only: a design layer appended to the end of `src/styles.css` plus the three version strings. The API client, parser, storage schema and calculation utilities are unchanged, and the IndexedDB data and backup format (formatVersion 1) are the same as v0.9.7, so no data migration is needed.

Backups in `~/Desktop/Claude/backups/v0.9.7-before-claude-redesign/`:

- `repository.bundle`: complete Git history (all branches + backup tag), verified with `git bundle verify`.
- `source-v0.9.7.tar.gz`: source tree of commit 911f992.
- `SHA256SUMS`: checksums for both files.

Rollback options, from lightest to heaviest:

1. Design only: delete the block starting with `v0.10 Design refresh (Claude)` at the end of `src/styles.css`, then commit and push.
2. Full revert of the release: `git revert <v0.10.0 commit>` then `git push origin main`. This keeps history; do not force-push.
3. Disaster recovery: `git clone ~/Desktop/Claude/backups/v0.9.7-before-claude-redesign/repository.bundle restored && cd restored && git checkout backup/v0.9.7-pre-claude`.

Personal data: before testing any release, use Settings > full data backup in the browser and keep the JSON locally. GitHub and these file backups do not contain browser data.

# v0.11.0 wealth-dashboard redesign (Claude) recovery

Pre-release state: v0.10.0 (`5d21d81`), saved on GitHub as branch `backup/v0.10.0`.

v0.11.0 changes presentation only: new navy/slate design tokens (`src/styles.css`, `tailwind.config.js`), new dashboard components (`src/components/WealthOverview.tsx`, display-only metrics in `src/utils/insights.ts`), restyled table/upload/stat components, Pretendard font, and a new app icon. `src/api`, `src/lib`, existing `src/utils` files, `src/types` and `server` are unchanged. Data and backup format are identical (formatVersion 1); no migration.

Rollback options:

1. Revert this release only: `git revert <v0.11.0 commit>` then `git push origin main`.
2. Restore v0.10.0 exactly: `git checkout backup/v0.10.0 -- . && git commit -m "Restore v0.10.0" && git push origin main`.
3. Disaster recovery: clone from a bundle in `~/Desktop/Claude/backups/<version>/repository.bundle`.

From now on every release follows the backup protocol in `CLAUDE.md` (GitHub `backup/<previous version>` branch before pushing, plus a local bundle).

# v0.11.1 asset tab view/edit modes

Pre-release state: v0.11.0 (`2d3c7a7`), saved as branch `backup/v0.11.0`. UI-only change in the asset tab (summary strip, read-only list with shares, explicit edit mode). Asset save/move calls are unchanged. Revert with `git revert <v0.11.1 commit>`.

# v0.11.2 vendor bundle split + deploy smoke test

Pre-release state: v0.11.1 (`40225c1`), saved as branch `backup/v0.11.1`. Changes only build configuration (`vite.config.ts` manualChunks: vendor-react / vendor-excel / vendor) and CI (`.github/workflows/build-check.yml`, smoke test step in `pages.yml`, `scripts/smoke-test.mjs`). Application code is unchanged.

The Pages workflow now opens the built site in Chrome with sample data and clicks every tab before deploying; if anything throws, the deploy is skipped and the previous site stays live.

Rollback: `git revert <v0.11.2 commit>` (or restore `vite.config.ts` from `backup/v0.11.1`) and push.

# v0.11.3 real estate asset kind

Pre-release state: v0.11.2 (`e5ffc65`), saved as branch `backup/v0.11.2`. Adds `realEstate` ('부동산') to `AssetKind` (types, localStore row type, labels, dashboard allocation). No calculation code changed: net worth already treats every kind except card/loan as an asset. Stored data and backup formatVersion stay 1; existing data needs no migration.

Caution before reverting: if any asset was saved with kind `realEstate`, change it to another kind in the asset tab first, because older versions do not list that kind (its value would still count as an asset but it would not appear under a group).

# v0.11.4 faster dashboard, lazy Excel library, update notice

Pre-release state: v0.11.3 (`36513d5`), saved as branch `backup/v0.11.3`.

- `src/api/client.ts`: storage is read once even when many screens ask at the same time; dashboard totals, net worth line and debt ratio line are computed from per-account monthly totals instead of rescanning every transaction for every month and account. When any amount has decimals the debt ratio falls back to the original per-month scan so results stay bit-identical. Verified identical output for every read API on 8 datasets (small, real estate, 5-year 8,820 transactions, 3 random edge-case sets with hidden/archived/unknown accounts and blank dates, decimal amounts, empty). 5-year dataset: 680 ms → 92 ms, storage reads 22 → 1.
- Excel parser (exceljs, ~57% of the old startup JS) is loaded only when uploading. CI fails if `vendor-excel` is referenced from `index.html`.
- `vite.config.ts` writes `dist/version.json`; `UpdateNotice` compares it with the running version and offers a cache-busting reload.
- Net worth card shows a loading placeholder instead of ₩0.

Rollback: `git revert <v0.11.4 commit>` and push, or restore `src/api/client.ts` from `backup/v0.11.3` if only the calculation change needs undoing.

# v0.11.5 hide allocation amounts setting + crisp favicons

Pre-release state: v0.11.4 (`2b4e9ef`), saved as branch `backup/v0.11.4`.
- New setting key `hideAllocationAmounts` ('true'/'false' row in `settings`, same pattern as `usIndexDollarBasis`); missing key means false, so older backups load unchanged. When on, the dashboard allocation card shows shares only.
- Favicons redrawn as pixel-aligned bars (`public/icons/*`), new file names so Safari refetches, plus 180px full-bleed apple-touch-icon and Safari mask icon.
Rollback: `git revert <v0.11.5 commit>` and push. An extra `hideAllocationAmounts` settings row left in data is ignored by older versions.

# v0.12.0 Claude-style redesign and menu restructure

Pre-release state: v0.11.5 (`9a6d971`), saved as branch `backup/v0.11.5`.
- Warm palette (ivory canvas, terracotta accent, warm grays via Tailwind `stone`), serif headings (Noto Serif KR, loaded asynchronously along with Pretendard), light sidebar, warm chart colors, terracotta icons under `public/icons/warm/`.
- Navigation grouped into 개요 / 분석 / 자산 / 관리. Tabs renamed: 연금저축 → 연금, 백업 → 데이터. The 데이터 tab holds uploaded files, full backup/restore, household statistics, market data and manual net worth (moved out of 설정); 설정 keeps display settings only (`SettingsForm` takes `section`).
- Pension tables have view/edit modes; save buttons appear only on changed rows. Transactions get a one-row toolbar and a count/income/expense summary. Category list shows share bars. Projection table hides empty percentile lines when statistics are not loaded.
- No calculation or storage code changed (`src/api`, `src/lib`, existing utils, types: version string only). All `api.*` calls in `App.tsx` are identical to v0.11.5.
Rollback: `git revert <v0.12.0 commit>` and push, or `git checkout backup/v0.11.5 -- . && git commit` and push.

# v0.13.0 mint redesign + 통계 tab

Pre-release state: v0.12.0 (`94d29b8`), saved as branch `backup/v0.12.0`.
- Mint teal palette (cool gray canvas, white cards, teal accent; Tailwind `zinc` → `slate`), bold Pretendard headings (Noto Serif KR no longer loaded), mint pill for the active menu, icon chips on card titles, KPI and summary cards. Chart palettes updated in `App.tsx`, `AnnualCategoryPanel.tsx`, `insights.ts` (color constants only). Teal icons in `public/icons/mint/` (`favicon.ico?v=7`); terracotta icons stay in `public/icons/warm/`.
- Category icon chips chosen by keyword (`src/components/CategoryIcon.tsx`, display only). Dashboard category pie replaced by a stacked bar + icon list (`CategoryBreakdown`).
- 거래내역: left filter panel (search, period, 구분 지출/수입/이체 via the existing `type` query param, sort, account, category list with counts). On phones the panel folds behind a 필터 button.
- 캘린더: month stepper, compact amounts, click a day to see its transactions in a side panel.
- 카테고리 tab renamed 통계 (smoke test updated). Monthly view adds total spend, change vs. the same days of last month, daily average, no-spend days, cumulative/daily spending chart vs. last month, spending heatmap (relative to the month's daily average) and weekday pattern. It reads last month's expenses with one extra read-only `api.transactions` call; no calculation or storage code changed (`src/api/client.ts` version string only).
Rollback: `git revert <v0.13.0 commit>` and push, or `git checkout backup/v0.12.0 -- . && git commit` and push.

# v0.13.1 transaction category sections + favicon cache refresh

Pre-release state: v0.13.0 (`1317096`), saved as branch `backup/v0.13.0`.
- 거래내역 filter panel splits the list into 지출 분류 / 수입 분류 / 자산 (이체 계좌) / 기타 이체. A category whose name matches an account is shown under 자산, ordered like the 자산 tab (kind order, then sortOrder) with the kind label (저축, 부동산 …). Display only; the filter still sends the same `category` value.
- Mint icons moved from `public/icons/mint/` to `public/icons/teal/` and `favicon.ico?v=8` so browsers that cached the old icon fetch it again.
Rollback: `git revert <v0.13.1 commit>` and push.

# v0.13.2 chart polish

Pre-release state: v0.13.1 (`10f993d`), saved as branch `backup/v0.13.1`.
- One tooltip style for every chart (`src/components/ChartTip.tsx`); the default recharts tooltip is no longer used.
- Net worth, pension and benchmark lines are straight segments without per-month dots (only the latest point is marked); cumulative spending is a step line.
- Axis labels use `formatAxisMoney` (e.g. 5.25억, 1,000만) and follow the theme colour in dark mode. When the Y grid interval from settings yields fewer than 4 ticks, midpoints are added (`densifyTicks`); the setting itself is unchanged.
- 통계 tab category pie is a donut with the total (or hovered category) in the centre; the list next to it drops its stacked bar.
- No calculation or storage code changed (`src/api/client.ts` version string only).
Rollback: `git revert <v0.13.2 commit>` and push.

# v0.13.3 remove latest-point marker

Pre-release state: v0.13.2 (`3051a6e`), saved as branch `backup/v0.13.2`.
- Charts no longer draw a dot on the latest month (it looked like a selected point); dots appear only on hover. Display only.
Rollback: `git revert <v0.13.3 commit>` and push.

# v0.13.4 net worth range, 12-month cashflow chart, monthly category stack

Pre-release state: v0.13.3 (`e6d535b`), saved as branch `backup/v0.13.3`.
- Net worth chart (monthly view) gets 1년 / 3년 / 전체 range buttons and a change summary for the visible range; shorter ranges use 3- or 6-month X ticks. Only the chart's visible rows are filtered.
- Dashboard 월별 수입/지출 chart now reads `monthlyCashflow` (the same 12 months as the table) and adds a 순수익 line; `monthlyBars` is no longer shown (still returned by the API).
- 통계 tab, yearly view: stacked monthly bars for the top 5 categories plus 그 외 above the 분류별 월별 금액 table.
- No calculation or storage code changed (`src/api/client.ts` version string only).
Rollback: `git revert <v0.13.4 commit>` and push.

# v0.13.5 pension chart colours

Pre-release state: v0.13.4 (`470226e`), saved as branch `backup/v0.13.4`.
- Pension chart: total in mint with fill, contributions as a grey dashed baseline, return rate in a faint orange on the right axis (was blue / teal / purple, hard to tell apart). Header shows a small legend.
- Index comparison: pension TWR in mint; S&P500 changed from sky blue to orange so it no longer looks like the pension line. Colour constants only.
Rollback: `git revert <v0.13.5 commit>` and push.

# v0.14.0 Tremor-style KPI cards

Pre-release state: v0.13.5 (`40811b3`), saved as branch `backup/v0.13.5`.
- Dashboard KPI cards get a change badge and a small trend: savings rate (vs last month, 12-month line), average spend (this month vs average, 12-month bars), emergency fund (progress toward 6 months), debt ratio (vs 12 months ago, line).
- 최근 월 수입/지출/순수익 cards get a month-over-month badge and 12-month mini bars.
- New `src/components/KpiParts.tsx`; `StatCard` takes optional `delta` and `bars`. Values come from the existing `monthlyCashflow` and `debtRatioLine`; no calculation or storage code changed (`src/api/client.ts` version string only).
Rollback: `git revert <v0.14.0 commit>` and push, or check out `backup/v0.13.5`.

# v0.14.1 tab title follows the 이름 setting

Pre-release state: v0.14.0 (`4a1b9b3`), saved as branch `backup/v0.14.0`.
- `document.title` (and the iOS home-screen title meta) now uses the 이름 setting; line breaks in the saved value are kept and shown as a space in the tab. The last title is remembered in localStorage so index.html applies it before the app loads. Settings data is unchanged.
Rollback: `git revert <v0.14.1 commit>` and push.

# v0.15.0 asset editor panel

Pre-release state: v0.14.1 (`e0ec61f`), saved as branch `backup/v0.14.1`.
- 자산 tab edit mode replaces the 9-column table (one save button per row) with a selectable list and one editor panel: kind chips, linked account for check cards, initial amount with comma input and 만/억 preview, switches for 계산 포함 / 목록에서 숨기기, up/down buttons, one save. Wide screens show the panel on the right; 1023px and below show it under the selected row. Rows can be dragged to reorder within a group.
- Saving still calls `api.updateAsset` with the same fields; no calculation or storage code changed (`src/api/client.ts` version string only). Type-checked (`tsc --noEmit`) and built with the real dependencies on the Mac VM before pushing.
Rollback: `git revert <v0.15.0 commit>` and push, or check out `backup/v0.14.1`.

# v0.15.1 batch save for pension ledgers and consistent forms

Pre-release state: v0.15.0 (`ae25c93`), saved as branch `backup/v0.15.0`.
- 연금저축 / 퇴직연금 monthly edit: one "변경 N건 저장" bar instead of a save button per row; changed cells are highlighted with a 만/억 preview; tables become cards on narrow screens; leaving edit mode with unsaved changes asks first. Saves call the same `api.updatePensionMonth` / `api.updateRetirementMonth` per changed month.
- 퇴직연금 add form and 데이터 tab 과거 순자산 form: visible labels, comma input with 만/억 preview, inline validation (year 4 digits, month 1–12, amount required) instead of alerts. Deleting a manual net worth point now asks for confirmation.
- Black buttons replaced (backup = mint primary, other data-tab actions = outline). Settings checkboxes became switches and saving shows a confirmation message.
- No calculation or storage code changed (`src/api/client.ts` version string only). Type-checked and built on the Mac VM; flows tested in Chrome at 1440px and 390px.
Rollback: `git revert <v0.15.1 commit>` and push, or check out `backup/v0.15.0`.

# v0.15.2 two-pane data tab

Pre-release state: v0.15.1 (`05bd3d5`), saved as branch `backup/v0.15.1`.
- 데이터 tab: left menu (업로드한 엑셀 파일, 전체 데이터 백업·복원, 가구 순자산 통계, 시장 지수 데이터, 과거 순자산 입력) with a one-line status under each; the right side shows only the chosen section. The last choice is remembered in localStorage. On narrow screens the menu becomes a horizontal strip above the content. 과거 순자산 입력 is no longer a collapsed `<details>`.
- Layout only; the sections' contents and actions are unchanged.
Rollback: `git revert <v0.15.2 commit>` and push, or check out `backup/v0.15.1`.

# v0.16.0 settings panes + net worth change period

Pre-release state: v0.15.2 (`5ed4658`), saved as branch `backup/v0.15.2`.
- 설정 tab: left menu (이름·부제목, 순자산 차트, 연금 차트, 대시보드 표시) with a status line; the right side shows the chosen block. Remembered in localStorage `emb-settings-pane`.
- New settings `netWorthChangeYears` / `netWorthChangeMonths` (default 0 years 1 month), stored as settings rows so they are included in backups. The dashboard '월별 순자산 변화' summary compares the latest month with the month N years M months earlier (or the nearest earlier month).
- Older versions ignore the new settings rows, so restoring a v0.16.0 backup into an older version is safe.
Rollback: `git revert <v0.16.0 commit>` and push, or check out `backup/v0.15.2`.

# v0.16.1 keep deploying when benchmark sources fail

Pre-release state: v0.16.0 (`0494ea0`), saved as branch `backup/v0.16.0`.
- pages.yml: the household wealth and market benchmark fetch steps use `continue-on-error`. When FRED or another source refuses (e.g. HTTP 403), the build uses the JSON already in the repository instead of failing the daily run. Scripts only write their file after every fetch succeeds, so a failure never leaves a partial file.
- No app code changed except the version strings.
Rollback: `git revert <v0.16.1 commit>` and push, or check out `backup/v0.16.0`.
