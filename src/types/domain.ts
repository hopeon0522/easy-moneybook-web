export type TransactionType = 'income' | 'expense' | 'transfer';

export interface Transaction {
  id: number;
  date: string;
  amount: number;
  type: TransactionType;
  category: string;
  subcategory: string;
  asset: string;
  counterAsset: string;
  memo: string;
  tag: string;
  balance: number | null;
  merchant: string;
  sourceFile: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardData {
  summary: {
    latestPeriod: string;
    monthIncome: number;
    monthExpense: number;
    monthNet: number;
    totalAssets: number;
    liabilities: number;
    netWorth: number;
  };
  recent: Transaction[];
  categoryPie: Array<{ name: string; value: number }>;
  monthlyBars: Array<{ month: string; income: number; expense: number }>;
  monthlyCashflow: Array<{ month: string; income: number; expense: number; net: number; hasData: boolean }>;
  assetLine: Array<{ month: string; netWorth: number; isManual?: number }>;
  assetLineYearly: Array<{ year: string; month?: string; netWorth: number; isManual?: number }>;
  debtRatioLine: Array<{ month: string; debtRatio: number }>;
  debtRatioLineYearly: Array<{ year: string; month?: string; debtRatio: number }>;
  pensionLine: Array<{ month: string; principal: number; profit: number; total: number }>;
}

export interface Metadata {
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
  categories: Array<{ id: number; name: string; parentName: string; type: string }>;
  tags: Array<{ id: number; name: string }>;
}

export type AssetKind = 'savings' | 'investment' | 'realEstate' | 'card' | 'checkCard' | 'loan' | 'other';

export interface ImportFile {
  id: number;
  sourceFile: string;
  storedPath: string;
  transactionCount: number;
  firstDate: string;
  lastDate: string;
  uploadedAt: string;
  updatedAt: string;
}

export interface CategoryExpenseData {
  selectedPeriod: string;
  type: 'income' | 'expense';
  summary: {
    income: number;
    expense: number;
  };
  periods: string[];
  rows: Array<{ name: string; value: number; signedValue: number }>;
}

export interface AnnualCategoryData {
  year: string;
  availableMonths: number[];
  income: number;
  expense: number;
  rows: Array<{ name: string; months: number[]; total: number; average: number; percent: number }>;
}

export interface AppSettings {
  appTitle: string;
  appSubtitle: string;
  chartGridXMonths: number;
  chartGridYWon: number;
  pensionChartGridXMonths: number;
  pensionChartGridYWon: number;
  usIndexDollarBasis: boolean;
  hideAllocationAmounts: boolean;
  /** 월별 순자산 변화 요약: 최근 달과 비교할 기간 (직전 N년 M개월) */
  netWorthChangeYears: number;
  netWorthChangeMonths: number;
  wealthBenchmark: WealthBenchmark | null;
}

export type MarketBenchmarkKey = 'kospi' | 'nasdaq100' | 'sp500';

export interface MarketBenchmarkData {
  updatedAt: string;
  completedThrough: string;
  series: Record<MarketBenchmarkKey | 'usdkrw', Array<{ month: string; date: string; value: number }>>;
}

export interface PensionPerformanceData {
  savings: Array<{ month: string; twr: number }>;
  retirement: Array<{ month: string; twr: number }>;
}

export interface WealthBenchmark {
  surveyYear: number;
  referenceDate: string;
  publishedAt: string;
  sourceCheckedAt?: string;
  refreshedAt: string;
  averageNetWorth: number;
  medianNetWorth: number;
  percentiles: Array<{ percentile: number; amount: number }>;
  sourceName: string;
  sourceUrl: string;
  upperTailSurveyYear?: number;
  upperTailReferenceDate?: string;
  upperTailPublishedAt?: string;
  upperTailSourceName?: string;
  upperTailSourceUrl?: string;
}

export interface ManualNetWorthPoint {
  id: number;
  period: string;
  amount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PensionSavingsData {
  assetName: string;
  initialValue: number;
  rows: Array<{
    period: string;
    principal: number;
    profit: number;
    balance: number;
    autoPrincipal: number;
    autoProfit: number;
    isManual: boolean;
  }>;
}
