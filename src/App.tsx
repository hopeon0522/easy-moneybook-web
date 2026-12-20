import dayjs from 'dayjs';
import { LayoutDashboard, ListOrdered, ChartPie, ChartColumn, CalendarDays, Wallet, Landmark, Archive, TrendingUp, Settings, Moon, Sun, MoreHorizontal, X, BookOpen, Table2, FileSpreadsheet, Search, CalendarCheck, SlidersHorizontal, ChevronRight, ArrowUp, ArrowDown, DatabaseBackup, Users, History, type LucideIcon } from 'lucide-react';
import { MonthStepper } from './components/MonthStepper';
import { SpendingStats } from './components/SpendingStats';
import { AssetKindIcon, CategoryIcon } from './components/CategoryIcon';
import { TitleIcon } from './components/TitleIcon';
import { ChartTip, SeriesTooltip } from './components/ChartTip';
import { CategoryBreakdown } from './components/CategoryBreakdown';
import { type ComponentType, type CSSProperties, type ReactNode, type KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  ComposedChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { api } from './api/client';
import { StatCard } from './components/StatCard';
import { AnnualCategoryPanel } from './components/AnnualCategoryPanel';
import { PeriodSelect } from './components/PeriodSelect';
import { TransactionTable } from './components/TransactionTable';
import { UploadDropzone } from './components/UploadDropzone';
import { WealthOverview } from './components/WealthOverview';
import { UpdateNotice } from './components/UpdateNotice';
import { useAsync } from './hooks/useAsync';
import { AppSettings, AssetKind, ManualNetWorthPoint, Transaction, MarketBenchmarkData, MarketBenchmarkKey, PensionSavingsData, WealthBenchmark } from './types/domain';
import { formatMoney } from './utils/format';
import { assetAllocation, formatPercent } from './utils/insights';

const tabs = ['대시보드', '거래내역', '통계', '캘린더', '자산', '연금', '자산추정', '데이터', '설정'] as const;
type Tab = (typeof tabs)[number];
const tabIcons = [LayoutDashboard, ListOrdered, ChartColumn, CalendarDays, Wallet, Landmark, TrendingUp, Archive, Settings];
// 사이드바 묶음: 성격이 같은 화면끼리 모았습니다.
const navGroups: Array<{ label: string; items: Tab[] }> = [
  { label: '개요', items: ['대시보드'] },
  { label: '분석', items: ['거래내역', '통계', '캘린더'] },
  { label: '자산', items: ['자산', '연금', '자산추정'] },
  { label: '관리', items: ['데이터', '설정'] }
];
const mobilePrimaryTabs: Tab[] = ['대시보드', '거래내역', '자산', '연금'];
const pieColors = ['#2BA3A4', '#3B76D6', '#4CB872', '#F0A23B', '#8B6FD6', '#F07C6C', '#56B6E0', '#A3ADB8', '#D85C8A', '#8FA14A'];
const incomeColor = '#3B76D6';
const expenseColor = '#E05656';
const netWorthColor = '#2BA3A4';
const debtRatioColor = '#F0A23B';
const pensionReturnColor = '#F0A23B';
// 연금 차트 전용: 총액(민트) · 납입금(회색 점선, 원금 기준선) · 수익률(주황, 오른쪽 축) — 서로 겹치지 않는 색
const pensionTotalColor = '#1F9697';
const pensionPrincipalColor = '#94A3B8';
// 순수익 선: 테마의 본문색(다크 모드에서는 밝게)
const cashflowNetColor = 'rgb(var(--c-ink))';
const benchmarkColors: Record<MarketBenchmarkKey, string> = {
  kospi: '#3B76D6',
  nasdaq100: '#8B6FD6',
  sp500: '#F0A23B'
};
const appVersion = 'v0.16.1';
const LoosePie = Pie as unknown as ComponentType<any>;
const dataPaneKeys = ['uploads', 'backup', 'wealth', 'market', 'manual'] as const;
type DataPane = (typeof dataPaneKeys)[number];
const settingsPaneKeys = ['general', 'networth', 'pension', 'dashboard'] as const;
type SettingsPane = (typeof settingsPaneKeys)[number];
const assetKindLabels: Record<AssetKind, string> = {
  savings: '저축',
  investment: '투자',
  realEstate: '부동산',
  card: '카드',
  checkCard: '체크카드',
  loan: '대출',
  other: '기타'
};
const marketBenchmarkLabels: Record<MarketBenchmarkKey, string> = {
  kospi: '코스피',
  nasdaq100: '나스닥100',
  sp500: 'S&P500'
};
const koreanHolidays: Record<string, string> = {
  '2025-01-01': '신정',
  '2025-01-28': '설날',
  '2025-01-29': '설날',
  '2025-01-30': '설날',
  '2025-03-01': '삼일절',
  '2025-03-03': '대체공휴일',
  '2025-05-05': '어린이날·부처님오신날',
  '2025-05-06': '대체공휴일',
  '2025-06-06': '현충일',
  '2025-08-15': '광복절',
  '2025-10-03': '개천절',
  '2025-10-05': '추석',
  '2025-10-06': '추석',
  '2025-10-07': '추석',
  '2025-10-08': '대체공휴일',
  '2025-10-09': '한글날',
  '2025-12-25': '성탄절',
  '2026-01-01': '신정',
  '2026-02-16': '설날',
  '2026-02-17': '설날',
  '2026-02-18': '설날',
  '2026-03-01': '삼일절',
  '2026-03-02': '대체공휴일',
  '2026-05-05': '어린이날',
  '2026-05-24': '부처님오신날',
  '2026-05-25': '대체공휴일',
  '2026-06-06': '현충일',
  '2026-08-15': '광복절',
  '2026-08-17': '대체공휴일',
  '2026-09-24': '추석',
  '2026-09-25': '추석',
  '2026-09-26': '추석',
  '2026-10-03': '개천절',
  '2026-10-05': '대체공휴일',
  '2026-10-09': '한글날',
  '2026-12-25': '성탄절'
};

/** 캘린더 칸처럼 좁은 곳에 쓰는 짧은 금액 표기 (표시 전용) */
function compactWon(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 100_000_000) return `${(abs / 100_000_000).toFixed(abs >= 1_000_000_000 ? 0 : 1).replace(/\.0$/, '')}억`;
  if (abs >= 10_000) return `${(abs / 10_000).toFixed(abs >= 1_000_000 ? 0 : 1).replace(/\.0$/, '')}만`;
  return abs.toLocaleString('ko-KR');
}

function dayTextClass(date: dayjs.Dayjs) {
  const key = date.format('YYYY-MM-DD');
  if (koreanHolidays[key] || date.day() === 0) return 'text-expense';
  if (date.day() === 6) return 'text-income';
  return '';
}

function shortPeriod(period?: string) {
  if (!period) return '-';
  const [year, month] = period.split('-');
  return `${year.slice(2)}/${month}`;
}

function monthToTime(period: string) {
  return dayjs(`${period}-01`).valueOf();
}

function formatChartYear(value: number | string) {
  return dayjs(Number(value)).format('YY/MM');
}

function formatCompactMoney(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 100_000_000) return `${(value / 100_000_000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억`;
  if (absolute >= 10_000) return `${Math.round(value / 10_000).toLocaleString('ko-KR')}만`;
  return Math.round(value).toLocaleString('ko-KR');
}

/** 차트 축 눈금용: 중간 눈금(예: 5.25억)도 정확히 보이도록 소수 둘째 자리까지 */
function formatAxisMoney(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 100_000_000) return `${(value / 100_000_000).toLocaleString('ko-KR', { maximumFractionDigits: 2 })}억`;
  if (absolute >= 10_000) return `${(value / 10_000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}만`;
  return Math.round(value).toLocaleString('ko-KR');
}

function formatAccountingInput(value: string) {
  if (!value || value === '-') return value;
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount).toLocaleString('ko-KR') : value;
}

function formatKoreanMoney(value: number) {
  const rounded = Math.round(Math.abs(value));
  const billions = Math.floor(rounded / 100_000_000);
  const tenThousands = Math.floor((rounded % 100_000_000) / 10_000);
  const won = rounded % 10_000;
  const parts: string[] = [];
  if (billions) parts.push(`${billions.toLocaleString('ko-KR')}억`);
  if (tenThousands) parts.push(`${tenThousands}만`);
  if (won || !parts.length) parts.push(String(won));
  return `${value < 0 ? '-' : ''}${parts.join('')}원`;
}

function formatTruncatedBillions(value: number) {
  const truncated = Math.trunc(value / 10_000_000) / 10;
  return `${truncated.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억`;
}

function buildProjectionRange(minimum: number, maximum: number, interval: number, limit: number, decimals = 0) {
  const min = Math.min(minimum, maximum);
  const max = Math.max(minimum, maximum);
  const step = Math.max(interval, decimals ? 0.1 : 1);
  const factor = 10 ** decimals;
  const values: number[] = [];

  for (let value = min; value <= max + step / 1000 && values.length < limit; value += step) {
    values.push(Math.round(value * factor) / factor);
  }

  return values;
}

function projectionColor(index: number) {
  return pieColors[index % pieColors.length];
}

function pensionComparisonRows(
  performance: Array<{ month: string; twr: number }>,
  market: MarketBenchmarkData | null | undefined,
  dollarBasis: boolean
) {
  if (!market) return [];
  const benchmarkKeys = Object.keys(marketBenchmarkLabels) as MarketBenchmarkKey[];
  const marketByKey = Object.fromEntries(
    benchmarkKeys.map((key) => [key, new Map(market.series[key].map((row) => [row.month, row]))])
  ) as Record<MarketBenchmarkKey, Map<string, { month: string; date: string; value: number }>>;
  const fxByMonth = new Map(market.series.usdkrw.map((row) => [row.month, row.value]));
  const joined = performance
    .filter((row) => row.month <= market.completedThrough)
    .map((performanceRow) => {
      const fx = fxByMonth.get(performanceRow.month);
      const benchmarks = Object.fromEntries(benchmarkKeys.map((key) => {
        const marketRow = marketByKey[key].get(performanceRow.month);
        const value = marketRow && (key === 'kospi' || dollarBasis ? marketRow.value : fx ? marketRow.value * fx : null);
        return [key, marketRow && value != null ? { date: marketRow.date, value } : null];
      })) as Record<MarketBenchmarkKey, { date: string; value: number } | null>;
      return benchmarkKeys.every((key) => benchmarks[key])
        ? { month: performanceRow.month, pensionRaw: performanceRow.twr, benchmarks }
        : null;
    })
    .filter((row): row is NonNullable<typeof row> => row != null);
  const first = joined[0];
  if (!first) return [];
  const pensionBase = 1 + first.pensionRaw / 100;
  return joined.map((row) => ({
    month: row.month,
    xValue: monthToTime(row.month),
    pensionReturn: pensionBase > 0 ? ((1 + row.pensionRaw / 100) / pensionBase - 1) * 100 : 0,
    ...Object.fromEntries(benchmarkKeys.flatMap((key) => [
      [`${key}Return`, (row.benchmarks[key]!.value / first.benchmarks[key]!.value - 1) * 100],
      [`${key}Date`, row.benchmarks[key]!.date]
    ]))
  }));
}

function estimatedTopPercent(value: number, benchmark: WealthBenchmark | null) {
  const points = benchmark?.percentiles?.filter((row) => row.amount > 0).sort((a, b) => a.amount - b.amount) ?? [];
  if (!Number.isFinite(value) || value <= 0 || points.length < 2) return null;

  let populationPercentile: number;
  if (value <= points[0].amount) {
    populationPercentile = (value / points[0].amount) * points[0].percentile;
  } else {
    const upperIndex = points.findIndex((row) => value <= row.amount);
    if (upperIndex === -1) {
      populationPercentile = points.at(-1)!.percentile;
    } else {
      const lower = points[upperIndex - 1];
      const upper = points[upperIndex];
      const amountPosition = (Math.log(value) - Math.log(lower.amount)) / (Math.log(upper.amount) - Math.log(lower.amount));
      populationPercentile = lower.percentile + amountPosition * (upper.percentile - lower.percentile);
    }
  }
  return Math.max(0.1, Math.min(99.9, 100 - populationPercentile));
}

function maximumWealthBenchmark(benchmark: WealthBenchmark | null) {
  return benchmark?.percentiles?.filter((row) => row.amount > 0).sort((a, b) => b.amount - a.amount)[0] ?? null;
}

function exceedsWealthBenchmark(value: number, benchmark: WealthBenchmark | null) {
  const maximum = maximumWealthBenchmark(benchmark);
  return Boolean(maximum && maximum.percentile >= 99.9 && value > maximum.amount);
}

function exceedsIncompleteWealthBenchmark(value: number, benchmark: WealthBenchmark | null) {
  const maximum = maximumWealthBenchmark(benchmark);
  return Boolean(maximum && maximum.percentile < 99.9 && value > maximum.amount);
}

function formatEstimatedTopPercent(value: number, benchmark: WealthBenchmark | null) {
  const percent = estimatedTopPercent(value, benchmark);
  if (percent == null) return '백분율 산정 불가';
  if (exceedsWealthBenchmark(value, benchmark)) return '추정 상위 0.1% 미만';
  if (exceedsIncompleteWealthBenchmark(value, benchmark)) return `추정 상위 ${percent.toLocaleString('ko-KR', { maximumFractionDigits: percent < 10 ? 1 : 0 })}% 이내 · 통계 갱신 필요`;
  return `추정 상위 ${percent.toLocaleString('ko-KR', { maximumFractionDigits: percent < 10 ? 1 : 0 })}%`;
}

function formatEstimatedPercentValue(value: number, benchmark: WealthBenchmark | null) {
  const percent = estimatedTopPercent(value, benchmark);
  if (percent == null) return '-';
  if (exceedsWealthBenchmark(value, benchmark)) return '0.1% 미만';
  if (exceedsIncompleteWealthBenchmark(value, benchmark)) return `${percent.toLocaleString('ko-KR', { maximumFractionDigits: percent < 10 ? 1 : 0 })}% 이내`;
  return `${percent.toLocaleString('ko-KR', { maximumFractionDigits: percent < 10 ? 1 : 0 })}%`;
}

function formatBenchmarkDifference(value: number, reference: number) {
  const difference = value - reference;
  return `${difference >= 0 ? '+' : '-'}${formatKoreanMoney(Math.abs(difference))}`;
}

function gridMonthTicks(rows: Array<{ xValue: number }>, intervalMonths: number) {
  if (!rows.length) return [];
  const minTime = Math.min(...rows.map((row) => row.xValue));
  const maxTime = Math.max(...rows.map((row) => row.xValue));
  const safeInterval = Math.max(1, Math.round(intervalMonths || 12));
  let cursor = dayjs(minTime).date(1);
  const monthsUntilDecember = (11 - cursor.month() + 12) % 12;
  cursor = cursor.add(monthsUntilDecember, 'month');
  const ticks: number[] = [];
  while (cursor.valueOf() <= maxTime) {
    if (cursor.valueOf() >= minTime) ticks.push(cursor.valueOf());
    cursor = cursor.add(safeInterval, 'month');
  }
  return ticks;
}

/** 눈금 간격이 12개월 미만이면 분기·반기 경계(3·6·9·12월)에 맞추고, 12개월 이상이면 기존 gridMonthTicks와 같습니다. */
function gridMonthTicksFrom(rows: Array<{ xValue: number }>, intervalMonths: number) {
  const safeInterval = Math.max(1, Math.round(intervalMonths || 12));
  if (safeInterval >= 12 || !rows.length) return gridMonthTicks(rows, safeInterval);
  const minTime = Math.min(...rows.map((row) => row.xValue));
  const maxTime = Math.max(...rows.map((row) => row.xValue));
  let cursor = dayjs(minTime).date(1);
  while ((cursor.month() + 1) % safeInterval !== 0) cursor = cursor.add(1, 'month');
  const ticks: number[] = [];
  while (cursor.valueOf() <= maxTime) {
    ticks.push(cursor.valueOf());
    cursor = cursor.add(safeInterval, 'month');
  }
  return ticks;
}

function moneyGridTicks(rows: Array<{ netWorth: number }>, intervalWon: number) {
  if (!rows.length) return [];
  const unit = Math.max(100_000_000, Math.round((intervalWon || 100_000_000) / 100_000_000) * 100_000_000);
  const min = Math.min(...rows.map((row) => row.netWorth));
  const max = Math.max(...rows.map((row) => row.netWorth));
  let start = Math.floor(min / unit) * unit;
  let end = Math.ceil(max / unit) * unit;
  if (start === end) {
    start -= unit;
    end += unit;
  }
  const count = Math.round((end - start) / unit) + 1;
  return Array.from({ length: count }, (_, index) => start + index * unit);
}

function amountGridTicks(values: number[], intervalWon: number) {
  if (!values.length) return [];
  const unit = Math.max(10_000, Math.round((intervalWon || 10_000_000) / 10_000) * 10_000);
  let start = Math.floor(Math.min(...values) / unit) * unit;
  let end = Math.ceil(Math.max(...values) / unit) * unit;
  if (start === end) end += unit;
  const count = Math.round((end - start) / unit) + 1;
  return Array.from({ length: count }, (_, index) => start + index * unit);
}

/** 설정한 간격으로 눈금이 너무 적게(4개 미만) 나오면 사이에 중간 눈금을 넣습니다. (표시 전용, 최대 2번) */
function densifyTicks(ticks: number[]) {
  let result = ticks;
  for (let round = 0; round < 2 && result.length >= 2 && result.length < 4; round += 1) {
    result = result.flatMap((tick, index) => (index === 0 ? [tick] : [(result[index - 1] + tick) / 2, tick]));
  }
  return result;
}

function activeTriangleChartDot(props: { cx?: number; cy?: number; fill?: string }) {
  const { cx = 0, cy = 0, fill = pensionReturnColor } = props;
  return <path d={`M ${cx} ${cy - 8} L ${cx + 8} ${cy + 6} L ${cx - 8} ${cy + 6} Z`} fill={fill} stroke="#fff" strokeWidth={1.25} />;
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false));
  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, [query]);
  return matches;
}

function useUndoableText(initialValue: string) {
  const [value, setCurrentValue] = useState(initialValue);
  const undoStack = useRef<string[]>([]);
  const redoStack = useRef<string[]>([]);

  function setValue(nextValue: string) {
    if (nextValue === value) return;
    undoStack.current.push(value);
    if (undoStack.current.length > 100) undoStack.current.shift();
    redoStack.current = [];
    setCurrentValue(nextValue);
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return;
    const source = event.shiftKey ? redoStack : undoStack;
    const target = event.shiftKey ? undoStack : redoStack;
    const nextValue = source.current.pop();
    if (nextValue == null) return;
    event.preventDefault();
    target.current.push(value);
    setCurrentValue(nextValue);
  }

  return { value, setValue, onKeyDown };
}

export default function App() {
  const [tab, setTab] = useState<Tab>('대시보드');
  const [moreOpen, setMoreOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [asset, setAsset] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [calendarDay, setCalendarDay] = useState('');
  const [txFiltersOpen, setTxFiltersOpen] = useState(false);
  const [txType, setTxType] = useState<'' | 'expense' | 'income' | 'transfer'>('');
  const [categoryMode, setCategoryMode] = useState<'expense' | 'income'>('expense');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [categoryPeriodMode, setCategoryPeriodMode] = useState<'monthly' | 'yearly'>('monthly');
  const [categoryYear, setCategoryYear] = useState('');
  const [netWorthMode, setNetWorthMode] = useState<'monthly' | 'yearly'>('monthly');
  const [netWorthRange, setNetWorthRange] = useState<'1y' | '3y' | 'all'>('all');
  const [annualTableExpanded, setAnnualTableExpanded] = useState(false);
  const [pensionChartMode, setPensionChartMode] = useState<'savings' | 'retirement'>('savings');
  const [pensionChartView, setPensionChartView] = useState<'assets' | 'comparison'>('assets');
  const [pensionBenchmarks, setPensionBenchmarks] = useState<Record<MarketBenchmarkKey, boolean>>({ kospi: true, nasdaq100: true, sp500: true });
  const [hiddenAssetsCollapsed, setHiddenAssetsCollapsed] = useState(true);
  const [categoryPieActiveIndex, setCategoryPieActiveIndex] = useState<number | undefined>();
  const [localDataImporting, setLocalDataImporting] = useState(false);
  const [assetEditMode, setAssetEditMode] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState<number | null>(null);
  const [dataPane, setDataPane] = useState<DataPane>(() => {
    try {
      const saved = localStorage.getItem('emb-data-pane');
      return dataPaneKeys.includes(saved as DataPane) ? (saved as DataPane) : 'uploads';
    } catch {
      return 'uploads';
    }
  });
  const [settingsPane, setSettingsPane] = useState<SettingsPane>(() => {
    try {
      const saved = localStorage.getItem('emb-settings-pane');
      return settingsPaneKeys.includes(saved as SettingsPane) ? (saved as SettingsPane) : 'general';
    } catch {
      return 'general';
    }
  });
  const chooseSettingsPane = (pane: SettingsPane) => {
    setSettingsPane(pane);
    try {
      localStorage.setItem('emb-settings-pane', pane);
    } catch {
      // 기억하지 못해도 화면은 그대로 동작합니다.
    }
  };
  const chooseDataPane = (pane: DataPane) => {
    setDataPane(pane);
    try {
      localStorage.setItem('emb-data-pane', pane);
    } catch {
      // 기억하지 못해도 화면은 그대로 동작합니다.
    }
  };
  const assetEditorDirty = useRef(false);
  const setAssetEditorDirty = useCallback((dirty: boolean) => {
    assetEditorDirty.current = dirty;
  }, []);
  const narrowScreen = useMediaQuery('(max-width: 1023px)');
  const [collapsedAssetKinds, setCollapsedAssetKinds] = useState<Record<AssetKind, boolean>>({
    savings: false,
    investment: false,
    realEstate: false,
    card: false,
    checkCard: false,
    loan: false,
    other: false
  });

  const dashboard = useAsync(api.dashboard, []);
  const settings = useAsync(api.settings, []);
  // 브라우저 탭 제목 = 설정의 '이름'. 저장된 값(줄바꿈 포함)은 그대로 두고, 탭에서는 줄바꿈만 띄어쓰기로 보여 줍니다.
  useEffect(() => {
    const raw = settings.data?.appTitle;
    if (raw == null) return;
    const title = raw.replace(/\s*\r?\n\s*/g, ' ').trim() || 'EasyMoneyBook Web';
    document.title = title;
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', title);
    try {
      localStorage.setItem('emb-tab-title', title);
    } catch {
      // 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 다음 방문 때 잠깐 기본 제목이 보일 뿐입니다.
    }
  }, [settings.data?.appTitle]);
  const metadata = useAsync(api.metadata, []);
  const periods = useAsync(api.periods, []);
  const imports = useAsync(api.imports, []);
  const manualNetWorth = useAsync(api.manualNetWorth, []);
  const pensionSavings = useAsync(api.pensionSavings, []);
  const retirementPension = useAsync(api.retirementPension, []);
  const pensionPerformance = useAsync(api.pensionPerformance, []);
  const marketBenchmarks = useAsync(api.marketBenchmarks, []);
  const effectivePeriod = selectedPeriod || dashboard.data?.summary.latestPeriod || periods.data?.[0] || '';
  const categoryExpense = useAsync(() => api.categoryExpense(effectivePeriod, categoryMode), [categoryMode, effectivePeriod]);
  const effectiveCategoryYear = categoryYear || effectivePeriod.slice(0, 4);
  const annualCategory = useAsync(() => api.annualCategories(effectiveCategoryYear, categoryMode), [effectiveCategoryYear, categoryMode]);

  const transactionQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (effectivePeriod) params.set('period', effectivePeriod);
    if (search) params.set('q', search);
    if (category) params.set('category', category);
    if (asset) params.set('asset', asset);
    if (txType) params.set('type', txType);
    if (sortBy) params.set('sortBy', sortBy);
    params.set('limit', '2000');
    return `?${params.toString()}`;
  }, [asset, category, effectivePeriod, search, sortBy, txType]);
  const transactions = useAsync(() => api.transactions(transactionQuery), [transactionQuery]);
  const previousPeriod = effectivePeriod ? dayjs(`${effectivePeriod}-01`).subtract(1, 'month').format('YYYY-MM') : '';
  const previousMonthExpenses = useAsync(
    () => (tab === '통계' && previousPeriod ? api.transactions(`?period=${previousPeriod}&type=expense&limit=2000`) : Promise.resolve([] as Transaction[])),
    [previousPeriod, tab]
  );
  const calendarTransactionQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (effectivePeriod) params.set('period', effectivePeriod);
    params.set('limit', '2000');
    return `?${params.toString()}`;
  }, [effectivePeriod]);
  const calendarTransactions = useAsync(() => api.transactions(calendarTransactionQuery), [calendarTransactionQuery]);
  const categoryDetailQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (categoryPeriodMode === 'yearly' && effectiveCategoryYear) {
      params.set('from', `${effectiveCategoryYear}-01-01`);
      params.set('to', `${effectiveCategoryYear}-12-31T23:59:59`);
    } else if (effectivePeriod) params.set('period', effectivePeriod);
    if (selectedCategory) params.set('category', selectedCategory);
    params.set('type', categoryMode);
    params.set('limit', '2000');
    return `?${params.toString()}`;
  }, [categoryMode, effectivePeriod, selectedCategory, categoryPeriodMode, effectiveCategoryYear]);
  const categoryDetails = useAsync(() => api.transactions(categoryDetailQuery), [categoryDetailQuery]);

  async function refreshAll() {
    await Promise.all([
      dashboard.reload(),
      settings.reload(),
      metadata.reload(),
      periods.reload(),
      imports.reload(),
      manualNetWorth.reload(),
      pensionSavings.reload(),
      retirementPension.reload(),
      pensionPerformance.reload(),
      marketBenchmarks.reload(),
      categoryExpense.reload(),
      annualCategory.reload(),
      transactions.reload(),
      calendarTransactions.reload(),
      categoryDetails.reload()
    ]);
  }

  async function upload(file: File) {
    await api.uploadExcel(file);
    await refreshAll();
  }

  const categoryOptions = metadata.data?.categories ?? [];
  const assetOptions = metadata.data?.assets ?? [];
  const periodOptions = periods.data?.length ? periods.data : dashboard.data?.summary.latestPeriod ? [dashboard.data.summary.latestPeriod] : [];
  const recent = dashboard.data?.recent ?? [];
  const selectedMonthRows = calendarTransactions.data ?? [];
  const calendarSummary = useMemo(
    () =>
      selectedMonthRows.reduce(
        (acc, row) => {
          if (row.type === 'income') acc.income += row.amount;
          if (row.type === 'expense') acc.expense += -row.amount;
          return acc;
        },
        { income: 0, expense: 0 }
      ),
    [selectedMonthRows]
  );
  const netWorthRows = useMemo(() => {
    const rows =
      netWorthMode === 'monthly'
        ? dashboard.data?.assetLine ?? []
        : (dashboard.data?.assetLineYearly ?? []).map((row) => ({ month: row.month ?? `${row.year}-12`, netWorth: row.netWorth, isManual: row.isManual }));
    const ratioRows =
      netWorthMode === 'monthly'
        ? dashboard.data?.debtRatioLine ?? []
        : (dashboard.data?.debtRatioLineYearly ?? []).map((row) => ({ month: row.month ?? `${row.year}-12`, debtRatio: row.debtRatio }));
    const ratioByMonth = new Map(ratioRows.map((row) => [row.month, row.debtRatio]));
    return rows.map((row, index) => ({
      ...row,
      xValue: monthToTime(row.month),
      debtRatio: ratioByMonth.get(row.month) ?? 0,
      delta: index === 0 ? null : row.netWorth - rows[index - 1].netWorth
    }));
  }, [dashboard.data?.assetLine, dashboard.data?.assetLineYearly, dashboard.data?.debtRatioLine, dashboard.data?.debtRatioLineYearly, netWorthMode]);
  const annualNetWorthSummary = useMemo(
    () =>
      netWorthMode === 'yearly'
        ? netWorthRows.map((row, index) => {
            const previous = netWorthRows[index - 1];
            const increase = previous ? row.netWorth - previous.netWorth : null;
            const growthRate = previous && previous.netWorth !== 0 && increase != null ? (increase / Math.abs(previous.netWorth)) * 100 : null;
            return { ...row, increase, growthRate };
          })
        : [],
    [netWorthMode, netWorthRows]
  );
  const categoryPieRows = (categoryExpense.data?.rows ?? []).map((row, index) => ({ ...row, color: pieColors[index % pieColors.length] }));
  const chartGridXMonths = settings.data?.chartGridXMonths ?? 12;
  const chartGridYWon = settings.data?.chartGridYWon ?? 100_000_000;
  // 차트에 보이는 기간 (월간 보기에서만 1년·3년 선택, 표시 전용)
  const netWorthVisibleRows = useMemo(() => {
    if (netWorthMode !== 'monthly' || netWorthRange === 'all' || !netWorthRows.length) return netWorthRows;
    const last = netWorthRows[netWorthRows.length - 1].month;
    const first = dayjs(`${last}-01`).subtract(netWorthRange === '1y' ? 12 : 36, 'month').format('YYYY-MM');
    return netWorthRows.filter((row) => row.month >= first);
  }, [netWorthMode, netWorthRange, netWorthRows]);
  // 순자산 변화 요약: 최근 달 vs 설정한 '직전 N년 M개월' 전 (월별 데이터 기준, 그 달이 없으면 그 이전 가장 가까운 달)
  const changeYears = settings.data?.netWorthChangeYears ?? 0;
  const changeMonths = settings.data?.netWorthChangeMonths ?? 1;
  const netWorthRangeChange = useMemo(() => {
    const monthly = dashboard.data?.assetLine ?? [];
    if (monthly.length < 2) return null;
    const last = monthly[monthly.length - 1];
    const span = Math.max(1, changeYears * 12 + changeMonths);
    const target = dayjs(`${last.month}-01`).subtract(span, 'month').format('YYYY-MM');
    const base = [...monthly].reverse().find((row) => row.month <= target);
    const label = [changeYears ? `${changeYears}년` : '', changeMonths ? `${changeMonths}개월` : ''].filter(Boolean).join(' ');
    if (!base) return { label, missing: true as const, target, to: last.month };
    const amount = last.netWorth - base.netWorth;
    return { label, missing: false as const, amount, rate: base.netWorth ? (amount / Math.abs(base.netWorth)) * 100 : null, from: base.month, to: last.month };
  }, [changeMonths, changeYears, dashboard.data?.assetLine]);
  // 짧은 기간은 X축 눈금 간격을 줄여서 날짜가 보이게 합니다 (설정값보다 촘촘해지기만 함)
  const netWorthXInterval = netWorthMode === 'monthly' && netWorthRange === '1y' ? Math.min(chartGridXMonths, 3) : netWorthMode === 'monthly' && netWorthRange === '3y' ? Math.min(chartGridXMonths, 6) : chartGridXMonths;
  const netWorthXTicks = useMemo(() => gridMonthTicksFrom(netWorthVisibleRows, netWorthXInterval), [netWorthXInterval, netWorthVisibleRows]);
  const netWorthYTicks = useMemo(() => densifyTicks(moneyGridTicks(netWorthVisibleRows, chartGridYWon)), [chartGridYWon, netWorthVisibleRows]);
  const savingsPensionRows = useMemo(
    () =>
      (dashboard.data?.pensionLine ?? []).map((row) => ({
        ...row,
        xValue: monthToTime(row.month),
        returnRate: row.principal ? (row.profit / row.principal) * 100 : 0
      })),
    [dashboard.data?.pensionLine]
  );
  const retirementPensionRows = useMemo(() => {
    let principal = 0;
    let profit = 0;
    return [...(retirementPension.data?.rows ?? [])]
      .reverse()
      .map((row) => {
        principal += row.principal;
        profit += row.profit;
        return {
          month: row.period,
          principal,
          profit,
          total: principal + profit,
          xValue: monthToTime(row.period),
          returnRate: principal ? (profit / principal) * 100 : 0
        };
      });
  }, [retirementPension.data?.rows]);
  const pensionRows = pensionChartMode === 'savings' ? savingsPensionRows : retirementPensionRows;
  const pensionChartGridXMonths = settings.data?.pensionChartGridXMonths ?? 12;
  const pensionChartGridYWon = settings.data?.pensionChartGridYWon ?? 10_000_000;
  const pensionXTicks = useMemo(() => gridMonthTicks(pensionRows, pensionChartGridXMonths), [pensionChartGridXMonths, pensionRows]);
  const pensionYTicks = useMemo(
    () => densifyTicks(amountGridTicks(pensionRows.flatMap((row) => [row.principal, row.total]), pensionChartGridYWon)),
    [pensionChartGridYWon, pensionRows]
  );
  const selectedPensionPerformance = pensionChartMode === 'savings' ? pensionPerformance.data?.savings ?? [] : pensionPerformance.data?.retirement ?? [];
  const pensionComparison = useMemo(
    () => pensionComparisonRows(selectedPensionPerformance, marketBenchmarks.data, settings.data?.usIndexDollarBasis ?? false),
    [marketBenchmarks.data, selectedPensionPerformance, settings.data?.usIndexDollarBasis]
  );
  const pensionComparisonXTicks = useMemo(() => gridMonthTicks(pensionComparison, pensionChartGridXMonths), [pensionChartGridXMonths, pensionComparison]);

  const calendarCells = useMemo(() => {
    if (!effectivePeriod) return [];
    const first = dayjs(`${effectivePeriod}-01`);
    const start = first.subtract(first.day(), 'day');
    const totals = new Map<string, { income: number; expense: number; transfer: number }>();
    for (const row of calendarTransactions.data ?? []) {
      const day = row.date.slice(0, 10);
      const current = totals.get(day) ?? { income: 0, expense: 0, transfer: 0 };
      current[row.type] += row.type === 'expense' ? -row.amount : row.amount;
      totals.set(day, current);
    }
    return Array.from({ length: 42 }, (_, index) => {
      const date = start.add(index, 'day');
      return {
        date,
        key: date.format('YYYY-MM-DD'),
        currentMonth: date.format('YYYY-MM') === effectivePeriod,
        totals: totals.get(date.format('YYYY-MM-DD')) ?? { income: 0, expense: 0, transfer: 0 }
      };
    });
  }, [effectivePeriod, calendarTransactions.data]);
  const calendarMaxExpense = Math.max(1, ...calendarCells.filter((cell) => cell.currentMonth).map((cell) => cell.totals.expense));
  const todayKey = dayjs().format('YYYY-MM-DD');
  // 캘린더 오른쪽 상세: 선택한 날 → 없으면 (그 달이 이번 달이면) 오늘 → 아니면 거래가 있는 마지막 날
  const activeCalendarDay = useMemo(() => {
    if (calendarDay && calendarDay.startsWith(effectivePeriod)) return calendarDay;
    if (todayKey.startsWith(effectivePeriod)) return todayKey;
    const withData = calendarCells.filter((cell) => cell.currentMonth && (cell.totals.income || cell.totals.expense || cell.totals.transfer));
    return withData.length ? withData[withData.length - 1].key : '';
  }, [calendarCells, calendarDay, effectivePeriod, todayKey]);

  return (
    <div className={dark ? 'dark' : ''}>
      <div className="moneybook-shell min-h-screen bg-[rgb(var(--c-canvas))] text-zinc-950 antialiased dark:bg-zinc-950 dark:text-zinc-50">
        <aside className="desktop-sidebar">
          <div className="sidebar-brand"><BookOpen size={25} /><span>{settings.data?.appTitle ?? 'EasyMoneyBook Web'}</span></div>
          <p className="sidebar-subtitle">{settings.data?.appSubtitle ?? '편한가계부 Excel 백업 분석 공간'}</p>
          <nav aria-label="주 메뉴">
            {navGroups.map((group) => (
              <div key={group.label} className="sidebar-group">
                <p className="sidebar-group-label">{group.label}</p>
                {group.items.map((item) => {
                  const Icon = tabIcons[tabs.indexOf(item)];
                  return <button key={item} aria-current={tab === item ? 'page' : undefined} className={`sidebar-link ${tab === item ? 'is-active' : ''}`} onClick={() => { setTab(item); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Icon size={18} strokeWidth={1.7} /><span>{item}</span></button>;
                })}
              </div>
            ))}
          </nav>
          <div className="sidebar-footer"><span className="status-dot" />내 브라우저에 보관<span>{appVersion}</span></div>
        </aside>
        <header className="app-header sticky top-0 z-10 border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-semibold tracking-normal">{tab}</h1>
                  <span className="header-version text-[10px] text-zinc-400">{appVersion}</span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{dashboard.data?.summary.latestPeriod ? `${dashboard.data.summary.latestPeriod.replace('-', '. ')} 기준` : '나의 자산 기록'}</p>
              </div>
              <div className="flex items-center gap-2">
                <UploadDropzone onUpload={upload} compact />
                <button title={dark ? '라이트모드' : '다크모드'} aria-label={dark ? '라이트모드' : '다크모드'} className="theme-button" onClick={() => setDark((value) => !value)}>
                  {dark ? <Sun size={19} /> : <Moon size={19} />}
                </button>
              </div>
            </div>
          </div>
        </header>
        <nav className="mobile-navigation" aria-label="모바일 메뉴">
          {mobilePrimaryTabs.map((item) => {
            const Icon = tabIcons[tabs.indexOf(item)];
            return <button key={item} aria-current={tab === item ? 'page' : undefined} className={tab === item ? 'is-active' : ''} onClick={() => { setTab(item); setMoreOpen(false); window.scrollTo({ top: 0 }); }}><Icon size={21} /><span>{item}</span></button>;
          })}
          <button aria-expanded={moreOpen} aria-label="더보기" className={moreOpen || !mobilePrimaryTabs.includes(tab) ? 'is-active' : ''} onClick={() => setMoreOpen(!moreOpen)}>{moreOpen ? <X size={21} /> : <MoreHorizontal size={21} />}<span>더보기</span></button>
        </nav>
        {moreOpen && <div className="mobile-more"><button className="more-backdrop" aria-label="메뉴 닫기" onClick={() => setMoreOpen(false)} /><nav aria-label="추가 메뉴">{tabs.filter(item => !mobilePrimaryTabs.includes(item)).map(item => { const Icon = tabIcons[tabs.indexOf(item)]; return <button key={item} onClick={() => { setTab(item); setMoreOpen(false); window.scrollTo({ top: 0 }); }}><Icon size={20} />{item}</button>; })}</nav></div>}

        <main className="app-main mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <UpdateNotice currentVersion={appVersion} />
          {!dashboard.loading && !dashboard.data?.summary.latestPeriod && (
            <section className="mb-5 flex flex-col gap-4 rounded-lg border border-zinc-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <h2 className="text-base font-semibold">내 로컬 가계부 데이터 불러오기</h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">데이터는 이 브라우저에만 저장되며 GitHub나 외부 서버로 전송되지 않습니다.</p>
              </div>
              <label className={`inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-white ${localDataImporting ? 'pointer-events-none opacity-50' : ''}`}>
                {localDataImporting ? '불러오는 중...' : '데이터 파일 선택'}
                <input
                  className="hidden"
                  type="file"
                  accept="application/json,.json"
                  disabled={localDataImporting}
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    event.currentTarget.value = '';
                    if (!file) return;
                    setLocalDataImporting(true);
                    try {
                      const result = await api.importLegacyData(file);
                      await refreshAll();
                      window.alert(`${result.count.toLocaleString()}건의 거래 데이터를 불러왔습니다.`);
                    } catch (error) {
                      window.alert(error instanceof Error ? error.message : '데이터를 불러오지 못했습니다.');
                    } finally {
                      setLocalDataImporting(false);
                    }
                  }}
                />
              </label>
            </section>
          )}
          {tab === '대시보드' && (
            <div className="dashboard-layout">
              <WealthOverview data={dashboard.data} assets={metadata.data?.assets} hideAllocationAmounts={settings.data?.hideAllocationAmounts ?? false} />
              <section className="cashflow-panel rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2><TitleIcon icon={Table2} />최근 12개월 수입·지출·순자산</h2>
                  {dashboard.data?.summary.latestPeriod && <span className="text-[11px] text-zinc-400">{dayjs(`${dashboard.data.summary.latestPeriod}-01`).subtract(11, 'month').format('YYYY.MM')} – {dayjs(`${dashboard.data.summary.latestPeriod}-01`).format('YYYY.MM')}</span>}
                </div>
                <div className="cashflow-scroll">
                  <table className="cashflow-table w-full text-right">
                    <thead><tr><th scope="col" className="text-left">월</th><th scope="col">수입</th><th scope="col">지출</th><th scope="col">순수익</th><th scope="col">순자산</th></tr></thead>
                    <tbody>
                      {(dashboard.data?.monthlyCashflow ?? []).map(row => <tr key={row.month}>
                        <th scope="row" className="text-left">{dayjs(`${row.month}-01`).format('YYYY.MM')}</th>
                        <td className="text-income">{row.hasData ? formatMoney(row.income) : '—'}</td>
                        <td className="text-expense">{row.hasData ? formatMoney(row.expense) : '—'}</td>
                        <td className={`font-semibold ${row.net < 0 ? 'text-expense' : 'text-gain'}`}>{row.hasData ? formatMoney(row.net) : '—'}</td>
                        <td className="font-semibold text-zinc-900 dark:text-zinc-100">{(() => {
                          const point = dashboard.data?.assetLine.find(point => point.month === row.month);
                          return point ? formatMoney(point.netWorth) : '—';
                        })()}</td>
                      </tr>)}
                      {!dashboard.data?.monthlyCashflow?.length && <tr><td colSpan={5} className="py-8 text-center text-zinc-400">{dashboard.loading ? '불러오는 중...' : '업로드된 월별 데이터가 없습니다.'}</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
              {(() => {
                // 최근 월 카드: 전월 대비 배지 + 최근 12개월 막대 (표시 전용, monthlyCashflow 값만 읽음)
                const months = dashboard.data?.monthlyCashflow ?? [];
                const latest = months[0];
                const previous = months[1];
                const change = (current?: number, before?: number) => (current == null || before == null || !before ? null : ((current - before) / Math.abs(before)) * 100);
                const text = (value: number | null) => (value == null ? '' : `${value > 0 ? '+' : ''}${value.toFixed(1)}%`);
                const series = (key: 'income' | 'expense' | 'net') => [...months].reverse().filter((row) => row.hasData).map((row) => row[key]);
                const incomeChange = change(latest?.income, previous?.income);
                const expenseChange = change(latest?.expense, previous?.expense);
                const netChange = change(latest?.net, previous?.net);
                const period = shortPeriod(dashboard.data?.summary.latestPeriod);
                return (
                  <div className="monthly-summary grid gap-4 md:grid-cols-3">
                    <StatCard label={`최근 월 수입 (${period})`} value={formatMoney(dashboard.data?.summary.monthIncome ?? 0)} tone="blue" delta={{ value: incomeChange, text: text(incomeChange), tone: incomeChange == null ? 'neutral' : incomeChange >= 0 ? 'good' : 'bad', hint: '전월 대비' }} bars={series('income')} />
                    <StatCard label={`최근 월 지출 (${period})`} value={formatMoney(dashboard.data?.summary.monthExpense ?? 0)} tone="red" delta={{ value: expenseChange, text: text(expenseChange), tone: expenseChange == null ? 'neutral' : expenseChange <= 0 ? 'good' : 'bad', hint: '전월 대비' }} bars={series('expense')} />
                    <StatCard label={`최근 월 순수익 (${period})`} value={formatMoney(dashboard.data?.summary.monthNet ?? 0)} tone="green" delta={{ value: netChange, text: text(netChange), tone: netChange == null ? 'neutral' : netChange >= 0 ? 'good' : 'bad', hint: '전월 대비' }} bars={series('net')} />
                  </div>
                );
              })()}

              <div className="spending-charts grid gap-5 xl:grid-cols-2">
                <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h2><TitleIcon icon={ChartPie} tone="expense" />카테고리별 지출</h2>
                    <span className="period-chip">{dashboard.data?.summary.latestPeriod || '데이터 없음'}</span>
                  </div>
                  <CategoryBreakdown rows={dashboard.data?.categoryPie ?? []} colors={pieColors} limit={7} />
                </section>
                <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2><TitleIcon icon={ChartColumn} tone="income" />월별 수입/지출</h2>
                    <div className="stats-legend">
                      <span><i style={{ background: incomeColor }} />수입</span>
                      <span><i style={{ background: expenseColor }} />지출</span>
                      <span><i style={{ background: cashflowNetColor }} />순수익</span>
                    </div>
                  </div>
                  <div className="h-72">
                    <ResponsiveContainer>
                      <ComposedChart data={[...(dashboard.data?.monthlyCashflow ?? [])].reverse()} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
                        <CartesianGrid stroke="#E8ECEF" vertical={false} />
                        <XAxis dataKey="month" axisLine={false} tickLine={false} interval={0} tickFormatter={(value) => (String(value).endsWith('-01') ? `${String(value).slice(2, 4)}.1월` : `${Number(String(value).slice(5, 7))}월`)} tick={{ fontSize: 10.5, fill: '#8A94A0' }} />
                        <YAxis axisLine={false} tickLine={false} width={52} tickFormatter={(value) => formatAxisMoney(Number(value))} tick={{ fontSize: 11, fill: '#8A94A0' }} />
                        <ReferenceLine y={0} stroke="#D5DCE2" />
                        <Tooltip cursor={{ fill: 'rgb(128 128 128 / .07)' }} content={<SeriesTooltip names={{ income: '수입', expense: '지출', net: '순수익' }} formatLabel={(label) => (label ? dayjs(`${label}-01`).format('YYYY년 M월') : '')} />} />
                        <Bar dataKey="income" fill={incomeColor} name="수입" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
                        <Bar dataKey="expense" fill={expenseColor} name="지출" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
                        <Line type="linear" dataKey="net" stroke={cashflowNetColor} strokeWidth={2} name="순수익" dot={false} activeDot={{ r: 4, fill: cashflowNetColor, strokeWidth: 0 }} isAnimationActive={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              </div>

              <section className="networth-panel rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                  <h2><TitleIcon icon={TrendingUp} />{netWorthMode === 'monthly' ? '월별' : '연별'} 순자산 변화</h2>
                  <div className="flex flex-wrap items-center gap-2">
                  {netWorthMode === 'monthly' && (
                    <div className="range-toggle" role="radiogroup" aria-label="기간">
                      {([['1y', '1년'], ['3y', '3년'], ['all', '전체']] as const).map(([value, label]) => (
                        <button key={value} type="button" role="radio" aria-checked={netWorthRange === value} className={netWorthRange === value ? 'is-active' : ''} onClick={() => setNetWorthRange(value)}>{label}</button>
                      ))}
                    </div>
                  )}
                  <div className="flex rounded-lg bg-zinc-100 p-1 text-xs dark:bg-zinc-800">
                    <button className={`rounded-md px-3 py-1.5 font-semibold ${netWorthMode === 'monthly' ? 'seg-active' : 'text-zinc-500'}`} onClick={() => setNetWorthMode('monthly')}>월간</button>
                    <button className={`rounded-md px-3 py-1.5 font-semibold ${netWorthMode === 'yearly' ? 'seg-active' : 'text-zinc-500'}`} onClick={() => setNetWorthMode('yearly')}>연간</button>
                  </div>
                  </div>
                </div>
                {netWorthRangeChange && (
                  <div className="range-summary">
                    <em className="range-summary-tag">직전 {netWorthRangeChange.label}</em>
                    {netWorthRangeChange.missing ? (
                      <span>{dayjs(`${netWorthRangeChange.target}-01`).format('YYYY.MM')} 이전 기록이 없어 비교할 수 없어요</span>
                    ) : (
                      <>
                        <span>{dayjs(`${netWorthRangeChange.from}-01`).format('YYYY.MM')} → {dayjs(`${netWorthRangeChange.to}-01`).format('YYYY.MM')}</span>
                        <strong className={netWorthRangeChange.amount < 0 ? 'text-expense' : 'text-gain'}>{netWorthRangeChange.amount > 0 ? '+' : ''}{formatMoney(netWorthRangeChange.amount)}</strong>
                        {netWorthRangeChange.rate != null && <small className={netWorthRangeChange.amount < 0 ? 'text-expense' : 'text-gain'}>({netWorthRangeChange.rate > 0 ? '+' : ''}{netWorthRangeChange.rate.toFixed(1)}%)</small>}
                      </>
                    )}
                    <button type="button" className="link-button" onClick={() => { chooseSettingsPane('networth'); setTab('설정'); window.scrollTo({ top: 0 }); }}>기간 바꾸기</button>
                  </div>
                )}
                <div className="h-72">
                  <ResponsiveContainer>
                    <ComposedChart data={netWorthVisibleRows} margin={{ top: 14, right: 4, bottom: 8, left: 0 }}>
                      <defs><linearGradient id="wealth-wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={netWorthColor} stopOpacity={0.16} /><stop offset="100%" stopColor={netWorthColor} stopOpacity={0.01} /></linearGradient></defs>
                      <CartesianGrid stroke="transparent" />
                      <XAxis
                        dataKey="xValue"
                        type="number"
                        scale="time"
                        domain={['dataMin', 'dataMax']}
                        ticks={netWorthXTicks}
                        tickFormatter={formatChartYear}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#8A94A0' }}
                      />
                      <YAxis
                        yAxisId="netWorth"
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(value) => formatAxisMoney(Number(value))}
                        ticks={netWorthYTicks}
                        domain={[netWorthYTicks[0] ?? 'auto', netWorthYTicks[netWorthYTicks.length - 1] ?? 'auto']}
                        tick={{ fontSize: 10, fill: '#8A94A0' }}
                        width={92}
                      />
                      <YAxis yAxisId="debtRatio" orientation="right" axisLine={false} tickLine={false} tickFormatter={(value) => `${Number(value).toFixed(0)}%`} tick={{ fontSize: 10, fill: '#8A94A0' }} width={46} />
                      {netWorthXTicks.map((tick) => (
                        <ReferenceLine key={`x-${tick}`} x={tick} yAxisId="netWorth" stroke="#D5DCE2" strokeDasharray="4 7" strokeOpacity={0.55} />
                      ))}
                      {netWorthYTicks.map((tick) => (
                        <ReferenceLine key={`y-${tick}`} y={tick} yAxisId="netWorth" stroke="#D5DCE2" strokeDasharray="4 7" strokeOpacity={0.55} />
                      ))}
                      <Tooltip cursor={{ stroke: '#A3ADB8', strokeDasharray: '3 5' }} content={<NetWorthTooltip mode={netWorthMode} />} />
                      <Area yAxisId="netWorth" type="linear" dataKey="netWorth" stroke={netWorthColor} fill="url(#wealth-wash)" strokeWidth={2.5} name="순자산" dot={false} activeDot={{ r: 6, strokeWidth: 3, stroke: 'var(--panel)', fill: netWorthColor }} />
                      <Line yAxisId="debtRatio" type="linear" dataKey="debtRatio" stroke={debtRatioColor} strokeWidth={1.75} strokeDasharray="5 5" name="부채율" dot={false} activeDot={activeTriangleChartDot} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-key"><span><i style={{ background: netWorthColor }} />순자산 <small>왼쪽 축</small></span><span><i className="dashed" style={{ borderColor: debtRatioColor }} />부채율 <small>오른쪽 축</small></span></div>
                {netWorthMode === 'yearly' && annualNetWorthSummary.length > 0 && (
                  <div className="-mx-4 mt-4 border-t border-zinc-100 dark:border-zinc-800">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                      <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">연도별 순자산 증감</h3>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-zinc-400">각 연도의 마지막 업데이트 월 기준</span>
                        {annualNetWorthSummary.length > 5 && (
                          <button
                            className="rounded-md border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                            onClick={() => setAnnualTableExpanded((current) => !current)}
                          >
                            {annualTableExpanded ? '접기' : '전체 보기'}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className={annualTableExpanded ? 'overflow-x-auto' : 'max-h-[264px] overflow-auto'}>
                      <table className="w-full min-w-[620px] text-sm">
                        <thead className="sticky top-0 z-[1] bg-zinc-50 text-xs font-semibold text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                          <tr>
                            <th className="px-4 py-3 text-left">기준 시점</th>
                            <th className="px-4 py-3 text-right">기말 순자산</th>
                            <th className="px-4 py-3 text-right">증가율</th>
                            <th className="px-4 py-3 text-right">증가액</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...annualNetWorthSummary].reverse().map((row) => {
                            const changeClass = row.increase == null ? 'text-zinc-400' : row.increase >= 0 ? 'text-gain' : 'text-expense';
                            return (
                              <tr key={row.month} className="border-t border-zinc-100 dark:border-zinc-800">
                                <td className="px-4 py-3 font-medium">{dayjs(`${row.month}-01`).format('YYYY. MM.')}</td>
                                <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatMoney(row.netWorth)}</td>
                                <td className={`px-4 py-3 text-right font-semibold tabular-nums ${changeClass}`}>
                                  {row.growthRate == null ? '-' : `${row.growthRate.toFixed(2)}%`}
                                </td>
                                <td className={`px-4 py-3 text-right font-semibold tabular-nums ${changeClass}`}>
                                  {row.increase == null ? '-' : formatMoney(row.increase)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>

              <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2><TitleIcon icon={Landmark} tone="warn" />{pensionChartMode === 'savings' ? '연금저축' : '퇴직연금'}</h2>
                    <div className="flex rounded-lg bg-zinc-100 p-1 text-xs dark:bg-zinc-800">
                      <button className={`rounded-md px-3 py-1.5 font-semibold ${pensionChartView === 'assets' ? 'seg-active' : 'text-zinc-500'}`} onClick={() => setPensionChartView('assets')}>기존 보기</button>
                      <button className={`rounded-md px-3 py-1.5 font-semibold ${pensionChartView === 'comparison' ? 'seg-active' : 'text-zinc-500'}`} onClick={() => setPensionChartView('comparison')}>지수 비교</button>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex rounded-lg bg-zinc-100 p-1 text-xs dark:bg-zinc-800">
                      <button className={`rounded-md px-3 py-1.5 font-semibold ${pensionChartMode === 'savings' ? 'seg-active' : 'text-zinc-500'}`} onClick={() => setPensionChartMode('savings')}>연금저축</button>
                      <button className={`rounded-md px-3 py-1.5 font-semibold ${pensionChartMode === 'retirement' ? 'seg-active' : 'text-zinc-500'}`} onClick={() => setPensionChartMode('retirement')}>퇴직연금</button>
                    </div>
                    {pensionChartView === 'comparison' && (
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="flex flex-wrap items-center justify-end gap-1.5 text-xs">
                          {(Object.keys(marketBenchmarkLabels) as MarketBenchmarkKey[]).map((key) => (
                            <button
                              key={key}
                              aria-pressed={pensionBenchmarks[key]}
                              className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-semibold transition-colors ${pensionBenchmarks[key] ? 'border-zinc-200 bg-white text-zinc-800 shadow-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100' : 'border-transparent bg-zinc-100 text-zinc-400 dark:bg-zinc-800'}`}
                              onClick={() => setPensionBenchmarks((current) => ({ ...current, [key]: !current[key] }))}
                            >
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: pensionBenchmarks[key] ? benchmarkColors[key] : '#b4b4ba' }} />
                              {marketBenchmarkLabels[key]}
                            </button>
                          ))}
                        </div>
                        <span className="min-h-4 text-[11px] font-medium text-zinc-400">미국 지수: {settings.data?.usIndexDollarBasis ? '달러 기준' : '원화 환산'}</span>
                      </div>
                    )}
                    {pensionChartView === 'assets' && pensionRows.length > 0 && <div className="flex flex-wrap justify-end gap-x-4 gap-y-1 text-xs">
                      <span className="pension-key text-zinc-500"><i className="is-dashed" style={{ borderColor: pensionPrincipalColor }} />납입금 <strong className="ml-1 text-zinc-700 dark:text-zinc-200">{formatMoney(pensionRows[pensionRows.length - 1].principal)}</strong></span>
                      <span className="pension-key text-zinc-500"><i style={{ background: pensionTotalColor }} />총액 <strong className="ml-1 text-accent">{formatMoney(pensionRows[pensionRows.length - 1].total)}</strong></span>
                      <span className="pension-key text-zinc-500">수익 <strong className={`ml-1 ${pensionRows[pensionRows.length - 1].profit < 0 ? 'text-expense' : 'text-gain'}`}>{formatMoney(pensionRows[pensionRows.length - 1].profit)}</strong></span>
                      <span className="pension-key text-zinc-500"><i style={{ background: pensionReturnColor }} />수익률 <span className="ml-1 text-[10.5px]">오른쪽 축</span></span>
                    </div>}
                  </div>
                </div>
                {pensionChartView === 'assets' && pensionRows.length > 0 ? (
                  <div className="h-72">
                    <ResponsiveContainer>
                      <ComposedChart data={pensionRows} margin={{ top: 14, right: 4, bottom: 8, left: 0 }}>
                        <defs><linearGradient id="pension-wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={pensionTotalColor} stopOpacity={0.22} /><stop offset="100%" stopColor={pensionTotalColor} stopOpacity={0.02} /></linearGradient></defs>
                        <CartesianGrid stroke="transparent" />
                        <XAxis
                          dataKey="xValue"
                          type="number"
                          scale="time"
                          domain={['dataMin', 'dataMax']}
                          ticks={pensionXTicks}
                          tickFormatter={formatChartYear}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: '#8A94A0' }}
                        />
                        <YAxis yAxisId="amount" axisLine={false} tickLine={false} ticks={pensionYTicks} domain={[pensionYTicks[0] ?? 'auto', pensionYTicks[pensionYTicks.length - 1] ?? 'auto']} tickFormatter={(value) => formatAxisMoney(Number(value))} tick={{ fontSize: 10, fill: '#8A94A0' }} width={62} />
                        <YAxis yAxisId="returnRate" orientation="right" axisLine={false} tickLine={false} tickFormatter={(value) => `${Number(value).toFixed(0)}%`} tick={{ fontSize: 10, fill: pensionReturnColor }} width={48} />
                        {pensionXTicks.map((tick) => <ReferenceLine key={`pension-x-${tick}`} x={tick} yAxisId="amount" stroke="#D5DCE2" strokeDasharray="4 7" strokeOpacity={0.55} />)}
                        {pensionYTicks.map((tick) => <ReferenceLine key={`pension-y-${tick}`} y={tick} yAxisId="amount" stroke="#D5DCE2" strokeDasharray="4 7" strokeOpacity={0.55} />)}
                        <Tooltip cursor={{ stroke: '#A3ADB8', strokeDasharray: '3 5' }} content={<PensionTooltip />} />
                        <Line yAxisId="amount" type="linear" dataKey="principal" stroke={pensionPrincipalColor} strokeWidth={2} strokeDasharray="6 4" name="납입금" dot={false} activeDot={{ r: 5, fill: pensionPrincipalColor, strokeWidth: 0 }} />
                        <Area yAxisId="amount" type="linear" dataKey="total" fill="url(#pension-wash)" stroke={pensionTotalColor} strokeWidth={2.75} name="총액" dot={false} activeDot={{ r: 6, stroke: 'rgb(var(--c-surface))', strokeWidth: 3, fill: pensionTotalColor }} />
                        <Line yAxisId="returnRate" type="linear" dataKey="returnRate" stroke={pensionReturnColor} strokeWidth={1.5} strokeOpacity={0.6} name="수익률" dot={false} activeDot={activeTriangleChartDot} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                ) : pensionChartView === 'comparison' && pensionComparison.length > 1 ? (
                  <div>
                    <div className="h-72">
                      <ResponsiveContainer>
                        <LineChart data={pensionComparison}>
                          <CartesianGrid vertical={false} stroke="#D5DCE2" strokeDasharray="4 7" strokeOpacity={0.55} />
                          <XAxis dataKey="xValue" type="number" scale="time" domain={['dataMin', 'dataMax']} ticks={pensionComparisonXTicks} tickFormatter={formatChartYear} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8A94A0' }} />
                          <YAxis axisLine={false} tickLine={false} tickFormatter={(value) => `${Number(value).toFixed(0)}%`} tick={{ fontSize: 10, fill: '#8A94A0' }} width={48} />
                          <ReferenceLine y={0} stroke="#A3ADB8" strokeOpacity={0.7} />
                          <Tooltip content={<PensionComparisonTooltip pensionLabel={pensionChartMode === 'savings' ? '연금저축 TWR' : '퇴직연금 TWR'} enabledBenchmarks={pensionBenchmarks} />} />
                          <Line type="linear" dataKey="pensionReturn" stroke={pensionTotalColor} strokeWidth={2.75} name="연금 TWR" dot={false} activeDot={{ r: 6, fill: pensionTotalColor, strokeWidth: 0 }} />
                          {(Object.keys(marketBenchmarkLabels) as MarketBenchmarkKey[]).map((key) => pensionBenchmarks[key] && (
                            <Line key={key} type="linear" dataKey={`${key}Return`} stroke={benchmarkColors[key]} strokeWidth={1.5} strokeDasharray="6 4" name={marketBenchmarkLabels[key]} dot={false} activeDot={{ r: 4, fill: benchmarkColors[key], strokeWidth: 0 }} />
                          ))}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-zinc-500">
                      <span className="flex items-center gap-1.5"><span className="h-0.5 w-5" style={{ backgroundColor: pensionTotalColor }} />{pensionChartMode === 'savings' ? '연금저축 TWR' : '퇴직연금 TWR'}</span>
                      {(Object.keys(marketBenchmarkLabels) as MarketBenchmarkKey[]).map((key) => pensionBenchmarks[key] && (
                        <span key={key} className="flex items-center gap-1.5"><span className="w-5 border-t-2 border-dashed" style={{ borderColor: benchmarkColors[key] }} />{marketBenchmarkLabels[key]}</span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="grid h-40 place-items-center text-sm text-zinc-500">{pensionChartMode === 'savings' ? '연금저축 거래가 없습니다.' : '입력된 퇴직연금 데이터가 없습니다.'}</div>
                )}
              </section>

              <section className="recent-card">
                <div className="card-head">
                  <h2><TitleIcon icon={ListOrdered} />최근 거래</h2>
                  <button className="link-button" onClick={() => { setTab('거래내역'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>전체 보기 →</button>
                </div>
                <TransactionTable rows={recent.slice(0, 8)} />
              </section>
            </div>
          )}

          {tab === '거래내역' && (
            <div className="tx-layout">
              <aside className={`tx-panel ${txFiltersOpen ? 'is-open' : ''}`} aria-label="거래 필터">
                <div className="tx-panel-block">
                  <label className="tx-search-wrap">
                    <Search size={16} strokeWidth={2.2} />
                    <input className="tx-search" placeholder="내용·메모·태그 검색" value={search} onChange={(e) => setSearch(e.target.value)} />
                  </label>
                  <button type="button" className={`tx-filter-toggle ${txFiltersOpen ? 'is-on' : ''}`} aria-expanded={txFiltersOpen} onClick={() => setTxFiltersOpen((value) => !value)}>
                    <SlidersHorizontal size={15} strokeWidth={2.2} />필터
                  </button>
                </div>
                <div className="tx-panel-block is-collapsible">
                  <div className="tx-panel-label">기간</div>
                  <PeriodSelect label="거래내역" periods={periodOptions} selected={effectivePeriod} onSelect={setSelectedPeriod} />
                </div>
                <div className="tx-panel-block is-collapsible">
                  <div className="tx-panel-label">구분</div>
                  <div className="tx-type-toggle" role="radiogroup" aria-label="거래 구분">
                    {([['', '전체'], ['expense', '지출'], ['income', '수입'], ['transfer', '이체']] as const).map(([value, label]) => (
                      <button key={value || 'all'} type="button" role="radio" aria-checked={txType === value} className={`${txType === value ? 'is-active' : ''} ${value ? `is-${value}` : ''}`} onClick={() => { setTxType(value); setCategory(''); }}>{label}</button>
                    ))}
                  </div>
                </div>
                <div className="tx-panel-block is-collapsible">
                  <div className="tx-panel-label">정렬</div>
                  <div className="tx-sort-list" role="radiogroup" aria-label="정렬">
                    {([['date', '날짜순'], ['amount', '금액순'], ['createdAt', '등록순'], ['updatedAt', '수정순']] as const).map(([value, label]) => (
                      <button key={value} type="button" role="radio" aria-checked={sortBy === value} className={sortBy === value ? 'is-active' : ''} onClick={() => setSortBy(value)}>
                        <span className="tx-radio" />{label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="tx-panel-block is-collapsible">
                  <div className="tx-panel-label">계좌</div>
                  <select className="tx-select" value={asset} onChange={(e) => setAsset(e.target.value)}>
                    <option value="">계좌 전체</option>
                    {assetOptions.map((item) => (
                      <option key={item.id} value={item.name}>{item.name}</option>
                    ))}
                  </select>
                </div>
                <div className="tx-panel-block is-categories">
                  {(() => {
                    // 선택한 달·구분의 분류별 건수/금액 (표시용).
                    // 이름이 자산(계좌)과 같은 분류는 이체 상대 계좌이므로 '자산'으로 따로 모아 자산 탭 순서대로 보여줍니다.
                    const totals = new Map<string, { count: number; amount: number; expense: number; income: number; transfer: number }>();
                    for (const row of calendarTransactions.data ?? []) {
                      if (txType && row.type !== txType) continue;
                      const name = row.category || '미분류';
                      const current = totals.get(name) ?? { count: 0, amount: 0, expense: 0, income: 0, transfer: 0 };
                      current.count += 1;
                      current.amount += Math.abs(row.amount);
                      current[row.type] += 1;
                      totals.set(name, current);
                    }
                    if (category && !totals.has(category)) totals.set(category, { count: 0, amount: 0, expense: 0, income: 0, transfer: 0 });
                    const kindOrder = Object.keys(assetKindLabels) as AssetKind[];
                    const assetByName = new Map(assetOptions.map((item) => [item.name, item]));
                    const expenseList: Array<[string, { count: number; amount: number }]> = [];
                    const incomeList: Array<[string, { count: number; amount: number }]> = [];
                    const otherList: Array<[string, { count: number; amount: number }]> = [];
                    const assetList: Array<{ name: string; count: number; kind: AssetKind; sortOrder: number }> = [];
                    for (const [name, value] of totals) {
                      const matched = assetByName.get(name);
                      if (matched) assetList.push({ name, count: value.count, kind: matched.kind, sortOrder: matched.sortOrder });
                      else if (value.expense >= value.income && value.expense >= value.transfer && value.expense > 0) expenseList.push([name, value]);
                      else if (value.income >= value.transfer && value.income > 0) incomeList.push([name, value]);
                      else otherList.push([name, value]);
                    }
                    const byAmount = (x: [string, { amount: number }], y: [string, { amount: number }]) => y[1].amount - x[1].amount;
                    expenseList.sort(byAmount);
                    incomeList.sort(byAmount);
                    otherList.sort(byAmount);
                    assetList.sort((x, y) => kindOrder.indexOf(x.kind) - kindOrder.indexOf(y.kind) || x.sortOrder - y.sortOrder || x.name.localeCompare(y.name, 'ko'));
                    const item = (name: string, count: number, icon: ReactNode, badge?: string) => (
                      <button key={name} type="button" className={`tx-cat-item ${category === name ? 'is-active' : ''}`} onClick={() => setCategory(category === name ? '' : name)}>
                        {icon}
                        <span className="tx-cat-name">{name}</span>
                        {badge && <span className="tx-cat-kind">{badge}</span>}
                        <span className="tx-cat-count">{count}</span>
                      </button>
                    );
                    const section = (label: string, children: ReactNode[]) => children.length ? (
                      <div className="tx-cat-section" key={label}>
                        <div className="tx-panel-label">{label}</div>
                        <div className="tx-cat-list">{children}</div>
                      </div>
                    ) : null;
                    return (
                      <>
                        <div className="tx-cat-list">
                          <button type="button" className={`tx-cat-item ${category === '' ? 'is-active' : ''}`} onClick={() => setCategory('')}>
                            <span className="tx-cat-all"><ListOrdered size={15} strokeWidth={2.2} /></span>
                            <span className="tx-cat-name">전체 분류</span>
                          </button>
                        </div>
                        {section('지출 분류', expenseList.map(([name, value]) => item(name, value.count, <CategoryIcon name={name} size={26} />)))}
                        {section('수입 분류', incomeList.map(([name, value]) => item(name, value.count, <CategoryIcon name={name} size={26} />)))}
                        {section('자산 (이체 계좌)', assetList.map((entry) => item(entry.name, entry.count, <AssetKindIcon kind={entry.kind} size={26} />, assetKindLabels[entry.kind])))}
                        {section('기타 이체', otherList.map(([name, value]) => item(name, value.count, <CategoryIcon name="이체" size={26} />)))}
                      </>
                    );
                  })()}
                </div>
              </aside>
              <div className="tx-content">
                {(() => {
                  // 화면 표시용 요약: 지금 걸러진 거래의 건수와 수입·지출 합계
                  const rows = transactions.data ?? [];
                  const income = rows.filter((row) => row.type === 'income').reduce((sum, row) => sum + row.amount, 0);
                  const expense = rows.filter((row) => row.type === 'expense').reduce((sum, row) => sum + row.amount, 0);
                  return (
                    <div className="tx-summary-cards">
                      <div className="tx-sum-card"><span>거래</span><strong>{rows.length.toLocaleString('ko-KR')}<small>건</small></strong></div>
                      <div className="tx-sum-card tone-income"><span>수입</span><strong className="text-income">{formatMoney(income)}</strong></div>
                      <div className="tx-sum-card tone-expense"><span>지출</span><strong className="text-expense">{formatMoney(expense)}</strong></div>
                      <div className="tx-sum-card"><span>합계</span><strong className={income + expense < 0 ? 'text-expense' : 'text-gain'}>{formatMoney(income + expense)}</strong></div>
                    </div>
                  );
                })()}
                {(category || asset || search || txType) && (
                  <div className="tx-active-filters">
                    {txType && <button type="button" onClick={() => setTxType('')}>{({ expense: '지출', income: '수입', transfer: '이체' } as const)[txType]} <X size={12} /></button>}
                    {category && <button type="button" onClick={() => setCategory('')}>{category} <X size={12} /></button>}
                    {asset && <button type="button" onClick={() => setAsset('')}>{asset} <X size={12} /></button>}
                    {search && <button type="button" onClick={() => setSearch('')}>“{search}” <X size={12} /></button>}
                    <button type="button" className="is-reset" onClick={() => { setTxType(''); setCategory(''); setAsset(''); setSearch(''); }}>필터 초기화</button>
                  </div>
                )}
                <section className="tx-list-card">
                  <TransactionTable rows={transactions.data ?? []} />
                </section>
              </div>
            </div>
          )}

          {tab === '통계' && (
            <div className="space-y-4">
              <div className="category-toolbar">
                <div className="category-view-toggle">{(['monthly', 'yearly'] as const).map(mode => <button key={mode} aria-pressed={categoryPeriodMode === mode} className={categoryPeriodMode === mode ? 'is-active' : ''} onClick={() => { setCategoryPeriodMode(mode); setSelectedCategory(''); }}>{mode === 'monthly' ? '월간' : '연간'}</button>)}</div>
                <PeriodSelect label="통계" periods={periodOptions} selected={categoryPeriodMode === 'monthly' ? effectivePeriod : effectiveCategoryYear} yearly={categoryPeriodMode === 'yearly'} onSelect={value => { if (categoryPeriodMode === 'monthly') setSelectedPeriod(value); else setCategoryYear(value); setSelectedCategory(''); }} />
              </div>
              {categoryPeriodMode === 'monthly' && <SpendingStats period={effectivePeriod} rows={calendarTransactions.data ?? []} prevRows={previousMonthExpenses.data ?? []} loading={calendarTransactions.loading} />}
              {categoryPeriodMode === 'yearly' ? <AnnualCategoryPanel data={annualCategory.data} type={categoryMode} loading={annualCategory.loading} onSelect={setSelectedCategory} onTypeChange={value => { setCategoryMode(value); setSelectedCategory(''); }} /> : <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h2><TitleIcon icon={ChartPie} tone={categoryMode === 'expense' ? 'expense' : 'income'} />{effectivePeriod} 카테고리별 {categoryMode === 'expense' ? '지출' : '수입'}</h2>
                  <div className="flex rounded-lg bg-zinc-100 p-1 text-xs dark:bg-zinc-800">
                    <button
                      className={`rounded-md px-3 py-1.5 font-semibold ${categoryMode === 'expense' ? 'seg-active' : 'text-zinc-500'}`}
                      onClick={() => {
                        setCategoryMode('expense');
                        setSelectedCategory('');
                      }}
                    >
                      지출
                    </button>
                    <button
                      className={`rounded-md px-3 py-1.5 font-semibold ${categoryMode === 'income' ? 'seg-active' : 'text-zinc-500'}`}
                      onClick={() => {
                        setCategoryMode('income');
                        setSelectedCategory('');
                      }}
                    >
                      수입
                    </button>
                  </div>
                </div>
                <div className="mb-4 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-lg bg-income-soft px-3 py-1 font-semibold text-income">
                    월 수입 {formatMoney(categoryExpense.data?.summary.income ?? 0)}
                  </span>
                  <span className="rounded-lg bg-expense-soft px-3 py-1 font-semibold text-expense">
                    월 지출 {formatMoney(categoryExpense.data?.summary.expense ?? 0)}
                  </span>
                  <span className="rounded-full bg-gain-soft px-3 py-1 font-semibold text-gain">
                    월 순수익 {formatMoney((categoryExpense.data?.summary.income ?? 0) - (categoryExpense.data?.summary.expense ?? 0))}
                  </span>
                </div>
                <div className="stats-category-grid">
                  {(() => {
                    // 도넛 가운데: 마우스를 올린 분류(없으면 합계)
                    const total = categoryPieRows.reduce((sum, row) => sum + Math.max(0, Number(row.value) || 0), 0);
                    const hovered = categoryPieActiveIndex != null ? categoryPieRows[categoryPieActiveIndex] : undefined;
                    return (
                      <div className="donut-wrap">
                        <ResponsiveContainer>
                          <PieChart>
                            <LoosePie
                              data={categoryPieRows}
                              dataKey="value"
                              nameKey="name"
                              innerRadius="64%"
                              outerRadius="92%"
                              paddingAngle={categoryPieRows.length > 1 ? 1.2 : 0}
                              stroke="none"
                              isAnimationActive={false}
                              onMouseEnter={(_: unknown, index: number) => setCategoryPieActiveIndex(index)}
                              onMouseLeave={() => setCategoryPieActiveIndex(undefined)}
                              onClick={(data: { name?: string }) => setSelectedCategory(String(data.name ?? ''))}
                            >
                              {categoryPieRows.map((row, index) => (
                                <Cell key={row.name} fill={row.color} className="cursor-pointer" fillOpacity={categoryPieActiveIndex == null || categoryPieActiveIndex === index ? 1 : 0.35} />
                              ))}
                            </LoosePie>
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="donut-center">
                          <span>{hovered ? hovered.name : categoryMode === 'expense' ? '총 지출' : '총 수입'}</span>
                          <strong>{formatCompactMoney(hovered ? Number(hovered.value) : total)}</strong>
                          {hovered && total > 0 && <small>{((Number(hovered.value) / total) * 100).toFixed(1)}%</small>}
                        </div>
                      </div>
                    );
                  })()}
                  <CategoryBreakdown
                    rows={categoryExpense.data?.rows ?? []}
                    colors={pieColors}
                    limit={12}
                    showStack={false}
                    selected={selectedCategory}
                    onSelect={(name) => setSelectedCategory(selectedCategory === name ? '' : name)}
                    showSigned={categoryMode === 'income'}
                    emptyText={categoryMode === 'expense' ? '이 달의 지출이 없습니다.' : '이 달의 수입이 없습니다.'}
                  />
                </div>
              </section>}
              {selectedCategory && (
                <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold">
                      {categoryPeriodMode === 'yearly' ? `${effectiveCategoryYear}년` : effectivePeriod} {selectedCategory} {categoryMode === 'expense' ? '지출' : '수입'} 내역
                    </h2>
                    <button className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold dark:border-zinc-700" onClick={() => setSelectedCategory('')}>
                      선택 해제
                    </button>
                  </div>
                  <TransactionTable rows={categoryDetails.data ?? []} />
                </section>
              )}
            </div>
          )}

          {tab === '캘린더' && (
            <div className="cal-layout">
              <section className="cal-card rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="cal-top">
                  <MonthStepper periods={periodOptions} selected={effectivePeriod} onSelect={(period) => { setSelectedPeriod(period); setCalendarDay(''); }} />
                  <div className="cal-totals">
                    <span className="is-income"><i />수입 <b>{formatMoney(calendarSummary.income)}</b></span>
                    <span className="is-expense"><i />지출 <b>{formatMoney(calendarSummary.expense)}</b></span>
                  </div>
                </div>
                <div className="cal-grid grid grid-cols-7 overflow-hidden text-xs">
                  {['일', '월', '화', '수', '목', '금', '토'].map((day) => (
                    <div key={day} className={`cal-head p-2 text-center font-semibold ${day === '일' ? 'text-expense' : day === '토' ? 'text-income' : 'text-zinc-500'}`}>{day}</div>
                  ))}
                  {(calendarCells.slice(35).every((cell) => !cell.currentMonth) ? calendarCells.slice(0, 35) : calendarCells).map((cell) => (
                    <button
                      type="button"
                      key={cell.key}
                      disabled={!cell.currentMonth}
                      aria-pressed={activeCalendarDay === cell.key}
                      onClick={() => setCalendarDay(cell.key)}
                      className={`cal-cell ${cell.currentMonth ? 'is-current' : 'is-outside'} ${cell.key === todayKey ? 'is-today' : ''} ${activeCalendarDay === cell.key ? 'is-selected' : ''}`}
                      style={cell.currentMonth && cell.totals.expense > 0 ? ({ '--heat': `${Math.round(6 + (cell.totals.expense / calendarMaxExpense) * 22)}%` } as CSSProperties) : undefined}
                    >
                      <span className={`cal-date ${dayTextClass(cell.date)}`}>{cell.date.date()}</span>
                      {koreanHolidays[cell.key] && <span className="cal-holiday">{koreanHolidays[cell.key]}</span>}
                      <span className="cal-amounts">
                        {cell.totals.income > 0 && <span className="text-income">+{compactWon(cell.totals.income)}</span>}
                        {cell.totals.expense > 0 && <span className="text-expense">-{compactWon(cell.totals.expense)}</span>}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="cal-legend"><span><i className="is-low" />지출 적음</span><span><i className="is-high" />지출 많음</span><span><i className="is-today" />오늘</span></div>
              </section>
              <aside className="cal-detail" aria-live="polite">
                {(() => {
                  if (!activeCalendarDay) {
                    return <div className="empty-note">날짜를 누르면 그날의 거래가 여기에 표시됩니다.</div>;
                  }
                  const day = dayjs(activeCalendarDay);
                  const rows = (calendarTransactions.data ?? []).filter((row) => row.date.slice(0, 10) === activeCalendarDay);
                  const income = rows.filter((row) => row.type === 'income').reduce((sum, row) => sum + row.amount, 0);
                  const expense = rows.filter((row) => row.type === 'expense').reduce((sum, row) => sum + row.amount, 0);
                  return (
                    <>
                      <div className="cal-detail-head">
                        <h2>{day.month() + 1}월 {day.date()}일 <small>({['일', '월', '화', '수', '목', '금', '토'][day.day()]})</small></h2>
                        {koreanHolidays[activeCalendarDay] && <span className="cal-detail-holiday">{koreanHolidays[activeCalendarDay]}</span>}
                      </div>
                      <div className="cal-detail-sum">
                        <div className="tone-income"><span>수입</span><b className="text-income">{formatMoney(income)}</b></div>
                        <div className="tone-expense"><span>지출</span><b className="text-expense">{formatMoney(expense)}</b></div>
                      </div>
                      {rows.length ? (
                        <ul className="cal-detail-list">
                          {rows.map((row) => (
                            <li key={row.id}>
                              <CategoryIcon name={row.type === 'transfer' ? '이체' : row.category} size={34} />
                              <span className="cal-detail-main">
                                <b>{row.merchant || row.memo || row.category || '-'}</b>
                                <small>{[row.category, row.asset].filter(Boolean).join(' · ')}</small>
                              </span>
                              <span className={`cal-detail-amount ${row.type === 'income' ? 'text-income' : row.type === 'expense' ? 'text-expense' : 'text-zinc-500'}`}>{formatMoney(row.amount)}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <div className="cal-detail-empty"><CalendarCheck size={28} strokeWidth={1.8} /><b>거래가 없는 날</b><span>무지출일이에요.</span></div>
                      )}
                    </>
                  );
                })()}
              </aside>
            </div>
          )}

          {tab === '자산' && (
            <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="asset-head">
                <div>
                  <h2><TitleIcon icon={Wallet} />자산 관리</h2>
                  <p>{assetEditMode ? '계좌를 누르면 편집 패널이 열려요. 목록에서 끌어서 순서를 바꿀 수 있어요.' : '초기값 + 업로드된 거래 증감으로 계산한 현재 잔액입니다.'}</p>
                </div>
                <button
                  className={`asset-edit-toggle ${assetEditMode ? 'is-on' : ''}`}
                  onClick={() => {
                    if (assetEditMode && assetEditorDirty.current && !window.confirm('저장하지 않은 변경이 있어요. 버리고 편집을 끝낼까요?')) return;
                    setAssetEditMode((value) => !value);
                    setSelectedAssetId(null);
                  }}
                >
                  {assetEditMode ? '편집 완료' : '편집'}
                </button>
              </div>
              {(() => {
                const allocation = assetAllocation(assetOptions);
                const accountCount = assetOptions.filter((item) => !item.isArchived).length;
                return (
                  <div className="asset-summary">
                    <div><span>자산 합계</span><strong>{formatMoney(allocation.assetTotal)}</strong></div>
                    <div><span>부채 합계</span><strong className="text-expense">{formatMoney(allocation.liabilityTotal)}</strong></div>
                    <div><span>순자산 (자산 탭 기준)</span><strong>{formatMoney(allocation.assetTotal - allocation.liabilityTotal)}</strong></div>
                    <div><span>관리 중인 계좌</span><strong>{accountCount}개</strong></div>
                  </div>
                );
              })()}
              {(() => {
                // 편집 패널: 넓은 화면은 오른쪽에 고정, 좁은 화면은 선택한 줄 바로 아래
                const selected = assetEditMode && selectedAssetId != null ? assetOptions.find((item) => item.id === selectedAssetId) : undefined;
                const groupOf = (item: EditableAsset) =>
                  assetOptions
                    .filter((other) => (item.isArchived ? Boolean(other.isArchived) : other.kind === item.kind && !other.isArchived))
                    .sort((x, y) => x.sortOrder - y.sortOrder || x.name.localeCompare(y.name, 'ko'));
                const editor = selected ? (
                  <AssetEditor
                    key={selected.id}
                    asset={selected}
                    allAssets={assetOptions}
                    groupAssets={groupOf(selected)}
                    onSaved={refreshAll}
                    onClose={() => {
                      if (assetEditorDirty.current && !window.confirm('저장하지 않은 변경이 있어요. 버릴까요?')) return;
                      setSelectedAssetId(null);
                    }}
                    onDirtyChange={setAssetEditorDirty}
                  />
                ) : null;
                const select = (id: number) => {
                  if (id === selectedAssetId) return;
                  if (assetEditorDirty.current && !window.confirm('저장하지 않은 변경이 있어요. 버리고 다른 계좌를 열까요?')) return;
                  setSelectedAssetId(id);
                };
                const groups = (
                  <div className="space-y-4">
                    {(Object.keys(assetKindLabels) as AssetKind[]).map((kind) => (
                      <AssetManager
                        key={kind}
                        title={assetKindLabels[kind]}
                        collapsed={collapsedAssetKinds[kind]}
                        onToggleCollapsed={() =>
                          setCollapsedAssetKinds((current) => ({
                            ...current,
                            [kind]: !current[kind]
                          }))
                        }
                        assets={assetOptions.filter((assetItem) => assetItem.kind === kind && !assetItem.isArchived)}
                        allAssets={assetOptions}
                        editing={assetEditMode}
                        onSaved={refreshAll}
                        selectedId={selectedAssetId}
                        onSelect={select}
                        inlineEditor={narrowScreen ? editor : undefined}
                      />
                    ))}
                    <AssetManager
                      title="숨김"
                      collapsed={hiddenAssetsCollapsed}
                      onToggleCollapsed={() => setHiddenAssetsCollapsed((current) => !current)}
                      assets={assetOptions.filter((assetItem) => Boolean(assetItem.isArchived))}
                      allAssets={assetOptions}
                      editing={assetEditMode}
                      onSaved={refreshAll}
                      selectedId={selectedAssetId}
                      onSelect={select}
                      inlineEditor={narrowScreen ? editor : undefined}
                    />
                  </div>
                );
                if (!assetEditMode || narrowScreen) return groups;
                return (
                  <div className="asset-edit-layout">
                    {groups}
                    <aside className="asset-editor-dock">
                      {editor ?? (
                        <div className="asset-editor-empty">
                          <Wallet size={26} strokeWidth={1.8} />
                          <b>편집할 계좌를 고르세요</b>
                          <span>왼쪽 목록에서 계좌를 누르면 분류·초기 금액·계산 포함 여부를 여기서 고칠 수 있어요.</span>
                        </div>
                      )}
                    </aside>
                  </div>
                );
              })()}
            </section>
          )}

          {tab === '연금' && (
            <PensionManager savingsData={pensionSavings.data} retirementData={retirementPension.data} onSaved={refreshAll} />
          )}

          {tab === '데이터' && (() => {
            const fileCount = imports.data?.length ?? 0;
            const wealth = settings.data?.wealthBenchmark;
            const manualCount = manualNetWorth.data?.length ?? 0;
            const panes: Array<{ key: DataPane; label: string; note: string; icon: LucideIcon }> = [
              { key: 'uploads', label: '업로드한 엑셀 파일', note: fileCount ? `${fileCount}개 파일` : '아직 없음', icon: FileSpreadsheet },
              { key: 'backup', label: '전체 데이터 백업·복원', note: '이 브라우저 데이터를 파일로', icon: DatabaseBackup },
              { key: 'wealth', label: '가구 순자산 통계', note: wealth ? `${wealth.surveyYear}년 조사` : '아직 안 받음', icon: Users },
              { key: 'market', label: '시장 지수 데이터', note: marketBenchmarks.data ? `${marketBenchmarks.data.completedThrough}까지` : '불러오는 중', icon: TrendingUp },
              { key: 'manual', label: '과거 순자산 입력', note: manualCount ? `${manualCount}개 달` : '입력 없음', icon: History }
            ];
            const current = panes.find((pane) => pane.key === dataPane) ?? panes[0];
            return (
              <div className="data-layout">
                <nav className="data-nav" aria-label="데이터 메뉴">
                  {panes.map((pane) => {
                    const Icon = pane.icon;
                    return (
                      <button key={pane.key} type="button" className={pane.key === current.key ? 'is-active' : ''} aria-current={pane.key === current.key ? 'page' : undefined} onClick={() => chooseDataPane(pane.key)}>
                        <i aria-hidden="true"><Icon size={17} strokeWidth={2.1} /></i>
                        <span>
                          <b>{pane.label}</b>
                          <small>{pane.note}</small>
                        </span>
                        <ChevronRight className="data-nav-chevron" size={16} strokeWidth={2.2} aria-hidden="true" />
                      </button>
                    );
                  })}
                </nav>
                <section className="data-detail rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                  {current.key === 'uploads' ? (
            <div>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2>업로드한 엑셀 파일</h2>
                <span className="text-xs text-zinc-500">{imports.data?.length ?? 0}개</span>
              </div>
              <div className="overflow-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
                <table className="w-full min-w-[620px] text-sm">
                  <thead className="bg-zinc-50 text-left text-xs font-semibold text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                    <tr><th className="px-3 py-3">파일명</th><th className="px-3 py-3">기간</th><th className="px-3 py-3 text-right">거래</th><th className="px-3 py-3">수정</th><th className="px-3 py-3"></th></tr>
                  </thead>
                  <tbody>
                    {!(imports.data ?? []).length && (
                      <tr><td className="px-3 py-6 text-center text-sm text-zinc-500" colSpan={5}>아직 올린 파일이 없어요. 오른쪽 위 '엑셀 업로드'로 편한가계부 백업 파일을 올려 주세요.</td></tr>
                    )}
                    {(imports.data ?? []).map((file) => (
                      <tr key={file.sourceFile} className="border-t border-zinc-100 dark:border-zinc-800">
                        <td className="px-3 py-3 font-medium">{file.sourceFile}</td>
                        <td className="px-3 py-3">{file.firstDate.slice(0, 10)} ~ {file.lastDate.slice(0, 10)}</td>
                        <td className="px-3 py-3 text-right">{file.transactionCount.toLocaleString()}</td>
                        <td className="px-3 py-3"><ReplaceImport sourceFile={file.sourceFile} onDone={refreshAll} /></td>
                        <td className="px-3 py-3 text-right">
                          <button
                            className="rounded-lg border border-expense/30 px-3 py-1.5 text-xs font-semibold text-expense hover:bg-expense-soft"
                            onClick={async () => {
                              if (!confirm(`${file.sourceFile} 데이터를 삭제할까요?`)) return;
                              await api.deleteImport(file.sourceFile);
                              await refreshAll();
                            }}
                          >
                            삭제
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
                  ) : (
                    <SettingsForm
                      section="data"
                      dataPane={current.key}
                      settings={settings.data}
                      manualPoints={manualNetWorth.data ?? []}
                      marketData={marketBenchmarks.data}
                      onSaved={settings.reload}
                      onManualChanged={refreshAll}
                      onMarketReload={marketBenchmarks.reload}
                    />
                  )}
                </section>
              </div>
            );
          })()}

          {tab === '자산추정' && (
            <AssetProjection
              latestNetWorth={dashboard.data?.summary.netWorth ?? 0}
              latestPeriod={dashboard.data?.summary.latestPeriod ?? ''}
              benchmark={settings.data?.wealthBenchmark ?? null}
            />
          )}

          {tab === '설정' && (() => {
            const data = settings.data;
            const changeLabel = data ? [data.netWorthChangeYears ? `${data.netWorthChangeYears}년` : '', data.netWorthChangeMonths ? `${data.netWorthChangeMonths}개월` : ''].filter(Boolean).join(' ') : '';
            const panes: Array<{ key: SettingsPane; label: string; note: string; icon: LucideIcon }> = [
              { key: 'general', label: '이름·부제목', note: (data?.appTitle ?? '').replace(/\s*\n\s*/g, ' ') || '기본 이름', icon: BookOpen },
              { key: 'networth', label: '순자산 차트', note: `변화 비교: 직전 ${changeLabel || '1개월'}`, icon: TrendingUp },
              { key: 'pension', label: '연금 차트', note: data?.usIndexDollarBasis ? '미국 지수 달러 기준' : '미국 지수 원화 환산', icon: Landmark },
              { key: 'dashboard', label: '대시보드 표시', note: data?.hideAllocationAmounts ? '자산 구성 금액 숨김' : '자산 구성 금액 표시', icon: LayoutDashboard }
            ];
            const current = panes.find((pane) => pane.key === settingsPane) ?? panes[0];
            return (
              <div className="data-layout">
                <nav className="data-nav" aria-label="설정 메뉴">
                  {panes.map((pane) => {
                    const Icon = pane.icon;
                    return (
                      <button key={pane.key} type="button" className={pane.key === current.key ? 'is-active' : ''} aria-current={pane.key === current.key ? 'page' : undefined} onClick={() => chooseSettingsPane(pane.key)}>
                        <i aria-hidden="true"><Icon size={17} strokeWidth={2.1} /></i>
                        <span>
                          <b>{pane.label}</b>
                          <small>{pane.note}</small>
                        </span>
                        <ChevronRight className="data-nav-chevron" size={16} strokeWidth={2.2} aria-hidden="true" />
                      </button>
                    );
                  })}
                </nav>
                <section className="data-detail settings-detail rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                  <h2 className="mb-4">{current.label}</h2>
                  <SettingsForm
                    section="settings"
                    settingsPane={current.key}
                    settings={settings.data}
                    manualPoints={manualNetWorth.data ?? []}
                    marketData={marketBenchmarks.data}
                    onSaved={settings.reload}
                    onManualChanged={refreshAll}
                    onMarketReload={marketBenchmarks.reload}
                  />
                </section>
              </div>
            );
          })()}

          {(dashboard.error || transactions.error || metadata.error || imports.error || settings.error || manualNetWorth.error || pensionSavings.error || retirementPension.error || pensionPerformance.error || marketBenchmarks.error) && (
            <div className="mt-4 rounded-lg bg-rose-100 p-3 text-sm text-rose-700">
              {dashboard.error || transactions.error || metadata.error || imports.error || settings.error || manualNetWorth.error || pensionSavings.error || retirementPension.error || pensionPerformance.error || marketBenchmarks.error}
            </div>
          )}
          {(dashboard.loading || transactions.loading || calendarTransactions.loading) && <div className="mt-4 text-sm text-zinc-500">불러오는 중...</div>}
        </main>
      </div>
    </div>
  );
}

function AssetProjection({
  latestNetWorth,
  latestPeriod,
  benchmark
}: {
  latestNetWorth: number;
  latestPeriod: string;
  benchmark: WealthBenchmark | null;
}) {
  const [baseValue, setBaseValue] = useState('');
  const [baseEdited, setBaseEdited] = useState(false);
  const [minimumRate, setMinimumRate] = useState('5');
  const [maximumRate, setMaximumRate] = useState('20');
  const [rateInterval, setRateInterval] = useState('1');
  const [minimumYear, setMinimumYear] = useState('1');
  const [maximumYear, setMaximumYear] = useState('10');
  const [yearInterval, setYearInterval] = useState('1');
  const [rateRangeError, setRateRangeError] = useState('');

  useEffect(() => {
    if (!baseEdited) setBaseValue(String(Math.round(latestNetWorth || 0)));
  }, [baseEdited, latestNetWorth]);

  const base = Number(baseValue || 0);
  const safeMinimumRate = Math.max(-90, Math.min(100, Number(minimumRate || 0)));
  const safeMaximumRate = Math.max(-90, Math.min(100, Number(maximumRate || 0)));
  const safeRateInterval = Math.max(0.1, Math.abs(Number(rateInterval || 1)));
  const safeMinimumYear = Math.max(1, Math.min(30, Math.round(Number(minimumYear || 1))));
  const safeMaximumYear = Math.max(1, Math.min(30, Math.round(Number(maximumYear || 10))));
  const safeYearInterval = Math.max(1, Math.round(Math.abs(Number(yearInterval || 1))));
  const scenarioRates = useMemo(
    () => buildProjectionRange(safeMinimumRate, safeMaximumRate, safeRateInterval, 20, 1),
    [safeMaximumRate, safeMinimumRate, safeRateInterval]
  );
  const forecastYears = useMemo(
    () => buildProjectionRange(safeMinimumYear, safeMaximumYear, safeYearInterval, 30),
    [safeMaximumYear, safeMinimumYear, safeYearInterval]
  );
  const scenarios = useMemo(
    () => scenarioRates.map((rate, index) => ({ rate, color: projectionColor(index) })),
    [scenarioRates]
  );
  const baseYear = latestPeriod ? Number(latestPeriod.slice(0, 4)) : dayjs().year();

  const updateRateRange = (field: 'minimum' | 'maximum' | 'interval', rawValue: string) => {
    const cleaned = rawValue.replace(/[^\d.-]/g, '');
    const nextMinimum = field === 'minimum' ? cleaned : minimumRate;
    const nextMaximum = field === 'maximum' ? cleaned : maximumRate;
    const nextInterval = field === 'interval' ? cleaned : rateInterval;
    const minimum = Number(nextMinimum);
    const maximum = Number(nextMaximum);
    const interval = Math.abs(Number(nextInterval));

    if (nextMinimum && nextMaximum && nextInterval && Number.isFinite(minimum) && Number.isFinite(maximum) && interval > 0) {
      const scenarioCount = Math.floor(Math.abs(maximum - minimum) / interval + 0.000001) + 1;
      if (scenarioCount > 20) {
        setRateRangeError('증가율은 최대 20개까지만 표시할 수 있습니다. 범위나 간격을 조정해주세요.');
        return;
      }
    }

    setRateRangeError('');
    if (field === 'minimum') setMinimumRate(cleaned);
    if (field === 'maximum') setMaximumRate(cleaned);
    if (field === 'interval') setRateInterval(cleaned);
  };

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2><TitleIcon icon={TrendingUp} tone="gain" />순자산 예측</h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">연간 복리 증가율을 적용한 단순 추정값이며 실제 자산 계산에는 반영되지 않습니다.</p>
          </div>
          <button
            className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            onClick={() => {
              setBaseEdited(false);
              setBaseValue(String(Math.round(latestNetWorth || 0)));
            }}
          >
            최근값 적용
          </button>
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(220px,1fr)_2fr_2fr]">
          <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            기준 순자산 {latestPeriod ? `(${latestPeriod})` : ''}
            <div className="mt-1 flex items-center gap-2">
              <input
                className="w-full rounded-lg border border-zinc-300 bg-white p-2.5 text-right text-sm font-semibold tabular-nums dark:border-zinc-700 dark:bg-zinc-950"
                inputMode="numeric"
                value={formatAccountingInput(baseValue)}
                onChange={(event) => {
                  setBaseEdited(true);
                  const cleaned = event.target.value.replace(/[^\d-]/g, '').replace(/(?!^)-/g, '');
                  setBaseValue(cleaned);
                }}
              />
              <span className="shrink-0 text-xs text-zinc-500">원</span>
            </div>
            <span className="mt-1.5 block min-h-4 text-right text-[11px] font-medium text-gain">{formatKoreanMoney(base)}</span>
            {benchmark ? (
              <span className="mt-2 block border-t border-zinc-100 pt-2 text-right text-[10px] font-normal leading-5 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <strong className="block text-[11px] font-semibold text-gain">대한민국 가구 기준 {formatEstimatedTopPercent(base, benchmark)}</strong>
                <span className="block">평균 대비 {formatBenchmarkDifference(base, benchmark.averageNetWorth)} · 중앙값 대비 {formatBenchmarkDifference(base, benchmark.medianNetWorth)}</span>
                <span className="block">{benchmark.referenceDate} 기준 · {benchmark.surveyYear}년 조사 · 가구·부동산 포함</span>
                <span className="block">갱신 {dayjs(benchmark.refreshedAt).format('YYYY.MM.DD HH:mm')}</span>
                <a className="font-medium text-zinc-600 underline underline-offset-2 dark:text-zinc-300" href={benchmark.sourceUrl} target="_blank" rel="noreferrer">공식 통계 출처</a>
              </span>
            ) : (
              <span className="mt-2 block text-right text-[10px] font-normal text-zinc-400">데이터 메뉴에서 대한민국 가구 순자산 통계를 불러오면 상위 몇 %인지 함께 보여요.</span>
            )}
          </label>
          <fieldset className="border-t border-zinc-100 pt-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0 dark:border-zinc-800">
            <legend className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">연 증가율</legend>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {[
                ['최소', minimumRate, 'minimum'],
                ['최대', maximumRate, 'maximum'],
                ['간격', rateInterval, 'interval']
              ].map(([label, value, field]) => (
                <label key={String(label)} className="text-[11px] font-medium text-zinc-400">
                  {String(label)}
                  <div className="mt-1 flex items-center gap-1">
                    <input
                      className="min-w-0 w-full rounded-lg border border-zinc-300 bg-white p-2.5 text-right text-sm font-semibold tabular-nums dark:border-zinc-700 dark:bg-zinc-950"
                      inputMode="decimal"
                      value={String(value)}
                      onChange={(event) => updateRateRange(field as 'minimum' | 'maximum' | 'interval', event.target.value)}
                    />
                    <span className="text-xs text-zinc-500">%</span>
                  </div>
                </label>
              ))}
            </div>
            <p className={`mt-1.5 min-h-4 text-[10px] ${rateRangeError ? 'text-expense' : 'text-zinc-400'}`}>
              {rateRangeError || `현재 ${scenarioRates.length}개 · 최대 20개`}
            </p>
          </fieldset>
          <fieldset className="border-t border-zinc-100 pt-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0 dark:border-zinc-800">
            <legend className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">예측 기간</legend>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {[
                ['최소', minimumYear, setMinimumYear],
                ['최대', maximumYear, setMaximumYear],
                ['간격', yearInterval, setYearInterval]
              ].map(([label, value, setter]) => (
                <label key={String(label)} className="text-[11px] font-medium text-zinc-400">
                  {String(label)}
                  <div className="mt-1 flex items-center gap-1">
                    <input
                      className="min-w-0 w-full rounded-lg border border-zinc-300 bg-white p-2.5 text-right text-sm font-semibold tabular-nums dark:border-zinc-700 dark:bg-zinc-950"
                      inputMode="numeric"
                      value={String(value)}
                      onChange={(event) => (setter as (value: string) => void)(event.target.value.replace(/\D/g, '').slice(0, 2))}
                    />
                    <span className="text-xs text-zinc-500">년</span>
                  </div>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <h2><TitleIcon icon={Table2} tone="gain" />순자산 예측표</h2>
          <span className="text-[11px] text-zinc-400">셀에 마우스를 올리면 원 단위 전체 금액을 확인할 수 있습니다.</span>
        </div>
        <div className="w-full overflow-hidden">
          <table className="w-full table-fixed text-[9px] leading-tight [letter-spacing:0] sm:text-[11px] lg:text-[13px]">
            <colgroup>
              <col className="w-16 sm:w-20 lg:w-28" />
              {scenarios.map(({ rate }) => <col key={rate} />)}
            </colgroup>
            <thead className="bg-zinc-50 font-semibold text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                <th className="bg-zinc-50 px-1 py-3 text-left sm:px-2 dark:bg-zinc-950">예측 시점</th>
                {scenarios.map(({ rate, color }) => (
                  <th key={rate} className="overflow-hidden px-0.5 py-3 text-center">
                    <span className="mx-auto mb-1 block h-1.5 w-1.5 rounded-sm lg:h-2 lg:w-2" style={{ backgroundColor: color }} />
                    {rate}%
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {forecastYears.map((year) => (
                <tr key={year} className="border-t border-zinc-100 dark:border-zinc-800">
                  <td className="bg-white px-1 py-2.5 font-semibold sm:px-2 dark:bg-zinc-900">
                    <span className="block">{year}년 후</span>
                    <span className="mt-0.5 block font-normal text-zinc-400">{baseYear + year}</span>
                  </td>
                  {scenarios.map(({ rate }) => {
                    const amount = base * (1 + rate / 100) ** year;
                    const compactAmount = formatTruncatedBillions(amount).slice(0, -1);
                    const fullAmount = formatKoreanMoney(amount);
                    return (
                      <td key={rate} className="overflow-hidden px-0.5 py-2.5 text-center font-semibold tabular-nums" title={fullAmount} aria-label={`${rate}% ${year}년 후 ${fullAmount}`}>
                        <span>{compactAmount}</span><span className="block sm:inline">억</span>
                        {benchmark && <span className="mt-1 block text-[8px] font-normal leading-none text-zinc-400 sm:text-[10px] lg:text-[12px]">{formatEstimatedPercentValue(amount, benchmark)}</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function NetWorthTooltip({
  active,
  payload,
  label,
  mode
}: {
  active?: boolean;
  payload?: Array<{ dataKey?: string; value?: number | string; payload?: { delta?: number | null; debtRatio?: number } }>;
  label?: string;
  mode: 'monthly' | 'yearly';
}) {
  if (!active || !payload?.length) return null;
  const netWorthPayload = payload.find((item) => item.dataKey === 'netWorth') ?? payload[0];
  const netWorth = Number(netWorthPayload?.value ?? 0);
  const delta = netWorthPayload?.payload?.delta;
  const debtRatio = Number(netWorthPayload?.payload?.debtRatio ?? 0);
  const hasDelta = typeof delta === 'number';
  const deltaLabel = mode === 'monthly' ? '전월 대비' : '전년 대비';

  return (
    <ChartTip
      title={typeof label === 'number' ? dayjs(label).format(mode === 'monthly' ? 'YYYY년 M월' : 'YYYY년') : label}
      rows={[
        { label: '순자산', value: formatMoney(netWorth), color: netWorthColor },
        { label: deltaLabel, value: hasDelta ? `${delta > 0 ? '+' : ''}${formatMoney(delta)}` : '-', valueClass: hasDelta && delta < 0 ? 'text-expense' : 'text-gain' },
        { label: '부채율', value: `${debtRatio.toFixed(1)}%`, color: debtRatioColor, dashed: true, divider: true }
      ]}
    />
  );
}

function PensionTooltip({
  active,
  payload,
  label
}: {
  active?: boolean;
  payload?: Array<{ payload?: { principal?: number; profit?: number; total?: number } }>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  const profit = Number(row?.profit ?? 0);
  const principal = Number(row?.principal ?? 0);
  const returnRate = principal ? (profit / principal) * 100 : null;
  return (
    <ChartTip
      title={typeof label === 'number' ? dayjs(label).format('YYYY년 M월') : label}
      rows={[
        { label: '납입금', value: formatMoney(principal), color: pensionPrincipalColor, dashed: true },
        { label: '수익', value: formatMoney(profit), valueClass: profit < 0 ? 'text-expense' : 'text-gain' },
        { label: '수익률', value: returnRate == null ? '-' : `${returnRate.toFixed(2)}%`, color: pensionReturnColor },
        { label: '총액', value: formatMoney(Number(row?.total ?? 0)), color: pensionTotalColor, divider: true }
      ]}
    />
  );
}

function PensionComparisonTooltip({
  active,
  payload,
  pensionLabel,
  enabledBenchmarks
}: {
  active?: boolean;
  payload?: Array<{ payload?: Record<string, string | number | undefined> }>;
  pensionLabel: string;
  enabledBenchmarks: Record<MarketBenchmarkKey, boolean>;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <ChartTip
      title={row?.month}
      rows={[
        { label: pensionLabel, value: `${Number(row?.pensionReturn ?? 0).toFixed(2)}%`, color: pensionTotalColor },
        ...(Object.keys(marketBenchmarkLabels) as MarketBenchmarkKey[])
          .filter((key) => enabledBenchmarks[key])
          .map((key) => ({
            label: <>{marketBenchmarkLabels[key]} <small className="chart-tip-sub">{row?.[`${key}Date`]}</small></>,
            value: `${Number(row?.[`${key}Return`] ?? 0).toFixed(2)}%`,
            color: benchmarkColors[key],
            dashed: true
          }))
      ]}
    />
  );
}

type LedgerDraft = Record<string, { a: string; b: string }>;

/** 월별 원장 편집용: 바꾼 줄만 모아 두었다가 한 번에 저장 (v0.15.1) */
function useLedgerDrafts() {
  const [drafts, setDrafts] = useState<LedgerDraft>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const dirtyCount = Object.keys(drafts).length;
  function setDraft(period: string, original: { a: string; b: string }, next: { a: string; b: string }) {
    setMessage(null);
    setDrafts((current) => {
      const copy = { ...current };
      if (Number(next.a || 0) === Number(original.a || 0) && Number(next.b || 0) === Number(original.b || 0)) delete copy[period];
      else copy[period] = next;
      return copy;
    });
  }
  async function saveAll(save: (period: string, draft: { a: string; b: string }) => Promise<unknown>, onSaved: () => Promise<void>) {
    setSaving(true);
    setMessage(null);
    const periods = Object.keys(drafts).sort();
    let done = 0;
    try {
      for (const period of periods) {
        await save(period, drafts[period]);
        done += 1;
      }
      setDrafts({});
      await onSaved();
      setMessage({ tone: 'ok', text: `${done}개 달을 저장했어요` });
    } catch (error) {
      setDrafts((current) => Object.fromEntries(Object.entries(current).filter(([period]) => !periods.slice(0, done).includes(period))));
      if (done) await onSaved();
      setMessage({ tone: 'error', text: `${done}개 저장 후 멈췄어요: ${error instanceof Error ? error.message : '저장하지 못했어요'}` });
    } finally {
      setSaving(false);
    }
  }
  return { drafts, setDraft, dirtyCount, saving, message, setMessage, reset: () => { setDrafts({}); setMessage(null); }, saveAll };
}

function LedgerSaveBar({ count, saving, message, onReset, onSave }: { count: number; saving: boolean; message: { tone: 'ok' | 'error'; text: string } | null; onReset: () => void; onSave: () => void }) {
  if (!count && !message) return null;
  return (
    <div className={`ledger-savebar ${count ? 'is-dirty' : ''}`} role="status">
      {count ? <span><b>{count}개 달</b>을 바꿨어요. 저장해야 반영돼요.</span> : <span className={message?.tone === 'error' ? 'text-expense' : 'text-gain'}>{message?.text}</span>}
      {count > 0 && (
        <div className="ledger-savebar-actions">
          {message?.tone === 'error' && <span className="text-expense">{message.text}</span>}
          <button type="button" className="is-secondary" disabled={saving} onClick={onReset}>되돌리기</button>
          <button type="button" className="is-primary" disabled={saving} onClick={onSave}>{saving ? '저장 중…' : `변경 ${count}건 저장`}</button>
        </div>
      )}
    </div>
  );
}

/** 금액 입력칸(쉼표 표시) + 바꿨을 때 만/억 미리보기 */
function LedgerAmountInput({ label, value, original, onChange, negativeTone }: { label: string; value: string; original: string; onChange: (raw: string) => void; negativeTone?: boolean }) {
  const changed = Number(value || 0) !== Number(original || 0);
  return (
    <span className="ledger-amount">
      <input
        className={`${changed ? 'is-changed' : ''} ${negativeTone && Number(value) < 0 ? 'text-expense' : ''}`}
        inputMode="numeric"
        aria-label={label}
        value={formatAccountingInput(value)}
        onChange={(event) => onChange(event.target.value.replace(/[^\d.-]/g, ''))}
      />
      {changed && <small>{formatKoreanMoney(Number(value || 0))} · 원래 {formatCompactMoney(Number(original || 0))}</small>}
    </span>
  );
}

function PensionManager({
  savingsData,
  retirementData,
  onSaved
}: {
  savingsData?: PensionSavingsData | null;
  retirementData?: PensionSavingsData | null;
  onSaved: () => Promise<void>;
}) {
  const [mode, setMode] = useState<'savings' | 'retirement'>('savings');
  return (
    <div className="space-y-4">
      <div className="category-view-toggle w-fit">
        <button className={mode === 'savings' ? 'is-active' : ''} aria-pressed={mode === 'savings'} onClick={() => setMode('savings')}>연금저축</button>
        <button className={mode === 'retirement' ? 'is-active' : ''} aria-pressed={mode === 'retirement'} onClick={() => setMode('retirement')}>퇴직연금</button>
      </div>
      {mode === 'savings' ? <PensionSavingsManager data={savingsData} onSaved={onSaved} /> : <RetirementPensionManager data={retirementData} onSaved={onSaved} />}
    </div>
  );
}

function PensionSavingsManager({ data, onSaved }: { data?: PensionSavingsData | null; onSaved: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const ledger = useLedgerDrafts();
  const totals = [...(data?.rows ?? [])]
    .reverse()
    .reduce(
      (result, row) => ({ principal: result.principal + row.principal, profit: result.profit + row.profit }),
      { principal: data?.initialValue ?? 0, profit: 0 }
    );
  const total = totals.principal + totals.profit;
  const returnRate = totals.principal ? (totals.profit / totals.principal) * 100 : null;

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2><TitleIcon icon={Landmark} tone="warn" />연금저축 월별 관리</h2>
            <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">{data?.assetName ?? '삼성증권연금저축'} 거래에서 이체는 납입금, 수입·기타 거래는 수익으로 자동 반영됩니다.</p>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-2 text-xs sm:grid-cols-4">
            <div><span className="block text-zinc-500">누적 납입금</span><strong className="mt-1 block text-sm text-income">{formatMoney(totals.principal)}</strong></div>
            <div><span className="block text-zinc-500">누적 수익</span><strong className={`mt-1 block text-sm ${totals.profit < 0 ? 'text-expense' : 'text-gain'}`}>{formatMoney(totals.profit)}</strong></div>
            <div><span className="block text-zinc-500">총액</span><strong className="mt-1 block text-sm">{formatMoney(total)}</strong></div>
            <div><span className="block text-zinc-500">수익률</span><strong className={`mt-1 block text-sm ${returnRate != null && returnRate < 0 ? 'text-expense' : 'text-gain'}`}>{returnRate == null ? '-' : `${returnRate.toFixed(2)}%`}</strong></div>
          </div>
        </div>

      </section>

      <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="ledger-toolbar">
          <span>{editing ? '여러 달을 고친 뒤 아래 저장 버튼을 한 번만 누르면 돼요. 바꾼 칸은 색으로 표시돼요.' : '월별 납입금·수익 기록'}</span>
          <button
            className={`asset-edit-toggle ${editing ? 'is-on' : ''}`}
            onClick={() => {
              if (editing && ledger.dirtyCount && !window.confirm(`저장하지 않은 ${ledger.dirtyCount}개 달의 변경이 있어요. 버리고 편집을 끝낼까요?`)) return;
              ledger.reset();
              setEditing((value) => !value);
            }}
          >
            {editing ? '편집 완료' : '편집'}
          </button>
        </div>
        <div className="overflow-auto">
          <table className={`ledger-table w-full text-sm ${editing ? 'is-editing min-w-[880px]' : 'min-w-[640px]'}`}>
            <thead className="bg-zinc-50 text-left text-xs font-semibold text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <tr><th className="px-3 py-3">년/월</th><th className="px-3 py-3 text-right">월 납입금</th><th className="px-3 py-3 text-right">계좌잔액</th><th className="px-3 py-3 text-right">월 수익(수입)</th><th className="px-3 py-3">계산 기준</th>{editing && <th className="px-3 py-3 text-right">관리</th>}</tr>
            </thead>
            <tbody>
              {(data?.rows ?? []).length ? (
                (data?.rows ?? []).map((row) => (
                  <PensionMonthRow
                    key={row.period}
                    row={row}
                    editing={editing}
                    draft={ledger.drafts[row.period]}
                    onDraft={(next) => ledger.setDraft(row.period, { a: String(row.principal), b: String(row.profit) }, next)}
                    busy={ledger.saving}
                    onSaved={onSaved}
                  />
                ))
              ) : (
                <tr><td className="px-3 py-5 text-zinc-500" colSpan={6}>연금저축 월별 데이터가 없습니다.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {editing && (
          <LedgerSaveBar
            count={ledger.dirtyCount}
            saving={ledger.saving}
            message={ledger.message}
            onReset={ledger.reset}
            onSave={() => void ledger.saveAll((period, draft) => api.updatePensionMonth({ period, principal: Number(draft.a || 0), profit: Number(draft.b || 0) }), onSaved)}
          />
        )}
      </section>
    </div>
  );
}

function RetirementPensionManager({ data, onSaved }: { data?: PensionSavingsData | null; onSaved: () => Promise<void> }) {
  const [year, setYear] = useState(() => dayjs().format('YYYY'));
  const [month, setMonth] = useState(() => dayjs().format('MM'));
  const [contribution, setContribution] = useState('');
  const [accountBalance, setAccountBalance] = useState('');
  const [saving, setSaving] = useState(false);
  const [addError, setAddError] = useState('');
  const [addDone, setAddDone] = useState('');
  const [editing, setEditing] = useState(false);
  const ledger = useLedgerDrafts();
  const totals = (data?.rows ?? []).reduce(
    (result, row) => ({ principal: result.principal + row.principal, profit: result.profit + row.profit }),
    { principal: 0, profit: 0 }
  );
  const total = totals.principal + totals.profit;
  const returnRate = totals.principal ? (totals.profit / totals.principal) * 100 : null;

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2><TitleIcon icon={Landmark} tone="warn" />퇴직연금 월별 관리</h2>
            <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">자산 및 순자산 계산과 분리된 수동 데이터입니다. 월 납입금과 계좌잔액을 저장하면 월 수익이 자동 계산됩니다.</p>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-2 text-xs sm:grid-cols-4">
            <div><span className="block text-zinc-500">누적 납입금</span><strong className="mt-1 block text-sm text-income">{formatMoney(totals.principal)}</strong></div>
            <div><span className="block text-zinc-500">누적 수익</span><strong className={`mt-1 block text-sm ${totals.profit < 0 ? 'text-expense' : 'text-gain'}`}>{formatMoney(totals.profit)}</strong></div>
            <div><span className="block text-zinc-500">총액</span><strong className="mt-1 block text-sm">{formatMoney(total)}</strong></div>
            <div><span className="block text-zinc-500">수익률</span><strong className={`mt-1 block text-sm ${returnRate != null && returnRate < 0 ? 'text-expense' : 'text-gain'}`}>{returnRate == null ? '-' : `${returnRate.toFixed(2)}%`}</strong></div>
          </div>
        </div>
        <div className="form-row mt-4">
          <label className="form-field is-narrow">
            <span>년</span>
            <input inputMode="numeric" autoComplete="off" value={year} onChange={(event) => { setYear(event.target.value.replace(/\D/g, '').slice(0, 4)); setAddError(''); }} />
          </label>
          <label className="form-field is-narrow">
            <span>월</span>
            <input inputMode="numeric" autoComplete="off" value={month} onChange={(event) => { setMonth(event.target.value.replace(/\D/g, '').slice(0, 2)); setAddError(''); }} />
          </label>
          <label className="form-field">
            <span>월 납입금</span>
            <input className="text-right tabular-nums" inputMode="numeric" autoComplete="off" value={formatAccountingInput(contribution)} onChange={(event) => { setContribution(event.target.value.replace(/[^\d.-]/g, '')); setAddError(''); }} />
            <small>{contribution ? formatKoreanMoney(Number(contribution || 0)) : '이번 달에 넣은 돈'}</small>
          </label>
          <label className="form-field">
            <span>계좌잔액</span>
            <input className="text-right tabular-nums" inputMode="numeric" autoComplete="off" value={formatAccountingInput(accountBalance)} onChange={(event) => { setAccountBalance(event.target.value.replace(/[^\d.-]/g, '')); setAddError(''); }} />
            <small>{accountBalance ? formatKoreanMoney(Number(accountBalance || 0)) : '월말 기준 평가금액'}</small>
          </label>
          <button
            className="form-submit"
            disabled={saving}
            onClick={async () => {
              const monthNumber = Number(month);
              if (year.length !== 4 || !monthNumber || monthNumber > 12) {
                setAddError('년은 4자리, 월은 1~12로 입력해 주세요.');
                return;
              }
              if (!accountBalance) {
                setAddError('계좌잔액을 입력해 주세요.');
                return;
              }
              setSaving(true);
              setAddError('');
              try {
                const period = `${year}-${month.padStart(2, '0')}`;
                await api.updateRetirementMonth({ period, principal: Number(contribution || 0), balance: Number(accountBalance || 0) });
                setYear(dayjs().format('YYYY'));
                setMonth(dayjs().format('MM'));
                setContribution('');
                setAccountBalance('');
                setAddDone(`${period}을 저장했어요`);
                await onSaved();
              } catch (error) {
                setAddError(error instanceof Error ? error.message : '퇴직연금 데이터를 저장하지 못했어요.');
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? '저장 중…' : '추가'}
          </button>
        </div>
        {addError ? <p className="form-message is-error" role="alert">{addError}</p> : addDone ? <p className="form-message is-ok" role="status">{addDone}</p> : null}
      </section>

      <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="ledger-toolbar">
          <span>{editing ? '여러 달을 고친 뒤 아래 저장 버튼을 한 번만 누르면 돼요. 바꾼 칸은 색으로 표시돼요.' : '월별 납입금·잔액 기록'}</span>
          <button
            className={`asset-edit-toggle ${editing ? 'is-on' : ''}`}
            onClick={() => {
              if (editing && ledger.dirtyCount && !window.confirm(`저장하지 않은 ${ledger.dirtyCount}개 달의 변경이 있어요. 버리고 편집을 끝낼까요?`)) return;
              ledger.reset();
              setEditing((value) => !value);
            }}
          >
            {editing ? '편집 완료' : '편집'}
          </button>
        </div>
        <div className="overflow-auto">
          <table className={`ledger-table w-full text-sm ${editing ? 'is-editing min-w-[780px]' : 'min-w-[560px]'}`}>
            <thead className="bg-zinc-50 text-left text-xs font-semibold text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <tr><th className="px-3 py-3">년/월</th><th className="px-3 py-3 text-right">월 납입금</th><th className="px-3 py-3 text-right">계좌잔액</th><th className="px-3 py-3 text-right">월 수익</th>{editing && <th className="px-3 py-3 text-right">관리</th>}</tr>
            </thead>
            <tbody>
              {(data?.rows ?? []).length ? (
                (data?.rows ?? []).map((row) => (
                  <RetirementMonthRow
                    key={row.period}
                    row={row}
                    editing={editing}
                    draft={ledger.drafts[row.period]}
                    onDraft={(next) => ledger.setDraft(row.period, { a: String(row.principal), b: String(row.balance) }, next)}
                    busy={ledger.saving}
                    onSaved={onSaved}
                  />
                ))
              ) : (
                <tr><td className="px-3 py-5 text-zinc-500" colSpan={5}>입력된 퇴직연금 월별 데이터가 없습니다.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {editing && (
          <LedgerSaveBar
            count={ledger.dirtyCount}
            saving={ledger.saving}
            message={ledger.message}
            onReset={ledger.reset}
            onSave={() => void ledger.saveAll((period, draft) => api.updateRetirementMonth({ period, principal: Number(draft.a || 0), balance: Number(draft.b || 0) }), onSaved)}
          />
        )}
      </section>
    </div>
  );
}

type LedgerRowProps = {
  row: PensionSavingsData['rows'][number];
  editing: boolean;
  draft?: { a: string; b: string };
  onDraft: (next: { a: string; b: string }) => void;
  busy: boolean;
  onSaved: () => Promise<void>;
};

function RetirementMonthRow({ row, editing, draft, onDraft, busy, onSaved }: LedgerRowProps) {
  const [deleting, setDeleting] = useState(false);
  if (!editing) {
    return (
      <tr className="border-t border-zinc-100 dark:border-zinc-800">
        <td className="px-3 py-3 font-semibold">{row.period}</td>
        <td className="px-3 py-3 text-right tabular-nums">{formatMoney(row.principal)}</td>
        <td className="px-3 py-3 text-right font-semibold tabular-nums">{formatMoney(row.balance)}</td>
        <td className={`px-3 py-3 text-right font-semibold tabular-nums ${row.profit < 0 ? 'text-expense' : 'text-gain'}`}>{formatMoney(row.profit)}</td>
      </tr>
    );
  }
  const original = { a: String(row.principal), b: String(row.balance) };
  const current = draft ?? original;
  return (
    <tr className={`border-t border-zinc-100 dark:border-zinc-800 ${draft ? 'is-dirty' : ''}`}>
      <td className="px-3 py-3 font-semibold" data-label="년/월">{row.period}{draft && <span className="ledger-dirty-dot" aria-label="변경됨" />}</td>
      <td className="px-3 py-3 text-right" data-label="월 납입금"><LedgerAmountInput label={`${row.period} 월 납입금`} value={current.a} original={original.a} onChange={(value) => onDraft({ ...current, a: value })} /></td>
      <td className="px-3 py-3 text-right" data-label="계좌잔액"><LedgerAmountInput label={`${row.period} 계좌잔액`} value={current.b} original={original.b} onChange={(value) => onDraft({ ...current, b: value })} /></td>
      <td className={`px-3 py-3 text-right font-semibold tabular-nums ${row.profit < 0 ? 'text-expense' : 'text-gain'}`} data-label="월 수익">{formatMoney(row.profit)}</td>
      <td className="px-3 py-3 text-right" data-label="">
        <button
          className="rounded-lg border border-expense/30 px-3 py-2 text-xs font-semibold text-expense hover:bg-expense-soft disabled:opacity-40"
          disabled={busy || deleting}
          onClick={async () => {
            if (!window.confirm(`${row.period} 퇴직연금 데이터를 삭제할까요? 되돌릴 수 없어요.`)) return;
            setDeleting(true);
            try {
              await api.deleteRetirementMonth(row.period);
              await onSaved();
            } finally {
              setDeleting(false);
            }
          }}
        >
          삭제
        </button>
      </td>
    </tr>
  );
}

function PensionMonthRow({ row, editing, draft, onDraft, busy, onSaved }: LedgerRowProps) {
  const [restoring, setRestoring] = useState(false);
  const basisBadge = <span className={`basis-badge ${row.isManual ? 'is-manual' : 'is-auto'}`}>{row.isManual ? '수동' : '자동'}</span>;
  if (!editing) {
    return (
      <tr className="border-t border-zinc-100 dark:border-zinc-800">
        <td className="px-3 py-3 font-semibold">{row.period}</td>
        <td className="px-3 py-3 text-right tabular-nums">{formatMoney(row.principal)}</td>
        <td className="px-3 py-3 text-right font-semibold tabular-nums">{formatMoney(row.balance)}</td>
        <td className={`px-3 py-3 text-right font-semibold tabular-nums ${row.profit < 0 ? 'text-expense' : row.profit > 0 ? 'text-gain' : ''}`}>{formatMoney(row.profit)}</td>
        <td className="px-3 py-3">{basisBadge}</td>
      </tr>
    );
  }
  const original = { a: String(row.principal), b: String(row.profit) };
  const current = draft ?? original;
  return (
    <tr className={`border-t border-zinc-100 dark:border-zinc-800 ${draft ? 'is-dirty' : ''}`}>
      <td className="px-3 py-3 font-semibold" data-label="년/월">{row.period}{draft && <span className="ledger-dirty-dot" aria-label="변경됨" />}</td>
      <td className="px-3 py-3 text-right" data-label="월 납입금">
        <LedgerAmountInput label={`${row.period} 월 납입금`} value={current.a} original={original.a} onChange={(value) => onDraft({ ...current, a: value })} />
        {row.isManual && !draft && <div className="mt-1 text-[11px] text-zinc-400">자동 {formatMoney(row.autoPrincipal)}</div>}
      </td>
      <td className="px-3 py-3 text-right font-semibold tabular-nums" data-label="계좌잔액">{formatMoney(row.balance)}</td>
      <td className="px-3 py-3 text-right" data-label="월 수익">
        <LedgerAmountInput label={`${row.period} 월 수익`} value={current.b} original={original.b} negativeTone onChange={(value) => onDraft({ ...current, b: value })} />
        {row.isManual && !draft && <div className="mt-1 text-[11px] text-zinc-400">자동 {formatMoney(row.autoProfit)}</div>}
      </td>
      <td className="px-3 py-3" data-label="계산 기준">{basisBadge}</td>
      <td className="px-3 py-3 text-right" data-label="">
        {row.isManual && (
          <button
            className="link-button text-xs"
            disabled={busy || restoring}
            onClick={async () => {
              if (!window.confirm(`${row.period}의 수동 입력을 지우고 거래에서 계산한 자동값으로 되돌릴까요?`)) return;
              setRestoring(true);
              try {
                await api.deletePensionMonth(row.period);
                await onSaved();
              } finally {
                setRestoring(false);
              }
            }}
          >
            자동값 복원
          </button>
        )}
      </td>
    </tr>
  );
}

function AssetManager({
  title,
  collapsed,
  onToggleCollapsed,
  assets,
  allAssets,
  editing,
  onSaved,
  selectedId,
  onSelect,
  inlineEditor
}: {
  title: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  editing: boolean;
  /** 편집 모드에서 선택된 계좌 */
  selectedId?: number | null;
  onSelect?: (id: number) => void;
  /** 좁은 화면에서 선택한 줄 바로 아래에 넣을 편집 패널 */
  inlineEditor?: ReactNode;
  assets: Array<{
    id: number;
    name: string;
    kind: AssetKind;
    initialValue: number;
    currentValue: number;
    isHidden: number;
    isArchived: number;
    linkedAsset: string;
    sortOrder: number;
  }>;
  allAssets: Array<{
    id: number;
    name: string;
    kind: AssetKind;
    initialValue: number;
    currentValue: number;
    isHidden: number;
    isArchived: number;
    linkedAsset: string;
    sortOrder: number;
  }>;
  onSaved: () => Promise<void>;
}) {
  const sortedAssets = [...assets].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ko'));

  const [dragId, setDragId] = useState<number | null>(null);
  const [dropId, setDropId] = useState<number | null>(null);

  /** 끌어 놓은 순서대로 이 그룹의 sortOrder를 다시 매깁니다(그룹이 쓰던 값들을 그대로 재사용). */
  async function reorder(fromId: number, toId: number) {
    if (fromId === toId) return;
    const order = sortedAssets.map((asset) => asset.id);
    const from = order.indexOf(fromId);
    const to = order.indexOf(toId);
    if (from < 0 || to < 0) return;
    order.splice(to, 0, order.splice(from, 1)[0]);
    const values = sortedAssets.map((asset) => asset.sortOrder).sort((a, b) => a - b);
    const unique = new Set(values).size === values.length;
    const base = values[0] ?? 0;
    const updates = order
      .map((id, index) => ({ asset: sortedAssets.find((item) => item.id === id)!, sortOrder: unique ? values[index] : base + index }))
      .filter(({ asset, sortOrder }) => asset.sortOrder !== sortOrder);
    for (const { asset, sortOrder } of updates) {
      await api.updateAsset(asset.id, {
        kind: asset.kind,
        initialValue: asset.initialValue,
        isHidden: Boolean(asset.isHidden),
        isArchived: Boolean(asset.isArchived),
        linkedAsset: asset.linkedAsset,
        sortOrder
      });
    }
    await onSaved();
  }

  const groupTotal = sortedAssets.filter((asset) => !asset.isHidden).reduce((sum, asset) => sum + asset.currentValue, 0);
  const shareBase = sortedAssets.filter((asset) => !asset.isHidden).reduce((sum, asset) => sum + Math.abs(asset.currentValue), 0);

  if (!editing && !assets.length) return null;

  return (
    <section className={`asset-group overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 ${editing ? 'is-editing' : ''} ${groupTotal < 0 ? 'is-liability' : ''}`}>
      <div className="asset-group-head">
        <button className="asset-group-toggle" onClick={onToggleCollapsed} aria-expanded={!collapsed}>
          <span className="asset-group-caret">{collapsed ? '▸' : '▾'}</span>
          {title}
          <span className="asset-group-count">{assets.length}개</span>
        </button>
        {assets.length > 0 && <strong className={`asset-group-total ${groupTotal < 0 ? 'text-expense' : ''}`}>{formatMoney(groupTotal)}</strong>}
      </div>
      {collapsed ? null : !assets.length ? (
        <div className="p-4 text-sm text-zinc-500">이 분류에 자산이 없습니다.</div>
      ) : editing ? (
        <ul className="asset-edit-list" aria-label={`${title} 계좌 목록`}>
          {sortedAssets.map((asset) => (
            <li
              key={asset.id}
              className={`${selectedId === asset.id ? 'is-selected' : ''} ${dragId === asset.id ? 'is-dragging' : ''} ${dropId === asset.id && dragId !== asset.id ? 'is-drop' : ''}`}
              draggable
              onDragStart={(event) => {
                setDragId(asset.id);
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', String(asset.id));
              }}
              onDragOver={(event) => {
                if (dragId == null) return;
                event.preventDefault();
                setDropId(asset.id);
              }}
              onDragLeave={() => setDropId((current) => (current === asset.id ? null : current))}
              onDrop={(event) => {
                event.preventDefault();
                const from = dragId;
                setDragId(null);
                setDropId(null);
                if (from != null) void reorder(from, asset.id);
              }}
              onDragEnd={() => {
                setDragId(null);
                setDropId(null);
              }}
            >
              <button type="button" className="asset-edit-row" aria-pressed={selectedId === asset.id} onClick={() => onSelect?.(asset.id)}>
                <span className="asset-edit-grip" aria-hidden="true" title="끌어서 순서 변경">⋮⋮</span>
                <span className="asset-edit-name">
                  <b>{asset.name}</b>
                  <span className="asset-view-tags">
                    {Boolean(asset.isHidden) && <em>계산 제외</em>}
                    {asset.kind === 'checkCard' && asset.linkedAsset && <em>연결: {asset.linkedAsset}</em>}
                    <small>초기 {formatCompactMoney(asset.initialValue)}</small>
                  </span>
                </span>
                <strong className={asset.currentValue < 0 ? 'text-expense' : ''}>{formatMoney(asset.currentValue)}</strong>
                <ChevronRight className="asset-edit-chevron" size={16} strokeWidth={2.2} aria-hidden="true" />
              </button>
              {selectedId === asset.id && inlineEditor}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="asset-view-list">
          {sortedAssets.map((asset) => {
            const share = !asset.isHidden && shareBase ? Math.abs(asset.currentValue) / shareBase : 0;
            return (
              <li key={asset.id} className={asset.isHidden ? 'is-excluded' : ''}>
                <div className="asset-view-name">
                  <span>{asset.name}</span>
                  <div className="asset-view-tags">
                    {Boolean(asset.isHidden) && <em>계산 제외</em>}
                    {asset.kind === 'checkCard' && asset.linkedAsset && <em>연결: {asset.linkedAsset}</em>}
                    <small>초기값 {formatMoney(asset.initialValue)}</small>
                  </div>
                </div>
                <div className="asset-view-share" aria-label={`그룹 내 비중 ${formatPercent(share)}`}>
                  <span><i style={{ width: `${Math.max(share > 0 ? 2 : 0, share * 100)}%` }} /></span>
                  <b>{asset.isHidden ? '—' : formatPercent(share)}</b>
                </div>
                <strong className={`asset-view-value ${asset.currentValue < 0 ? 'text-expense' : ''}`}>{formatMoney(asset.currentValue)}</strong>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function SettingsForm({
  section,
  dataPane,
  settingsPane,
  settings,
  manualPoints,
  marketData,
  onSaved,
  onManualChanged,
  onMarketReload
}: {
  section: 'settings' | 'data';
  /** 데이터 탭에서 오른쪽에 보여줄 항목 하나 (없으면 전부) */
  dataPane?: DataPane;
  /** 설정 탭에서 오른쪽에 보여줄 항목 하나 (없으면 전부) */
  settingsPane?: SettingsPane;
  settings?: AppSettings | null;
  manualPoints: ManualNetWorthPoint[];
  marketData?: MarketBenchmarkData | null;
  onSaved: () => Promise<void>;
  onManualChanged: () => Promise<void>;
  onMarketReload: () => Promise<void>;
}) {
  const show = (key: DataPane) => !dataPane || dataPane === key;
  const showS = (key: SettingsPane) => !settingsPane || settingsPane === key;
  const [appTitle, setAppTitle] = useState(settings?.appTitle ?? 'EasyMoneyBook Web');
  const [appSubtitle, setAppSubtitle] = useState(settings?.appSubtitle ?? '편한가계부 Excel 백업 분석 공간');
  const [chartGridXMonths, setChartGridXMonths] = useState(String(settings?.chartGridXMonths ?? 12));
  const [chartGridYHundredMillion, setChartGridYHundredMillion] = useState(String(Math.round((settings?.chartGridYWon ?? 100_000_000) / 100_000_000)));
  const [pensionChartGridXMonths, setPensionChartGridXMonths] = useState(String(settings?.pensionChartGridXMonths ?? 12));
  const [pensionChartGridYTenThousand, setPensionChartGridYTenThousand] = useState(String(Math.round((settings?.pensionChartGridYWon ?? 10_000_000) / 10_000)));
  const [usIndexDollarBasis, setUsIndexDollarBasis] = useState(settings?.usIndexDollarBasis ?? false);
  const [hideAllocationAmounts, setHideAllocationAmounts] = useState(settings?.hideAllocationAmounts ?? false);
  const [changeYears, setChangeYears] = useState(String(settings?.netWorthChangeYears ?? 0));
  const [changeMonths, setChangeMonths] = useState(String(settings?.netWorthChangeMonths ?? 1));
  const [manualYear, setManualYear] = useState('');
  const [manualMonth, setManualMonth] = useState('');
  const [manualAmount, setManualAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [manualError, setManualError] = useState('');
  const [manualSaving, setManualSaving] = useState(false);
  const [backupSaving, setBackupSaving] = useState(false);
  const [backupRestoring, setBackupRestoring] = useState(false);
  const [benchmarkRefreshing, setBenchmarkRefreshing] = useState(false);
  const [marketRefreshing, setMarketRefreshing] = useState(false);

  useEffect(() => {
    if (settings) {
      setAppTitle(settings.appTitle);
      setAppSubtitle(settings.appSubtitle);
      setChartGridXMonths(String(settings.chartGridXMonths ?? 12));
      setChartGridYHundredMillion(String(Math.round((settings.chartGridYWon ?? 100_000_000) / 100_000_000)));
      setPensionChartGridXMonths(String(settings.pensionChartGridXMonths ?? 12));
      setPensionChartGridYTenThousand(String(Math.round((settings.pensionChartGridYWon ?? 10_000_000) / 10_000)));
      setUsIndexDollarBasis(settings.usIndexDollarBasis ?? false);
      setHideAllocationAmounts(settings.hideAllocationAmounts ?? false);
      setChangeYears(String(settings.netWorthChangeYears ?? 0));
      setChangeMonths(String(settings.netWorthChangeMonths ?? 1));
    }
  }, [settings]);

  return (
    <div className="max-w-3xl space-y-6">
      {section === 'settings' && (
      <div className="space-y-4">
        {showS('general') && (
        <div className="space-y-4">
        <label className="block text-sm font-medium">
          이름
          <textarea
            rows={2}
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white p-2 dark:border-zinc-700 dark:bg-zinc-950"
            value={appTitle}
            onChange={(event) => setAppTitle(event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium">
          부제목
          <input
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white p-2 dark:border-zinc-700 dark:bg-zinc-950"
            value={appSubtitle}
            onChange={(event) => setAppSubtitle(event.target.value)}
          />
        </label>
        </div>
        )}
        {showS('networth') && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">월별 순자산 차트</h3>
          <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            X축 점선 간격
            <div className="mt-1 flex items-center gap-2">
              <input
                className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-right dark:border-zinc-700 dark:bg-zinc-950"
                inputMode="numeric"
                value={chartGridXMonths}
                onChange={(event) => setChartGridXMonths(event.target.value.replace(/\D/g, ''))}
              />
              <span className="shrink-0 text-sm text-zinc-500">개월</span>
            </div>
          </label>
          <label className="block text-sm font-medium">
            Y축 점선 간격
            <div className="mt-1 flex items-center gap-2">
              <input
                className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-right dark:border-zinc-700 dark:bg-zinc-950"
                inputMode="numeric"
                value={chartGridYHundredMillion}
                onChange={(event) => setChartGridYHundredMillion(event.target.value.replace(/\D/g, ''))}
              />
              <span className="shrink-0 text-sm text-zinc-500">억원</span>
            </div>
          </label>
          </div>
          <div className="settings-subblock">
            <h3 className="mb-1 text-sm font-semibold">순자산 변화 비교 기간</h3>
            <p className="mb-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">대시보드 '월별 순자산 변화'에서 최근 달을 몇 년 몇 개월 전과 비교할지 정해요. 기본은 직전 1개월이에요.</p>
            <div className="form-row is-period">
              <label className="form-field is-narrow">
                <span>년</span>
                <div className="unit-input"><input inputMode="numeric" autoComplete="off" value={changeYears} onChange={(event) => { setChangeYears(event.target.value.replace(/\D/g, '').slice(0, 2)); setSettingsMessage(null); }} /><em>년</em></div>
              </label>
              <label className="form-field is-narrow">
                <span>개월</span>
                <div className="unit-input"><input inputMode="numeric" autoComplete="off" value={changeMonths} onChange={(event) => { setChangeMonths(event.target.value.replace(/\D/g, '').slice(0, 2)); setSettingsMessage(null); }} /><em>개월</em></div>
              </label>
              <p className="settings-period-preview">
                {(() => {
                  const years = Math.min(50, Number(changeYears || 0));
                  const months = Math.min(11, Number(changeMonths || 0));
                  if (!years && !months) return '0년 0개월은 저장하면 직전 1개월로 맞춰져요.';
                  return `최근 달을 ${[years ? `${years}년` : '', months ? `${months}개월` : ''].filter(Boolean).join(' ')} 전 달과 비교해요.${Number(changeMonths || 0) > 11 ? ' (개월은 0~11까지)' : ''}`;
                })()}
              </p>
            </div>
          </div>
        </div>
        )}
        {showS('pension') && (
        <div className="space-y-4">
        <div>
          <h3 className="mb-2 text-sm font-semibold">연금저축 차트</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              X축 점선 간격
              <div className="mt-1 flex items-center gap-2">
                <input
                  className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-right dark:border-zinc-700 dark:bg-zinc-950"
                  inputMode="numeric"
                  value={pensionChartGridXMonths}
                  onChange={(event) => setPensionChartGridXMonths(event.target.value.replace(/\D/g, ''))}
                />
                <span className="shrink-0 text-sm text-zinc-500">개월</span>
              </div>
            </label>
            <label className="block text-sm font-medium">
              Y축 점선 간격
              <div className="mt-1 flex items-center gap-2">
                <input
                  className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-right dark:border-zinc-700 dark:bg-zinc-950"
                  inputMode="numeric"
                  value={pensionChartGridYTenThousand}
                  onChange={(event) => setPensionChartGridYTenThousand(event.target.value.replace(/\D/g, ''))}
                />
                <span className="shrink-0 text-sm text-zinc-500">만원</span>
              </div>
            </label>
          </div>
          <div className="asset-editor-switches mt-4">
            <label className="asset-switch">
              <span>
                <b>미국 지수 달러 기준</b>
                <small>켜면 나스닥100·S&amp;P500 수익률을 원화 환산 없이 달러 기준으로 비교해요.</small>
              </span>
              <input type="checkbox" role="switch" checked={usIndexDollarBasis} onChange={(event) => { setUsIndexDollarBasis(event.target.checked); setSettingsMessage(null); }} />
              <i aria-hidden="true" />
            </label>
          </div>
        </div>
        </div>
        )}
        {showS('dashboard') && (
        <div className="space-y-4">
          <h3 className="text-sm font-semibold">대시보드 표시</h3>
          <div className="asset-editor-switches">
            <label className="asset-switch">
              <span>
                <b>대시보드 자산 구성에서 금액 숨기기</b>
                <small>켜면 자산 구성 카드에 비중(%)만 보이고 금액은 가려져요.</small>
              </span>
              <input type="checkbox" role="switch" checked={hideAllocationAmounts} onChange={(event) => { setHideAllocationAmounts(event.target.checked); setSettingsMessage(null); }} />
              <i aria-hidden="true" />
            </label>
          </div>
        </div>
        )}
        <button
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            setSettingsMessage(null);
            try {
              await api.updateSettings({
                appTitle,
                appSubtitle,
                chartGridXMonths: Number(chartGridXMonths || 12),
                chartGridYWon: Number(chartGridYHundredMillion || 1) * 100_000_000,
                pensionChartGridXMonths: Number(pensionChartGridXMonths || 12),
                pensionChartGridYWon: Number(pensionChartGridYTenThousand || 1000) * 10_000,
                usIndexDollarBasis,
                hideAllocationAmounts,
                netWorthChangeYears: Number(changeYears || 0),
                netWorthChangeMonths: Number(changeMonths || 0),
                wealthBenchmark: settings?.wealthBenchmark ?? null
              });
              await onSaved();
              setSettingsMessage({ tone: 'ok', text: '저장했어요. 바뀐 설정이 화면에 반영됐어요.' });
            } catch (error) {
              setSettingsMessage({ tone: 'error', text: error instanceof Error ? error.message : '설정을 저장하지 못했어요.' });
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? '저장 중…' : '저장'}
        </button>
        {settingsMessage && <p className={`form-message is-${settingsMessage.tone}`} role="status">{settingsMessage.text}</p>}
      </div>
      )}

      {section === 'data' && (
      <>
      {show('backup') && (
      <section className="data-section is-primary">
        <h3 className="text-sm font-semibold">전체 데이터 백업 및 복원</h3>
        <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
          거래, 자산, 연금저축, 수동 순자산과 모든 설정을 하나의 전용 백업 파일에 저장합니다.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <button
            className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-50"
            disabled={backupSaving || backupRestoring}
            onClick={async () => {
              setBackupSaving(true);
              try {
                const result = await api.exportBackup();
                window.alert(`${result.transactionCount.toLocaleString()}건의 거래가 포함된 백업 파일을 저장했습니다.`);
              } catch (error) {
                if (!(error instanceof DOMException && error.name === 'AbortError')) {
                  window.alert(error instanceof Error ? error.message : '전체 데이터 백업에 실패했습니다.');
                }
              } finally {
                setBackupSaving(false);
              }
            }}
          >
            {backupSaving ? '백업 중...' : '전체 데이터 백업'}
          </button>
          <label
            className={`inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 ${
              backupSaving || backupRestoring ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            {backupRestoring ? '복원 중...' : '전체 데이터 복원'}
            <input
              className="hidden"
              type="file"
              disabled={backupSaving || backupRestoring}
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.currentTarget.value = '';
                if (!file) return;
                setBackupRestoring(true);
                try {
                  const summary = await api.inspectBackup(file);
                  const exportedAt = summary.exportedAt ? dayjs(summary.exportedAt).format('YYYY-MM-DD HH:mm') : '알 수 없음';
                  const confirmed = window.confirm(
                    `백업 일시: ${exportedAt}\n거래: ${summary.transactionCount.toLocaleString()}건\n자산: ${summary.assetCount.toLocaleString()}개\n업로드 기록: ${summary.importFileCount.toLocaleString()}개\n\n현재 브라우저의 모든 데이터를 이 백업으로 교체할까요?`
                  );
                  if (!confirmed) return;
                  await api.restoreBackup(file);
                  window.alert('전체 데이터 복원이 완료되었습니다. 복원된 화면을 다시 불러옵니다.');
                  window.location.reload();
                } catch (error) {
                  window.alert(error instanceof Error ? error.message : '전체 데이터 복원에 실패했습니다.');
                } finally {
                  setBackupRestoring(false);
                }
              }}
            />
          </label>
        </div>
        <p className="mt-2 text-xs text-expense">복원하면 이 브라우저의 현재 데이터가 백업 파일의 내용으로 교체됩니다.</p>
      </section>
      )}

      {show('wealth') && (
      <section className="data-section">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">대한민국 가구 순자산 통계</h3>
            <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
              국가데이터처·한국은행·금융감독원의 공식 조사와 NH투자증권의 상위 가구 마이크로데이터 분석을 함께 사용합니다. 가구 단위이며 부동산 등 실물자산을 포함합니다.
            </p>
          </div>
          <button
            className="btn-outline"
            disabled={benchmarkRefreshing}
            onClick={async () => {
              setBenchmarkRefreshing(true);
              try {
                await api.refreshWealthBenchmark();
                await onSaved();
              } catch (error) {
                window.alert(error instanceof Error ? error.message : '순자산 통계 갱신에 실패했습니다.');
              } finally {
                setBenchmarkRefreshing(false);
              }
            }}
          >
            {benchmarkRefreshing ? '불러오는 중...' : '최신 순자산 통계 불러오기'}
          </button>
        </div>
        {settings?.wealthBenchmark ? (
          <div className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
            <p>전국 평균 {formatKoreanMoney(settings.wealthBenchmark.averageNetWorth)} · 중앙값 {formatKoreanMoney(settings.wealthBenchmark.medianNetWorth)}</p>
            <p>{settings.wealthBenchmark.referenceDate} 기준 · {settings.wealthBenchmark.surveyYear}년 조사 · 발표 {settings.wealthBenchmark.publishedAt}</p>
            {settings.wealthBenchmark.sourceCheckedAt && <p>공식 자료 확인 {dayjs(settings.wealthBenchmark.sourceCheckedAt).format('YYYY.MM.DD HH:mm:ss')}</p>}
            <p>마지막 갱신 {dayjs(settings.wealthBenchmark.refreshedAt).format('YYYY.MM.DD HH:mm:ss')}</p>
            <div className="flex flex-col items-start gap-0.5">
              <a className="font-medium text-gain underline underline-offset-2" href={settings.wealthBenchmark.sourceUrl} target="_blank" rel="noreferrer">{settings.wealthBenchmark.sourceName}</a>
              {settings.wealthBenchmark.upperTailSourceUrl && (
                <a className="font-medium text-gain underline underline-offset-2" href={settings.wealthBenchmark.upperTailSourceUrl} target="_blank" rel="noreferrer">
                  {settings.wealthBenchmark.upperTailSourceName}{settings.wealthBenchmark.upperTailPublishedAt ? ` · 발표 ${settings.wealthBenchmark.upperTailPublishedAt}` : ''}
                  {settings.wealthBenchmark.upperTailReferenceDate ? ` · 기준 ${settings.wealthBenchmark.upperTailReferenceDate}` : ''}
                </a>
              )}
            </div>
            {settings.wealthBenchmark.percentiles.some((row) => row.percentile >= 95) && (
              <p className="mt-1 font-medium text-zinc-600 dark:text-zinc-300">
                상위 10% {formatCompactMoney(settings.wealthBenchmark.percentiles.find((row) => row.percentile === 90)?.amount ?? 0)} · 상위 5% {formatCompactMoney(settings.wealthBenchmark.percentiles.find((row) => row.percentile === 95)?.amount ?? 0)} · 상위 1% {formatCompactMoney(settings.wealthBenchmark.percentiles.find((row) => row.percentile === 99)?.amount ?? 0)} · 상위 0.1% {formatCompactMoney(settings.wealthBenchmark.percentiles.find((row) => row.percentile === 99.9)?.amount ?? 0)}
              </p>
            )}
          </div>
        ) : (
          <p className="mt-3 text-xs text-zinc-400">아직 통계를 받아오지 않았습니다. 위 버튼을 눌러 최초 갱신해 주세요.</p>
        )}
        <p className="mt-2 text-[11px] leading-4 text-zinc-400">표의 백분율은 공개된 분위 경계값 사이를 로그 보간한 추정치입니다. 97.1억원 이상은 상위 0.1% 미만으로만 표시하며 개인이 아닌 가구 순자산 비교입니다.</p>
      </section>
      )}

      {show('market') && (
      <section className="data-section">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">시장 지수 데이터</h3>
            <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
              코스피, 나스닥100, S&amp;P500과 원/달러 환율의 완료된 월말 자료입니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className="btn-outline"
              disabled={marketRefreshing}
              onClick={async () => {
                setMarketRefreshing(true);
                try {
                  await onMarketReload();
                } catch (error) {
                  window.alert(error instanceof Error ? error.message : '시장 지수 데이터를 다시 불러오지 못했습니다.');
                } finally {
                  setMarketRefreshing(false);
                }
              }}
            >
              {marketRefreshing ? '불러오는 중...' : '최신 데이터 다시 불러오기'}
            </button>
            <a
              className="btn-outline"
              href="https://github.com/hopeon0522/easy-moneybook-web/actions/workflows/pages.yml"
              target="_blank"
              rel="noreferrer"
            >
              새 월말 자료 갱신
            </a>
          </div>
        </div>
        {marketData ? (
          <div className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
            <p>최근 완료 기준월 {marketData.completedThrough}</p>
            <p>마지막 데이터 생성 {dayjs(marketData.updatedAt).format('YYYY.MM.DD HH:mm:ss')}</p>
          </div>
        ) : (
          <p className="mt-3 text-xs text-zinc-400">시장 지수 데이터를 아직 불러오지 못했습니다.</p>
        )}
        <p className="mt-2 text-[11px] leading-4 text-zinc-400">새 월말 자료 갱신 화면에서 Run workflow를 실행하면 지수 파일 생성과 홈페이지 배포가 함께 진행됩니다.</p>
      </section>
      )}


      {show('manual') && (
      <section className="data-section is-manual">
        <h3 className="text-sm font-semibold">과거 순자산 수동 입력</h3>
        <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">엑셀 기록이 없는 과거 달의 순자산을 넣으면 순자산 차트가 그 달부터 이어져요.</p>
        <div className="pt-1">
        <div className="form-row mt-3">
          <label className="form-field is-narrow">
            <span>년</span>
            <input inputMode="numeric" autoComplete="off" placeholder="2023" value={manualYear} onChange={(event) => { setManualYear(event.target.value.replace(/\D/g, '').slice(0, 4)); setManualError(''); }} />
          </label>
          <label className="form-field is-narrow">
            <span>월</span>
            <input inputMode="numeric" autoComplete="off" placeholder="12" value={manualMonth} onChange={(event) => { setManualMonth(event.target.value.replace(/\D/g, '').slice(0, 2)); setManualError(''); }} />
          </label>
          <label className="form-field is-wide">
            <span>그 달의 순자산</span>
            <input className="text-right tabular-nums" inputMode="numeric" autoComplete="off" value={formatAmountInput(manualAmount)} onChange={(event) => { setManualAmount(formatAmountInput(event.target.value)); setManualError(''); }} />
            <small>{manualAmount && manualAmount !== '-' ? formatKoreanMoney(parseAmountInput(manualAmount)) : '엑셀 기록이 없는 과거 달의 순자산 (부채는 빼고)'}</small>
          </label>
          <button
            className="form-submit"
            disabled={manualSaving}
            onClick={async () => {
              const monthNumber = Number(manualMonth);
              if (manualYear.length !== 4 || !monthNumber || monthNumber > 12) {
                setManualError('년은 4자리, 월은 1~12로 입력해 주세요.');
                return;
              }
              if (!manualAmount || manualAmount === '-') {
                setManualError('순자산 금액을 입력해 주세요.');
                return;
              }
              const period = `${manualYear}-${manualMonth.padStart(2, '0')}`;
              setManualSaving(true);
              try {
                await api.addManualNetWorth({ period, amount: parseAmountInput(manualAmount) });
                setManualYear('');
                setManualMonth('');
                setManualAmount('');
                await onManualChanged();
              } catch (error) {
                setManualError(error instanceof Error ? error.message : '수동 순자산을 저장하지 못했어요.');
              } finally {
                setManualSaving(false);
              }
            }}
          >
            {manualSaving ? '저장 중…' : '추가'}
          </button>
        </div>
        {manualError && <p className="form-message is-error" role="alert">{manualError}</p>}
        <div className="mt-3 overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="min-w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs font-semibold text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                <th className="px-3 py-3">년/월</th>
                <th className="px-3 py-3 text-right">순자산</th>
                <th className="px-3 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {manualPoints.length ? (
                manualPoints.map((point) => (
                  <tr key={point.id} className="border-t border-zinc-100 dark:border-zinc-800">
                    <td className="px-3 py-3 font-medium">{point.period}</td>
                    <td className="px-3 py-3 text-right font-semibold">{formatMoney(point.amount)}</td>
                    <td className="px-3 py-3 text-right">
                      <button
                        className="rounded-lg border border-expense/30 px-3 py-1.5 text-xs font-semibold text-expense hover:bg-expense-soft"
                        onClick={async () => {
                          if (!window.confirm(`${point.period} 수동 순자산(${formatMoney(point.amount)})을 삭제할까요? 되돌릴 수 없어요.`)) return;
                          await api.deleteManualNetWorth(point.id);
                          await onManualChanged();
                        }}
                      >
                        삭제
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="px-3 py-4 text-sm text-zinc-500" colSpan={3}>
                    입력된 과거 순자산이 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </div>
      </section>
      )}
      </>
      )}
    </div>
  );
}

type EditableAsset = {
  id: number;
  name: string;
  kind: AssetKind;
  initialValue: number;
  currentValue: number;
  isHidden: number;
  isArchived: number;
  linkedAsset: string;
  sortOrder: number;
};

/** 입력란에 보이는 금액 문자열: 쉼표 + 맨 앞 '-'만 허용 */
function formatAmountInput(raw: string) {
  const negative = raw.trim().startsWith('-');
  const digits = raw.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return negative ? '-' : '';
  return `${negative ? '-' : ''}${Number(digits).toLocaleString('ko-KR')}`;
}

function parseAmountInput(text: string) {
  const digits = text.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  return (text.trim().startsWith('-') ? -1 : 1) * Number(digits);
}

/** 자산 편집 패널 (v0.15): 한 계좌의 분류·연결 계좌·초기 금액·계산 포함·숨김·순서를 고치고 한 번에 저장 */
function AssetEditor({
  asset,
  allAssets,
  groupAssets,
  onSaved,
  onClose,
  onDirtyChange
}: {
  asset: EditableAsset;
  allAssets: EditableAsset[];
  /** 같은 그룹(순서 이동 대상) — 화면과 같은 정렬 */
  groupAssets: EditableAsset[];
  onSaved: () => Promise<void>;
  onClose: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const initialText = formatAmountInput(String(Math.round(asset.initialValue ?? 0)));
  const [kind, setKind] = useState<AssetKind>(asset.kind);
  const [linkedAsset, setLinkedAsset] = useState(asset.linkedAsset ?? '');
  const [amount, setAmount] = useState(initialText);
  const [included, setIncluded] = useState(!asset.isHidden);
  const [archived, setArchived] = useState(Boolean(asset.isArchived));
  const [saving, setSaving] = useState(false);
  const [moving, setMoving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const amountValue = parseAmountInput(amount);
  const dirty =
    kind !== asset.kind ||
    (kind === 'checkCard' ? linkedAsset : '') !== (asset.kind === 'checkCard' ? asset.linkedAsset ?? '' : '') ||
    amountValue !== Math.round(asset.initialValue ?? 0) ||
    included !== !asset.isHidden ||
    archived !== Boolean(asset.isArchived);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const linkable = allAssets.filter((item) => item.id !== asset.id && !['card', 'checkCard', 'loan', 'realEstate'].includes(item.kind));
  const index = groupAssets.findIndex((item) => item.id === asset.id);
  const fieldId = `asset-${asset.id}`;

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      await api.updateAsset(asset.id, {
        kind,
        initialValue: amountValue,
        isHidden: !included,
        isArchived: archived,
        linkedAsset: kind === 'checkCard' ? linkedAsset : '',
        sortOrder: asset.sortOrder
      });
      onDirtyChange(false);
      await onSaved();
      setMessage({ tone: 'ok', text: '저장했어요' });
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : '저장하지 못했어요. 다시 시도해 주세요.' });
    } finally {
      setSaving(false);
    }
  }

  async function move(direction: -1 | 1) {
    const neighbor = groupAssets[index + direction];
    if (!neighbor) return;
    setMoving(true);
    try {
      const sameOrder = neighbor.sortOrder === asset.sortOrder;
      await Promise.all([
        api.updateAsset(asset.id, {
          kind: asset.kind,
          initialValue: asset.initialValue,
          isHidden: Boolean(asset.isHidden),
          isArchived: Boolean(asset.isArchived),
          linkedAsset: asset.linkedAsset,
          sortOrder: sameOrder ? neighbor.sortOrder + direction : neighbor.sortOrder
        }),
        api.updateAsset(neighbor.id, {
          kind: neighbor.kind,
          initialValue: neighbor.initialValue,
          isHidden: Boolean(neighbor.isHidden),
          isArchived: Boolean(neighbor.isArchived),
          linkedAsset: neighbor.linkedAsset,
          sortOrder: asset.sortOrder
        })
      ]);
      await onSaved();
    } finally {
      setMoving(false);
    }
  }

  return (
    <div className="asset-editor" aria-label={`${asset.name} 편집`}>
      <div className="asset-editor-head">
        <div>
          <h3>{asset.name}</h3>
          <p>현재 잔액 <b className={asset.currentValue < 0 ? 'text-expense' : ''}>{formatMoney(asset.currentValue)}</b></p>
        </div>
        <button type="button" className="asset-editor-close" aria-label="편집 닫기" onClick={onClose}><X size={18} strokeWidth={2.2} /></button>
      </div>

      <fieldset className="asset-editor-field">
        <legend>분류</legend>
        <div className="asset-kind-chips">
          {(Object.keys(assetKindLabels) as AssetKind[]).map((item) => (
            <button key={item} type="button" aria-pressed={kind === item} className={kind === item ? 'is-on' : ''} onClick={() => setKind(item)}>
              {assetKindLabels[item]}
            </button>
          ))}
        </div>
        {kind !== asset.kind && <p className="asset-editor-help">저장하면 '{assetKindLabels[kind]}' 그룹으로 옮겨져요.</p>}
      </fieldset>

      {kind === 'checkCard' && (
        <div className="asset-editor-field">
          <label htmlFor={`${fieldId}-linked`}>연결 계좌</label>
          <select id={`${fieldId}-linked`} value={linkedAsset} onChange={(event) => setLinkedAsset(event.target.value)}>
            <option value="">선택 안 함</option>
            {linkable.map((item) => (
              <option key={item.id} value={item.name}>{item.name}</option>
            ))}
          </select>
          <p className="asset-editor-help">체크카드 사용액이 이 계좌에서 빠져나가는 것으로 계산돼요.</p>
        </div>
      )}

      <div className="asset-editor-field">
        <label htmlFor={`${fieldId}-amount`}>초기 금액</label>
        <div className="asset-amount-input">
          <input
            id={`${fieldId}-amount`}
            name="initialValue"
            inputMode="numeric"
            autoComplete="off"
            value={amount}
            onChange={(event) => setAmount(formatAmountInput(event.target.value))}
          />
          <span>원</span>
        </div>
        <p className="asset-editor-help">
          <b>{formatKoreanMoney(amountValue)}</b> · 첫 거래 전 잔액이에요. 대출·카드는 앞에 '-'를 붙여요.
        </p>
      </div>

      <div className="asset-editor-switches">
        <label className="asset-switch">
          <span>
            <b>순자산 계산에 포함</b>
            <small>끄면 합계·비중에서 빠지고 '계산 제외'로 표시돼요.</small>
          </span>
          <input type="checkbox" role="switch" checked={included} onChange={(event) => setIncluded(event.target.checked)} />
          <i aria-hidden="true" />
        </label>
        <label className="asset-switch">
          <span>
            <b>목록에서 숨기기</b>
            <small>해지한 계좌 정리용. 아래 '숨김' 그룹으로 옮겨져요.</small>
          </span>
          <input type="checkbox" role="switch" checked={archived} onChange={(event) => setArchived(event.target.checked)} />
          <i aria-hidden="true" />
        </label>
      </div>

      <div className="asset-editor-field">
        <span className="asset-editor-label">순서</span>
        <div className="asset-order">
          <button type="button" disabled={index <= 0 || moving || saving} onClick={() => void move(-1)}>
            <ArrowUp size={15} strokeWidth={2.2} />위로
          </button>
          <button type="button" disabled={index < 0 || index >= groupAssets.length - 1 || moving || saving} onClick={() => void move(1)}>
            <ArrowDown size={15} strokeWidth={2.2} />아래로
          </button>
          <span className="asset-editor-help">{index + 1} / {groupAssets.length}<span className="asset-drag-hint"> · 목록에서 끌어도 돼요</span></span>
        </div>
      </div>

      {message && <p className={`asset-editor-message is-${message.tone}`} role="status">{message.text}</p>}

      <div className="asset-editor-actions">
        <button type="button" className="is-secondary" disabled={saving} onClick={onClose}>{dirty ? '취소' : '닫기'}</button>
        <button type="button" className="is-primary" disabled={saving || !dirty} onClick={() => void save()}>
          {saving ? '저장 중…' : dirty ? '저장' : '변경 없음'}
        </button>
      </div>
    </div>
  );
}

function ReplaceImport({ sourceFile, onDone }: { sourceFile: string; onDone: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <label className="inline-flex cursor-pointer items-center rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold dark:border-zinc-700">
      {busy ? '수정 중...' : '파일 선택'}
      <input
        className="hidden"
        type="file"
        accept=".xlsx"
        disabled={busy}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          setBusy(true);
          try {
            await api.replaceImport(sourceFile, file);
            await onDone();
          } catch (error) {
            window.alert(error instanceof Error ? error.message : '파일 수정에 실패했습니다.');
          } finally {
            setBusy(false);
            event.target.value = '';
          }
        }}
      />
    </label>
  );
}
