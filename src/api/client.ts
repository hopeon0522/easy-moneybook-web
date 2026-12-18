import dayjs from 'dayjs';
import { annualCategories } from '../utils/annualCategories';
import {
  AppSettings,
  AssetKind,
  CategoryExpenseData,
  DashboardData,
  ImportFile,
  MarketBenchmarkData,
  ManualNetWorthPoint,
  Metadata,
  PensionPerformanceData,
  PensionSavingsData,
  Transaction,
  WealthBenchmark
} from '../types/domain';
import { emptyLocalData, loadLocalData, LocalAssetRow, LocalData, nextId, normalizeRetirementPensionRows, saveLocalData } from '../lib/localStore';

type LegacyPayload = {
  version: number;
  transactions: Array<Record<string, unknown>>;
  assets: Array<Record<string, unknown>>;
  categories: Array<Record<string, unknown>>;
  tags: Array<Record<string, unknown>>;
  settings: Array<Record<string, unknown>>;
  manualNetWorth: Array<Record<string, unknown>>;
  importFiles: Array<Record<string, unknown>>;
};

type BackupEnvelope = {
  format: 'easy-moneybook-backup';
  formatVersion: 1;
  appVersion: string;
  exportedAt: string;
  data: LocalData;
};

type BackupSummary = {
  exportedAt: string;
  appVersion: string;
  transactionCount: number;
  assetCount: number;
  importFileCount: number;
};

const backupFormatVersion = 1;
const backupAppVersion = '0.16.0';
const backupArrayKeys = ['transactions', 'assets', 'categories', 'tags', 'settings', 'manual_net_worth', 'import_files'] as const;

const settingsDefaults: AppSettings = {
  appTitle: 'EasyMoneyBook Web',
  appSubtitle: '편한가계부 Excel 백업 분석 공간',
  chartGridXMonths: 12,
  chartGridYWon: 100_000_000,
  pensionChartGridXMonths: 12,
  pensionChartGridYWon: 10_000_000,
  usIndexDollarBasis: false,
  hideAllocationAmounts: false,
  netWorthChangeYears: 0,
  netWorthChangeMonths: 1,
  wealthBenchmark: null
};
const pensionAssetName = '삼성증권연금저축';

let dataCache: LocalData | null = null;
// 화면이 처음 뜰 때 여러 요청이 동시에 들어와도 저장소를 한 번만 읽도록, 읽는 중인 작업을 공유합니다.
let dataLoading: Promise<LocalData> | null = null;

async function localData(): Promise<LocalData> {
  if (dataCache) return dataCache;
  if (!dataLoading) {
    dataLoading = loadLocalData()
      .then((loaded) => {
        if (!dataCache) dataCache = loaded;
        return dataCache;
      })
      .finally(() => {
        dataLoading = null;
      });
  }
  return dataLoading;
}

async function persist(data: LocalData): Promise<void> {
  const normalized = {
    ...data,
    pension_overrides: data.pension_overrides ?? [],
    retirement_pension: normalizeRetirementPensionRows(data.retirement_pension ?? [])
  };
  dataCache = normalized;
  await saveLocalData(normalized);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function readBackupFile(file: File): Promise<{ envelope: BackupEnvelope; summary: BackupSummary }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('백업 파일을 읽을 수 없습니다. EasyMoneyBook 전용 백업 파일인지 확인해 주세요.');
  }

  if (!isObject(parsed) || parsed.format !== 'easy-moneybook-backup' || parsed.formatVersion !== backupFormatVersion || !isObject(parsed.data)) {
    throw new Error('지원하지 않는 백업 파일입니다. EasyMoneyBook에서 만든 .embbackup 파일을 선택해 주세요.');
  }

  const rawData = parsed.data;
  if (rawData.version !== 1 || backupArrayKeys.some((key) => !Array.isArray(rawData[key]))) {
    throw new Error('백업 파일의 데이터 구조가 올바르지 않거나 손상되었습니다.');
  }

  const data = {
    ...(rawData as unknown as LocalData),
    pension_overrides: Array.isArray(rawData.pension_overrides) ? rawData.pension_overrides : [],
    retirement_pension: Array.isArray(rawData.retirement_pension) ? rawData.retirement_pension : []
  };
  const envelope: BackupEnvelope = {
    format: 'easy-moneybook-backup',
    formatVersion: 1,
    appVersion: typeof parsed.appVersion === 'string' ? parsed.appVersion : '알 수 없음',
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : '',
    data
  };

  return {
    envelope,
    summary: {
      exportedAt: envelope.exportedAt,
      appVersion: envelope.appVersion,
      transactionCount: data.transactions.length,
      assetCount: data.assets.length,
      importFileCount: data.import_files.length
    }
  };
}

async function saveBackupBlob(blob: Blob, fileName: string): Promise<void> {
  type WritableFile = { write: (data: Blob) => Promise<void>; close: () => Promise<void> };
  type FileHandle = { createWritable: () => Promise<WritableFile> };
  type PickerWindow = Window & {
    showSaveFilePicker?: (options: {
      suggestedName: string;
      types: Array<{ description: string; accept: Record<string, string[]> }>;
    }) => Promise<FileHandle>;
  };

  const pickerWindow = window as PickerWindow;
  if (pickerWindow.showSaveFilePicker) {
    const handle = await pickerWindow.showSaveFilePicker({
      suggestedName: fileName,
      types: [{ description: 'EasyMoneyBook 백업', accept: { 'application/json': ['.embbackup'] } }]
    });
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    return;
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function pensionMonthlyRows(transactions: Transaction[], data: LocalData): Array<Omit<PensionSavingsData['rows'][number], 'balance'>> {
  const automatic = new Map<string, { principal: number; profit: number }>();
  for (const row of transactions.filter((item) => item.asset === pensionAssetName)) {
    const period = row.date.slice(0, 7);
    const current = automatic.get(period) ?? { principal: 0, profit: 0 };
    if (row.type === 'transfer') current.principal += row.amount;
    else current.profit += row.amount;
    automatic.set(period, current);
  }
  const overrides = new Map((data.pension_overrides ?? []).map((row) => [row.period, row]));
  const pensionPeriods = [...new Set([...automatic.keys(), ...overrides.keys()])].sort();
  const latestTransactionPeriod = transactions.map((row) => row.date.slice(0, 7)).filter(Boolean).sort().at(-1);
  const firstPeriod = pensionPeriods[0];
  const lastPeriod = [pensionPeriods.at(-1), latestTransactionPeriod].filter(Boolean).sort().at(-1);
  const periods: string[] = [];
  if (firstPeriod && lastPeriod) {
    let cursor = dayjs(`${firstPeriod}-01`);
    const end = dayjs(`${lastPeriod}-01`);
    while (!cursor.isAfter(end)) {
      periods.push(cursor.format('YYYY-MM'));
      cursor = cursor.add(1, 'month');
    }
  }
  return periods.map((period) => {
    const auto = automatic.get(period) ?? { principal: 0, profit: 0 };
    const manual = overrides.get(period);
    return {
      period,
      principal: manual?.principal ?? auto.principal,
      profit: manual?.profit ?? auto.profit,
      autoPrincipal: auto.principal,
      autoProfit: auto.profit,
      isManual: Boolean(manual)
    };
  });
}

async function pensionSavings(): Promise<PensionSavingsData> {
  const [transactions, assets, data] = await Promise.all([allTransactions(), assetRows(), localData()]);
  const initialValue = assets.find((asset) => asset.name === pensionAssetName)?.initial_value ?? 0;
  let balance = initialValue;
  const rows = pensionMonthlyRows(transactions, data)
    .map((row) => ({ ...row, balance: (balance += row.principal + row.profit) }))
    .reverse();
  return {
    assetName: pensionAssetName,
    initialValue,
    rows
  };
}

async function retirementPension(): Promise<PensionSavingsData> {
  const rows = [...((await localData()).retirement_pension ?? [])]
    .sort((a, b) => b.period.localeCompare(a.period))
    .map((row) => ({
      period: row.period,
      principal: row.principal,
      profit: row.profit,
      balance: row.balance ?? 0,
      autoPrincipal: 0,
      autoProfit: 0,
      isManual: true
    }));
  return { assetName: '퇴직연금', initialValue: 0, rows };
}

function chainedTwr(
  rows: PensionSavingsData['rows'],
  initialValue: number,
  weightedFlows: Map<string, number>
) {
  let startValue = initialValue;
  let growth = 1;
  return [...rows].sort((a, b) => a.period.localeCompare(b.period)).map((row) => {
    const endValue = startValue + row.principal + row.profit;
    const denominator = startValue + (weightedFlows.get(row.period) ?? 0);
    const monthlyReturn = denominator > 0 ? row.profit / denominator : 0;
    if (Number.isFinite(monthlyReturn) && monthlyReturn > -1) growth *= 1 + monthlyReturn;
    startValue = endValue;
    return { month: row.period, twr: (growth - 1) * 100 };
  });
}

async function pensionPerformance(): Promise<PensionPerformanceData> {
  const [transactions, savings, retirement, data] = await Promise.all([
    allTransactions(),
    pensionSavings(),
    retirementPension(),
    localData()
  ]);
  const weightedSavingsFlows = new Map<string, number>();
  const automaticPrincipal = new Map<string, number>();
  for (const row of transactions.filter((item) => item.asset === pensionAssetName && item.type === 'transfer')) {
    const period = row.date.slice(0, 7);
    const date = dayjs(row.date.slice(0, 10));
    const daysInMonth = date.daysInMonth();
    const weight = Math.max(0, (daysInMonth - date.date()) / daysInMonth);
    weightedSavingsFlows.set(period, (weightedSavingsFlows.get(period) ?? 0) + row.amount * weight);
    automaticPrincipal.set(period, (automaticPrincipal.get(period) ?? 0) + row.amount);
  }
  for (const override of data.pension_overrides ?? []) {
    const automaticTotal = automaticPrincipal.get(override.period) ?? 0;
    if (automaticTotal) {
      const automaticWeighted = weightedSavingsFlows.get(override.period) ?? 0;
      weightedSavingsFlows.set(override.period, automaticWeighted * (override.principal / automaticTotal));
    } else {
      weightedSavingsFlows.set(override.period, 0);
    }
  }
  const retirementMonthEndFlows = new Map(retirement.rows.map((row) => [row.period, 0]));
  return {
    savings: chainedTwr(savings.rows, savings.initialValue, weightedSavingsFlows),
    retirement: chainedTwr(retirement.rows, retirement.initialValue, retirementMonthEndFlows)
  };
}

async function marketBenchmarks(): Promise<MarketBenchmarkData> {
  const response = await fetch(`${import.meta.env.BASE_URL}market-benchmarks.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('시장 지수 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
  const payload = await response.json() as MarketBenchmarkData;
  if (!payload?.series?.kospi || !payload.series.nasdaq100 || !payload.series.sp500 || !payload.series.usdkrw) {
    throw new Error('시장 지수 데이터의 형식이 올바르지 않습니다.');
  }
  return payload;
}

function mapTransaction(row: LocalData['transactions'][number]): Transaction {
  return {
    id: Number(row.id),
    date: row.date,
    amount: Number(row.amount),
    type: row.type,
    category: row.category,
    subcategory: row.subcategory,
    asset: row.asset,
    counterAsset: row.counter_asset,
    memo: row.memo,
    tag: row.tag,
    balance: row.balance == null ? null : Number(row.balance),
    merchant: row.merchant,
    sourceFile: row.source_file,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function allTransactions(): Promise<Transaction[]> {
  return (await localData()).transactions.map(mapTransaction);
}

async function assetRows(): Promise<LocalAssetRow[]> {
  return [...(await localData()).assets].sort(
    (a, b) => Number(a.is_archived) - Number(b.is_archived) || Number(a.is_hidden) - Number(b.is_hidden) || a.sort_order - b.sort_order || a.name.localeCompare(b.name)
  );
}

function inferAssetKind(name: string): AssetKind {
  if (/체크카드|하나머니|네이버페이머니/.test(name)) return 'checkCard';
  if (/카드|백화점|하이패스/.test(name)) return 'card';
  if (/대출|담보|전세|마이너스/.test(name)) return 'loan';
  if (/증권|연금|ISA|주식|생명|출자금|청약/.test(name)) return 'investment';
  if (/통장|입출금|예금|저축|페이|머니|현금|수원페이|은행|카카오|하나|KB|우리|새마을/.test(name)) return 'savings';
  return 'other';
}

function yearlyRows<T extends { month: string }>(rows: T[]): Array<T & { year: string }> {
  const years = new Map<string, T & { year: string }>();
  for (const row of rows) {
    const year = row.month.slice(0, 4);
    const current = years.get(year);
    if (!current || row.month > current.month) years.set(year, { ...row, year });
  }
  return [...years.values()].sort((a, b) => a.year.localeCompare(b.year));
}

async function manualNetWorth(): Promise<ManualNetWorthPoint[]> {
  return [...(await localData()).manual_net_worth]
    .sort((a, b) => a.period.localeCompare(b.period))
    .map((row) => ({ id: row.id, period: row.period, amount: row.amount, createdAt: row.created_at, updatedAt: row.updated_at }));
}

async function dashboard(): Promise<DashboardData> {
  const [transactions, assets, manual, data] = await Promise.all([allTransactions(), assetRows(), manualNetWorth(), localData()]);
  const months = [...new Set(transactions.map((row) => row.date.slice(0, 7)).filter(Boolean))].sort();
  const latestPeriod = months.at(-1) ?? '';
  const latestRows = transactions.filter((row) => row.date.slice(0, 7) === latestPeriod);
  const monthIncome = latestRows.filter((row) => row.type === 'income').reduce((sum, row) => sum + row.amount, 0);
  const monthExpense = latestRows.filter((row) => row.type === 'expense').reduce((sum, row) => sum - row.amount, 0);
  const includedAssets = assets.filter((asset) => !asset.is_hidden);
  const liabilityKinds = new Set<AssetKind>(['card', 'loan']);
  // 성능: 거래를 한 번만 훑어 계좌별·월별 합계를 미리 만들어 둡니다. 아래 계산들은 이 합계를 재사용하며 결과는 이전과 같습니다.
  const assetMonthTotals = new Map<string, Map<string, number>>();
  for (const row of transactions) {
    const month = row.date.slice(0, 7);
    let byMonth = assetMonthTotals.get(row.asset);
    if (!byMonth) assetMonthTotals.set(row.asset, (byMonth = new Map()));
    byMonth.set(month, (byMonth.get(month) ?? 0) + row.amount);
  }
  // 최근 월까지의 계좌별 합계는 이전과 똑같은 순서(거래 목록 순서)로 더합니다.
  const assetTotalsThroughLatest = new Map<string, number>();
  for (const row of transactions) {
    if (latestPeriod && row.date.slice(0, 7) > latestPeriod) continue;
    assetTotalsThroughLatest.set(row.asset, (assetTotalsThroughLatest.get(row.asset) ?? 0) + row.amount);
  }
  const values = includedAssets.map((asset) => ({
    kind: asset.kind,
    value: asset.initial_value + (assetTotalsThroughLatest.get(asset.name) ?? 0)
  }));
  const totalAssets = values.filter((row) => !liabilityKinds.has(row.kind)).reduce((sum, row) => sum + Math.max(0, row.value), 0);
  const liabilities = values.filter((row) => liabilityKinds.has(row.kind)).reduce((sum, row) => sum + Math.abs(row.value), 0);
  const netWorth = values.filter((row) => !liabilityKinds.has(row.kind)).reduce((sum, row) => sum + row.value, 0) - liabilities;

  const visibleNames = new Set(includedAssets.map((asset) => asset.name));
  const initialNetWorth = includedAssets.reduce(
    (sum, asset) => sum + (liabilityKinds.has(asset.kind) ? -Math.abs(asset.initial_value) : asset.initial_value),
    0
  );
  let runningNetWorth = initialNetWorth;
  const visibleMonthTotals = new Map<string, number>();
  for (const row of transactions) {
    if (!visibleNames.has(row.asset)) continue;
    const month = row.date.slice(0, 7);
    visibleMonthTotals.set(month, (visibleMonthTotals.get(month) ?? 0) + row.amount);
  }
  const calculatedLine = months.map((month) => {
    runningNetWorth += visibleMonthTotals.get(month) ?? 0;
    return { month, netWorth: runningNetWorth, isManual: 0 };
  });
  const assetLine = [...manual.map((row) => ({ month: row.period, netWorth: row.amount, isManual: 1 })), ...calculatedLine].sort((a, b) => a.month.localeCompare(b.month));
  // 계좌별 누적 합계를 월 순서대로 이어서 더합니다(날짜가 비어 있는 거래는 이전과 같이 모든 달에 포함).
  const cumulativeByAsset = new Map<string, number>();
  for (const asset of includedAssets) cumulativeByAsset.set(asset.name, assetMonthTotals.get(asset.name)?.get('') ?? 0);
  // 금액이 모두 정수(원 단위)이면 더하는 순서와 상관없이 결과가 같으므로 빠른 누적 방식을 쓰고,
  // 소수점 금액이 섞여 있으면 반올림 오차까지 이전과 똑같도록 기존 방식으로 계산합니다.
  const integerAmounts = transactions.every((row) => Number.isInteger(row.amount));
  const debtRatioLine = months.map((month) => {
    for (const name of cumulativeByAsset.keys()) cumulativeByAsset.set(name, (cumulativeByAsset.get(name) ?? 0) + (assetMonthTotals.get(name)?.get(month) ?? 0));
    const monthValues = includedAssets.map((asset) => ({
      kind: asset.kind,
      value: asset.initial_value + (integerAmounts
        ? cumulativeByAsset.get(asset.name) ?? 0
        : transactions.filter((row) => row.asset === asset.name && row.date.slice(0, 7) <= month).reduce((sum, row) => sum + row.amount, 0))
    }));
    const monthAssets = monthValues.filter((row) => !liabilityKinds.has(row.kind)).reduce((sum, row) => sum + Math.max(row.value, 0), 0);
    const monthLiabilities = monthValues.filter((row) => liabilityKinds.has(row.kind)).reduce((sum, row) => sum + Math.abs(row.value), 0);
    return { month, debtRatio: monthAssets ? (monthLiabilities * 100) / monthAssets : 0 };
  });

  const pensionAsset = assets.find((asset) => asset.name === pensionAssetName);
  const pensionMonths = pensionMonthlyRows(transactions, data);
  const pensionByMonth = new Map(pensionMonths.map((row) => [row.period, row]));
  const firstPensionMonth = pensionMonths[0]?.period;
  let pensionPrincipal = pensionAsset?.initial_value ?? 0;
  let pensionProfit = 0;
  const pensionChartMonths = [...new Set([...months, ...pensionMonths.map((row) => row.period)])].sort();
  const pensionLine = pensionChartMonths
    .filter((month) => firstPensionMonth && month >= firstPensionMonth)
    .map((month) => {
      const monthRow = pensionByMonth.get(month);
      pensionPrincipal += monthRow?.principal ?? 0;
      pensionProfit += monthRow?.profit ?? 0;
      return { month, principal: pensionPrincipal, profit: pensionProfit, total: pensionPrincipal + pensionProfit };
    });

  const categoryTotals = new Map<string, number>();
  for (const row of latestRows.filter((item) => item.type === 'expense')) categoryTotals.set(row.category, (categoryTotals.get(row.category) ?? 0) - row.amount);
  const categoryPie = [...categoryTotals.entries()]
    .map(([name, value]) => ({ name, value }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 12);
  const monthlyBars = months.slice(-6).map((month) => {
    const rows = transactions.filter((row) => row.date.slice(0, 7) === month);
    return {
      month,
      income: rows.filter((row) => row.type === 'income').reduce((sum, row) => sum + row.amount, 0),
      expense: rows.filter((row) => row.type === 'expense').reduce((sum, row) => sum - row.amount, 0)
    };
  });
  const cashflowTotals = new Map<string, { income: number; expense: number }>();
  if (latestPeriod) {
    const firstPeriod = dayjs(`${latestPeriod}-01`).subtract(11, 'month').format('YYYY-MM');
    for (const row of transactions) {
      const month = row.date.slice(0, 7);
      if (month < firstPeriod || month > latestPeriod) continue;
      const totals = cashflowTotals.get(month) ?? { income: 0, expense: 0 };
      if (row.type === 'income') totals.income += row.amount;
      if (row.type === 'expense') totals.expense -= row.amount;
      cashflowTotals.set(month, totals);
    }
  }
  const monthlyCashflow = latestPeriod ? Array.from({ length: 12 }, (_, index) => {
    const month = dayjs(`${latestPeriod}-01`).subtract(index, 'month').format('YYYY-MM');
    const totals = cashflowTotals.get(month);
    const income = totals?.income ?? 0;
    const expense = totals?.expense ?? 0;
    return { month, income, expense, net: income - expense, hasData: Boolean(totals) };
  }) : [];
  const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 20);
  return {
    summary: { latestPeriod, monthIncome, monthExpense, monthNet: monthIncome - monthExpense, totalAssets, liabilities, netWorth },
    recent,
    categoryPie,
    monthlyBars,
    monthlyCashflow,
    assetLine,
    assetLineYearly: yearlyRows(assetLine),
    debtRatioLine,
    debtRatioLineYearly: yearlyRows(debtRatioLine),
    pensionLine
  };
}

async function settings(): Promise<AppSettings> {
  const values = Object.fromEntries((await localData()).settings.map((row) => [row.key, row.value]));
  let wealthBenchmark: WealthBenchmark | null = null;
  try {
    wealthBenchmark = values.wealthBenchmark ? JSON.parse(values.wealthBenchmark) as WealthBenchmark : null;
  } catch {
    wealthBenchmark = null;
  }
  if (wealthBenchmark && !wealthBenchmark.percentiles?.some((row) => Number(row.percentile) >= 99)) {
    try {
      wealthBenchmark = await refreshWealthBenchmark();
    } catch {
      // Keep the saved snapshot when offline. The UI will avoid extrapolating beyond it.
    }
  }
  return {
    appTitle: values.appTitle || settingsDefaults.appTitle,
    appSubtitle: values.appSubtitle || settingsDefaults.appSubtitle,
    chartGridXMonths: Math.max(1, Number(values.chartGridXMonths || settingsDefaults.chartGridXMonths)),
    chartGridYWon: Math.max(100_000_000, Number(values.chartGridYWon || settingsDefaults.chartGridYWon)),
    pensionChartGridXMonths: Math.max(1, Number(values.pensionChartGridXMonths || settingsDefaults.pensionChartGridXMonths)),
    pensionChartGridYWon: Math.max(10_000, Number(values.pensionChartGridYWon || settingsDefaults.pensionChartGridYWon)),
    usIndexDollarBasis: values.usIndexDollarBasis === 'true',
    hideAllocationAmounts: values.hideAllocationAmounts === 'true',
    ...normalizeChangePeriod(values.netWorthChangeYears, values.netWorthChangeMonths),
    wealthBenchmark
  };
}

/** 순자산 변화 비교 기간: 0~50년, 0~11개월, 합계 최소 1개월. 값이 없으면 기본(직전 1개월). */
function normalizeChangePeriod(rawYears: unknown, rawMonths: unknown) {
  const read = (value: unknown, fallback: number, max: number) => {
    if (value === undefined || value === null || value === '') return fallback;
    const number = Math.round(Number(value));
    return Number.isFinite(number) ? Math.min(max, Math.max(0, number)) : fallback;
  };
  const netWorthChangeYears = read(rawYears, settingsDefaults.netWorthChangeYears, 50);
  let netWorthChangeMonths = read(rawMonths, settingsDefaults.netWorthChangeMonths, 11);
  if (netWorthChangeYears === 0 && netWorthChangeMonths === 0) netWorthChangeMonths = 1;
  return { netWorthChangeYears, netWorthChangeMonths };
}

async function updateSettings(input: AppSettings): Promise<AppSettings> {
  const data = await localData();
  const next = {
    appTitle: input.appTitle.trim() ? input.appTitle : settingsDefaults.appTitle,
    appSubtitle: input.appSubtitle.trim() || settingsDefaults.appSubtitle,
    chartGridXMonths: Math.max(1, Math.round(Number(input.chartGridXMonths || 12))),
    chartGridYWon: Math.max(100_000_000, Math.round(Number(input.chartGridYWon || 100_000_000) / 100_000_000) * 100_000_000),
    pensionChartGridXMonths: Math.max(1, Math.round(Number(input.pensionChartGridXMonths || 12))),
    pensionChartGridYWon: Math.max(10_000, Math.round(Number(input.pensionChartGridYWon || 10_000_000) / 10_000) * 10_000),
    usIndexDollarBasis: Boolean(input.usIndexDollarBasis),
    hideAllocationAmounts: Boolean(input.hideAllocationAmounts),
    ...normalizeChangePeriod(input.netWorthChangeYears, input.netWorthChangeMonths)
  };
  const now = new Date().toISOString();
  for (const [key, value] of Object.entries(next)) {
    const row = data.settings.find((item) => item.key === key);
    if (row) Object.assign(row, { value: String(value), updated_at: now });
    else data.settings.push({ key, value: String(value), updated_at: now });
  }
  await persist(data);
  return { ...next, wealthBenchmark: input.wealthBenchmark };
}

async function refreshWealthBenchmark(): Promise<WealthBenchmark> {
  const response = await fetch(`${import.meta.env.BASE_URL}korea-net-worth-latest.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('순자산 통계 자료를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
  const raw = await response.json() as Omit<WealthBenchmark, 'refreshedAt'>;
  if (
    !Number.isFinite(raw.averageNetWorth) ||
    !Number.isFinite(raw.medianNetWorth) ||
    !Array.isArray(raw.percentiles) ||
    raw.percentiles.length < 2
  ) throw new Error('순자산 통계 자료의 형식이 올바르지 않습니다.');

  const benchmark: WealthBenchmark = {
    ...raw,
    percentiles: raw.percentiles
      .map((row) => ({ percentile: Number(row.percentile), amount: Number(row.amount) }))
      .filter((row) => Number.isFinite(row.percentile) && Number.isFinite(row.amount))
      .sort((a, b) => a.percentile - b.percentile),
    refreshedAt: new Date().toISOString()
  };
  const data = await localData();
  const now = new Date().toISOString();
  const row = data.settings.find((item) => item.key === 'wealthBenchmark');
  if (row) Object.assign(row, { value: JSON.stringify(benchmark), updated_at: now });
  else data.settings.push({ key: 'wealthBenchmark', value: JSON.stringify(benchmark), updated_at: now });
  await persist(data);
  return benchmark;
}

async function metadata(): Promise<Metadata> {
  const [assets, transactions] = await Promise.all([assetRows(), allTransactions()]);
  const data = await localData();
  const latest = transactions.map((row) => row.date.slice(0, 7)).sort().at(-1) ?? '';
  const ownValues = new Map<string, number>();
  for (const row of transactions) if (!latest || row.date.slice(0, 7) <= latest) ownValues.set(row.asset, (ownValues.get(row.asset) ?? 0) + row.amount);
  const linkedValues = new Map<string, number>();
  for (const asset of assets.filter((row) => row.kind === 'checkCard' && row.linked_asset)) linkedValues.set(asset.linked_asset, (linkedValues.get(asset.linked_asset) ?? 0) + (ownValues.get(asset.name) ?? 0));
  return {
    assets: assets.map((asset) => ({
      id: asset.id,
      name: asset.name,
      kind: asset.kind,
      initialValue: asset.initial_value,
      currentValue: asset.kind === 'checkCard' ? asset.initial_value : asset.initial_value + (ownValues.get(asset.name) ?? 0) + (linkedValues.get(asset.name) ?? 0),
      isHidden: asset.is_hidden ? 1 : 0,
      isArchived: asset.is_archived ? 1 : 0,
      linkedAsset: asset.linked_asset,
      sortOrder: asset.sort_order
    })),
    categories: data.categories.map((row) => ({ id: row.id, name: row.name, parentName: row.parent_name, type: row.type })),
    tags: data.tags.map((row) => ({ id: row.id, name: row.name }))
  };
}

async function importExcel(file: File, sourceFile = file.name) {
  // 엑셀 라이브러리(exceljs)는 용량이 커서 업로드할 때만 불러옵니다.
  const { parseEasyMoneyBookFile } = await import('../lib/excelParser');
  const parsed = (await parseEasyMoneyBookFile(file)).map((row) => ({ ...row, sourceFile }));
  const periods = new Set(parsed.map((row) => row.date.slice(0, 7)).filter(Boolean));
  if (periods.size > 1) throw new Error(`업로드한 파일에 ${[...periods].join(', ')} 데이터가 함께 들어 있습니다. 한 파일에는 한 달 거래만 포함해 주세요.`);
  const data = await localData();
  data.transactions = data.transactions.filter((row) => row.source_file !== sourceFile);
  let transactionId = nextId(data.transactions);
  data.transactions.push(...parsed.map((row) => ({
    id: transactionId++, date: row.date, amount: row.amount, type: row.type, category: row.category, subcategory: row.subcategory,
    asset: row.asset, counter_asset: row.counterAsset, memo: row.memo, tag: row.tag, balance: row.balance,
    merchant: row.merchant, source_file: sourceFile, created_at: row.createdAt, updated_at: row.updatedAt
  })));
  const dates = parsed.map((row) => row.date).sort();
  const now = new Date().toISOString();
  const importRow = data.import_files.find((row) => row.source_file === sourceFile);
  const importValue = { source_file: sourceFile, transaction_count: parsed.length, first_date: dates[0] ?? '', last_date: dates.at(-1) ?? '', updated_at: now };
  if (importRow) Object.assign(importRow, importValue);
  else data.import_files.push({ id: nextId(data.import_files), ...importValue, uploaded_at: now });

  let order = Math.max(0, ...data.assets.map((asset) => asset.sort_order));
  let assetId = nextId(data.assets);
  const existingAssets = new Set(data.assets.map((asset) => asset.name));
  for (const name of [...new Set(parsed.flatMap((row) => [row.asset, row.counterAsset]).filter(Boolean))]) {
    if (existingAssets.has(name)) continue;
    data.assets.push({ id: assetId++, name, kind: inferAssetKind(name), initial_value: 0, is_hidden: /자산\s*미반영/.test(name), is_archived: false, linked_asset: '', sort_order: (order += 10), created_at: now, updated_at: now });
  }
  let categoryId = nextId(data.categories);
  const categoryKeys = new Set(data.categories.map((row) => `${row.name}\u0000${row.parent_name}`));
  for (const row of parsed.filter((item) => item.category)) {
    const key = `${row.category}\u0000${row.subcategory}`;
    if (categoryKeys.has(key)) continue;
    categoryKeys.add(key);
    data.categories.push({ id: categoryId++, name: row.category, parent_name: row.subcategory, type: row.type, created_at: now, updated_at: now });
  }
  let tagId = nextId(data.tags);
  const existingTags = new Set(data.tags.map((row) => row.name));
  for (const name of [...new Set(parsed.flatMap((row) => row.tag.split(/[,\s#]+/).filter(Boolean)))]) {
    if (existingTags.has(name)) continue;
    data.tags.push({ id: tagId++, name, created_at: now, updated_at: now });
  }
  await persist(data);
  return { count: parsed.length, sourceFile };
}

function legacyToLocal(payload: LegacyPayload): LocalData {
  const now = new Date().toISOString();
  return {
    version: 1,
    transactions: payload.transactions.map((row, index) => ({
      id: Number(row.id ?? index + 1), date: String(row.date ?? ''), amount: Number(row.amount ?? 0), type: row.type as Transaction['type'],
      category: String(row.category ?? ''), subcategory: String(row.subcategory ?? ''), asset: String(row.asset ?? ''), counter_asset: String(row.counterAsset ?? ''),
      memo: String(row.memo ?? ''), tag: String(row.tag ?? ''), balance: row.balance == null ? null : Number(row.balance), merchant: String(row.merchant ?? ''),
      source_file: String(row.sourceFile ?? ''), created_at: String(row.createdAt ?? now), updated_at: String(row.updatedAt ?? now)
    })),
    assets: payload.assets.map((row, index) => ({
      id: Number(row.id ?? index + 1), name: String(row.name ?? ''), kind: (row.kind || 'other') as AssetKind, initial_value: Number(row.initialValue ?? 0),
      is_hidden: Boolean(row.isHidden), is_archived: Boolean(row.isArchived), linked_asset: String(row.linkedAsset ?? ''), sort_order: Number(row.sortOrder ?? 0),
      created_at: String(row.createdAt ?? now), updated_at: String(row.updatedAt ?? now)
    })),
    categories: payload.categories.map((row, index) => ({ id: Number(row.id ?? index + 1), name: String(row.name ?? ''), parent_name: String(row.parentName ?? ''), type: String(row.type || 'mixed'), created_at: String(row.createdAt ?? now), updated_at: String(row.updatedAt ?? now) })),
    tags: payload.tags.map((row, index) => ({ id: Number(row.id ?? index + 1), name: String(row.name ?? ''), created_at: String(row.createdAt ?? now), updated_at: String(row.updatedAt ?? now) })),
    settings: payload.settings.map((row) => ({ key: String(row.key ?? ''), value: String(row.value ?? ''), updated_at: String(row.updatedAt ?? now) })),
    manual_net_worth: payload.manualNetWorth.map((row, index) => ({ id: Number(row.id ?? index + 1), period: String(row.period ?? ''), amount: Number(row.amount ?? 0), created_at: String(row.createdAt ?? now), updated_at: String(row.updatedAt ?? now) })),
    pension_overrides: [],
    retirement_pension: [],
    import_files: payload.importFiles.map((row, index) => ({ id: Number(row.id ?? index + 1), source_file: String(row.sourceFile ?? ''), transaction_count: Number(row.transactionCount ?? 0), first_date: String(row.firstDate ?? ''), last_date: String(row.lastDate ?? ''), uploaded_at: String(row.uploadedAt ?? now), updated_at: String(row.updatedAt ?? now) }))
  };
}

export const api = {
  dashboard,
  pensionSavings,
  retirementPension,
  pensionPerformance,
  marketBenchmarks,
  updatePensionMonth: async (input: { period: string; principal: number; profit: number }) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.period)) throw new Error('년/월은 YYYY-MM 형식으로 입력해 주세요.');
    if (!Number.isFinite(input.principal) || !Number.isFinite(input.profit)) throw new Error('납입금과 수익을 숫자로 입력해 주세요.');
    const data = await localData();
    const now = new Date().toISOString();
    const row = (data.pension_overrides ?? []).find((item) => item.period === input.period);
    if (row) Object.assign(row, { principal: input.principal, profit: input.profit, updated_at: now });
    else data.pension_overrides.push({ period: input.period, principal: input.principal, profit: input.profit, updated_at: now });
    await persist(data);
    return { ok: true as const };
  },
  deletePensionMonth: async (period: string) => {
    const data = await localData();
    data.pension_overrides = (data.pension_overrides ?? []).filter((row) => row.period !== period);
    await persist(data);
    return { ok: true as const };
  },
  updateRetirementMonth: async (input: { period: string; principal: number; balance: number }) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.period)) throw new Error('년/월은 YYYY-MM 형식으로 입력해 주세요.');
    if (!Number.isFinite(input.principal) || !Number.isFinite(input.balance)) throw new Error('월 납입금과 계좌잔액을 숫자로 입력해 주세요.');
    const data = await localData();
    const now = new Date().toISOString();
    const rows = normalizeRetirementPensionRows(data.retirement_pension ?? []);
    const row = rows.find((item) => item.period === input.period);
    if (row) Object.assign(row, { principal: input.principal, balance: input.balance, updated_at: now });
    else rows.push({ period: input.period, principal: input.principal, balance: input.balance, profit: 0, updated_at: now });
    data.retirement_pension = normalizeRetirementPensionRows(rows);
    await persist(data);
    return { ok: true as const };
  },
  deleteRetirementMonth: async (period: string) => {
    const data = await localData();
    data.retirement_pension = (data.retirement_pension ?? []).filter((row) => row.period !== period);
    await persist(data);
    return { ok: true as const };
  },
  settings,
  updateSettings,
  refreshWealthBenchmark,
  manualNetWorth,
  addManualNetWorth: async (input: { period: string; amount: number }) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.period)) throw new Error('년/월은 YYYY-MM 형식으로 입력해 주세요.');
    if (!Number.isFinite(input.amount)) throw new Error('순자산 금액을 숫자로 입력해 주세요.');
    const data = await localData();
    const first = data.transactions.map((row) => row.date.slice(0, 7)).sort()[0];
    if (first && input.period >= first) throw new Error(`수동 순자산은 업로드된 첫 월(${first})보다 이전 월만 입력할 수 있습니다.`);
    const now = new Date().toISOString();
    let row = data.manual_net_worth.find((item) => item.period === input.period);
    if (row) Object.assign(row, { amount: input.amount, updated_at: now });
    else {
      row = { id: nextId(data.manual_net_worth), period: input.period, amount: input.amount, created_at: now, updated_at: now };
      data.manual_net_worth.push(row);
    }
    await persist(data);
    return { id: row.id, period: row.period, amount: row.amount, createdAt: row.created_at, updatedAt: row.updated_at };
  },
  deleteManualNetWorth: async (id: number) => {
    const data = await localData();
    data.manual_net_worth = data.manual_net_worth.filter((row) => row.id !== id);
    await persist(data);
    return { ok: true as const };
  },
  metadata,
  updateAsset: async (id: number, input: { kind: AssetKind; initialValue: number; isHidden: boolean; isArchived: boolean; linkedAsset: string; sortOrder: number }) => {
    const data = await localData();
    const row = data.assets.find((asset) => asset.id === id);
    if (!row) throw new Error('자산을 찾지 못했습니다.');
    Object.assign(row, { kind: input.kind, initial_value: input.initialValue, is_hidden: input.isHidden, is_archived: input.isArchived, linked_asset: input.linkedAsset, sort_order: input.sortOrder, updated_at: new Date().toISOString() });
    await persist(data);
    return { ok: true as const };
  },
  periods: async () => [...new Set((await allTransactions()).map((row) => row.date.slice(0, 7)).filter(Boolean))].sort().reverse(),
  imports: async (): Promise<ImportFile[]> => [...(await localData()).import_files].sort((a, b) => b.last_date.localeCompare(a.last_date) || a.source_file.localeCompare(b.source_file)).map((row) => ({ id: row.id, sourceFile: row.source_file, storedPath: '', transactionCount: row.transaction_count, firstDate: row.first_date, lastDate: row.last_date, uploadedAt: row.uploaded_at, updatedAt: row.updated_at })),
  deleteImport: async (sourceFile: string) => {
    const data = await localData();
    data.transactions = data.transactions.filter((row) => row.source_file !== sourceFile);
    data.import_files = data.import_files.filter((row) => row.source_file !== sourceFile);
    await persist(data);
    return { ok: true as const };
  },
  replaceImport: (sourceFile: string, file: File) => importExcel(file, sourceFile),
  annualCategories: async (year: string, type: 'income' | 'expense') => annualCategories(await allTransactions(), year, type),
  categoryExpense: async (period = '', type: 'income' | 'expense' = 'expense'): Promise<CategoryExpenseData> => {
    const transactions = await allTransactions();
    const periods = [...new Set(transactions.map((row) => row.date.slice(0, 7)).filter(Boolean))].sort().reverse();
    const selectedPeriod = period || periods[0] || '';
    const month = transactions.filter((row) => row.date.slice(0, 7) === selectedPeriod);
    const totals = new Map<string, { value: number; signedValue: number }>();
    for (const row of month.filter((item) => item.type === type)) {
      const current = totals.get(row.category) ?? { value: 0, signedValue: 0 };
      current.value += type === 'expense' ? -row.amount : Math.abs(row.amount);
      current.signedValue += type === 'expense' ? -row.amount : row.amount;
      totals.set(row.category, current);
    }
    return { selectedPeriod, type, summary: { income: month.filter((row) => row.type === 'income').reduce((sum, row) => sum + row.amount, 0), expense: month.filter((row) => row.type === 'expense').reduce((sum, row) => sum - row.amount, 0) }, periods, rows: [...totals.entries()].map(([name, value]) => ({ name, ...value })).sort((a, b) => Math.abs(b.signedValue) - Math.abs(a.signedValue)) };
  },
  statistics: async () => {
    const transactions = await allTransactions();
    const expense = transactions.filter((row) => row.type === 'expense');
    const sumBy = (key: (row: Transaction) => string, rows: Transaction[]) => {
      const map = new Map<string, number>();
      for (const row of rows) map.set(key(row), (map.get(key(row)) ?? 0) - row.amount);
      return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    };
    return { accountSpend: sumBy((row) => row.asset, expense).slice(0, 20), topCategories: sumBy((row) => row.category, expense).slice(0, 10), topMerchants: sumBy((row) => row.merchant, expense.filter((row) => row.merchant)).slice(0, 10) };
  },
  transactions: async (query = '') => {
    const params = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
    let rows = [...(await allTransactions())];
    const q = params.get('q')?.toLowerCase();
    if (q) rows = rows.filter((row) => [row.memo, row.tag, row.category, row.merchant].some((value) => value.toLowerCase().includes(q)));
    const period = params.get('period');
    if (period) rows = rows.filter((row) => row.date.slice(0, 7) === period);
    const from = params.get('from');
    const to = params.get('to');
    if (from) rows = rows.filter((row) => row.date >= from);
    if (to) rows = rows.filter((row) => row.date <= to);
    for (const key of ['category', 'asset', 'sourceFile', 'type'] as const) {
      const value = params.get(key);
      if (value) rows = rows.filter((row) => row[key] === value);
    }
    const sortBy = (params.get('sortBy') || 'date') as 'date' | 'amount' | 'createdAt' | 'updatedAt';
    const direction = params.get('sortDir') === 'asc' ? 1 : -1;
    rows.sort((a, b) => direction * (typeof a[sortBy] === 'number' ? Number(a[sortBy]) - Number(b[sortBy]) : String(a[sortBy]).localeCompare(String(b[sortBy]))) || direction * (a.id - b.id));
    return rows.slice(0, Math.min(Number(params.get('limit') || 500), 2000));
  },
  uploadExcel: (file: File) => importExcel(file),
  importLegacyData: async (file: File) => {
    const parsed = JSON.parse(await file.text()) as LegacyPayload | { format: string; data: LocalData };
    const data = 'format' in parsed && parsed.format === 'easy-moneybook-browser' ? parsed.data : legacyToLocal(parsed as LegacyPayload);
    if (data.version !== 1 || !Array.isArray(data.transactions) || !Array.isArray(data.assets)) throw new Error('기존 EasyMoneyBook 내보내기 파일이 아닙니다.');
    await persist(data);
    return { count: data.transactions.length };
  },
  exportBackup: async () => {
    const data = await localData();
    const exportedAt = new Date().toISOString();
    const envelope: BackupEnvelope = {
      format: 'easy-moneybook-backup',
      formatVersion: 1,
      appVersion: backupAppVersion,
      exportedAt,
      data
    };
    const blob = new Blob([JSON.stringify(envelope)], { type: 'application/json' });
    const fileName = `easy-moneybook-${exportedAt.slice(0, 10)}.embbackup`;
    await saveBackupBlob(blob, fileName);
    return { fileName, transactionCount: data.transactions.length };
  },
  inspectBackup: async (file: File) => (await readBackupFile(file)).summary,
  restoreBackup: async (file: File) => {
    const { envelope, summary } = await readBackupFile(file);
    await persist(envelope.data);
    return summary;
  },
  clearLocalData: async () => {
    await persist(emptyLocalData());
    return { ok: true as const };
  }
};
