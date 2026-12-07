import { useMemo } from 'react';
import { ChartPie, Landmark, PiggyBank, Receipt, ShieldCheck, Wallet } from 'lucide-react';
import { TitleIcon } from './TitleIcon';
import { DeltaBadge, MiniBars, ProgressMeter, Sparkline } from './KpiParts';
import type { DashboardData, Metadata } from '../types/domain';
import { formatMoney } from '../utils/format';
import {
  assetAllocation,
  formatPercent,
  formatSigned,
  latestDebtRatio,
  liquidityMonths,
  netWorthChanges,
  savingsRates,
  sparklinePath,
  topHoldings,
  type Change
} from '../utils/insights';

type Props = {
  data?: DashboardData | null;
  assets?: Metadata['assets'];
  hideAllocationAmounts?: boolean;
};

function ChangeChip({ change, label }: { change: Change; label: string }) {
  if (!change) return <span className="delta-chip is-flat">{label} —</span>;
  const tone = change.amount > 0 ? 'is-up' : change.amount < 0 ? 'is-down' : 'is-flat';
  const arrow = change.amount > 0 ? '▲' : change.amount < 0 ? '▼' : '';
  return (
    <span className={`delta-chip ${tone}`} title={`${change.fromMonth} 대비`}>
      <span className="delta-label">{label}</span>
      {arrow} {formatSigned(change.amount, formatMoney)}
      {change.rate != null && <span className="delta-rate">({formatSigned(change.rate * 100, (value) => `${value.toFixed(1)}%`)})</span>}
    </span>
  );
}

function Donut({ groups }: { groups: Array<{ key: string; share: number; color: string }> }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <svg className="alloc-donut" viewBox="0 0 120 120" role="img" aria-label="자산 구성 비중">
      <circle cx="60" cy="60" r={radius} fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="16" />
      {groups.map((group) => {
        const length = group.share * circumference;
        const segment = (
          <circle
            key={group.key}
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={group.color}
            strokeWidth="16"
            strokeDasharray={`${Math.max(0, length - 1.5)} ${circumference}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 60 60)"
          />
        );
        offset += length;
        return segment;
      })}
    </svg>
  );
}

/** KPI 카드용 최근 12개월 추이 (표시 전용, 기존 대시보드 값만 읽음) */
function kpiTrends(data?: DashboardData | null) {
  const months = [...(data?.monthlyCashflow ?? [])].reverse().filter((row) => row.hasData);
  const savings = months.filter((row) => row.income > 0).map((row) => row.net / row.income);
  const expenses = months.map((row) => row.expense);
  const expenseLabels = months.map((row) => row.month);
  const debt = (data?.debtRatioLine ?? []).slice(-13).map((row) => row.debtRatio);
  const latestExpense = expenses.length ? expenses[expenses.length - 1] : null;
  const averageExpense = expenses.length ? expenses.reduce((sum, value) => sum + value, 0) / expenses.length : 0;
  return {
    savings,
    savingsDelta: savings.length >= 2 ? (savings[savings.length - 1] - savings[savings.length - 2]) * 100 : null,
    expenses,
    expenseLabels,
    expenseVsAverage: latestExpense != null && averageExpense ? ((latestExpense - averageExpense) / averageExpense) * 100 : null,
    debt,
    debtDelta: debt.length >= 2 ? debt[debt.length - 1] - debt[0] : null,
    debtSpan: debt.length - 1
  };
}

const pointText = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(1)}%p`;
const percentText = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;

export function WealthOverview({ data, assets, hideAllocationAmounts = false }: Props) {
  const summary = data?.summary;
  const view = useMemo(() => {
    const allocation = assetAllocation(assets);
    const rates = savingsRates(data?.monthlyCashflow);
    return {
      allocation,
      holdings: topHoldings(assets),
      changes: netWorthChanges(data?.assetLine),
      rates,
      liquidity: liquidityMonths(assets, rates.averageExpense),
      debtRatio: latestDebtRatio(data?.debtRatioLine),
      trend: kpiTrends(data),
      spark: sparklinePath((data?.assetLine ?? []).slice(-24).map((row) => row.netWorth), 260, 64)
    };
  }, [assets, data]);
  const assetGroups = view.allocation.groups.filter((group) => !group.liability);
  const liabilityGroups = view.allocation.groups.filter((group) => group.liability);
  const period = summary?.latestPeriod ? summary.latestPeriod.replace('-', '. ') : '';
  const loading = !data;
  const assetsLoading = !assets;

  return (
    <>
      <section className="wealth-overview">
        <div className="wealth-hero">
          <div className="wealth-headline">
            <span className="eyebrow">순자산 · Net Worth</span>
            {loading ? <strong className="skeleton skeleton-hero" aria-label="불러오는 중">&nbsp;</strong> : <strong>{formatMoney(summary?.netWorth ?? 0)}</strong>}
            <div className="delta-row">
              {loading ? <span className="skeleton skeleton-chip" /> : <ChangeChip change={view.changes.month} label="전월" />}
              {loading ? <span className="skeleton skeleton-chip" /> : <ChangeChip change={view.changes.year} label="1년" />}
            </div>
            <small>{loading ? '내 브라우저에 저장된 데이터를 불러오는 중…' : period ? `${period} 기준 · 이 브라우저에 저장된 데이터` : '데이터 없음'}</small>
          </div>
          {view.spark.line && (
            <svg className="wealth-spark" viewBox="0 0 260 64" preserveAspectRatio="none" aria-hidden="true">
              <path d={view.spark.area} className="spark-area" />
              <path d={view.spark.line} className="spark-line" />
            </svg>
          )}
          <div className="wealth-breakdown">
            <div><span>총자산</span>{loading ? <strong className="skeleton skeleton-line">&nbsp;</strong> : <strong>{formatMoney(summary?.totalAssets ?? 0)}</strong>}</div>
            <div><span>총부채</span>{loading ? <strong className="skeleton skeleton-line">&nbsp;</strong> : <strong className="liability-value">{formatMoney(summary?.liabilities ?? 0)}</strong>}</div>
          </div>
        </div>

        <div className="allocation-card">
          <div className="card-head">
            <h2><TitleIcon icon={ChartPie} />자산 구성</h2>
            <span className="muted-note">자산 탭 기준 현재 잔액</span>
          </div>
          {assetsLoading ? (
            <div className="alloc-body" aria-label="불러오는 중">
              <div className="alloc-chart"><span className="skeleton skeleton-donut" /></div>
              <div className="skeleton-stack"><span className="skeleton skeleton-line" /><span className="skeleton skeleton-line" /><span className="skeleton skeleton-line" /></div>
            </div>
          ) : assetGroups.length ? (
            <div className="alloc-body">
              <div className="alloc-chart">
                <Donut groups={assetGroups} />
                <div className="alloc-center">{hideAllocationAmounts ? <><span>자산</span><strong>{assetGroups.length}개 분류</strong></> : <><span>자산</span><strong>{Math.round(view.allocation.assetTotal / 10000).toLocaleString('ko-KR')}만</strong></>}</div>
              </div>
              <ul className="alloc-list">
                {assetGroups.map((group) => (
                  <li key={group.key}>
                    <i style={{ background: group.color }} />
                    <span>{group.label}</span>
                    <b>{formatPercent(group.share)}</b>
                    {!hideAllocationAmounts && <em>{formatMoney(group.value)}</em>}
                  </li>
                ))}
                {liabilityGroups.map((group) => (
                  <li key={group.key} className="is-liability">
                    <i style={{ background: group.color }} />
                    <span>{group.label}</span>
                    <b>부채</b>
                    {!hideAllocationAmounts && <em>{formatMoney(group.value)}</em>}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="empty-note">자산 탭에 계좌가 등록되면 구성 비중이 표시됩니다.</p>
          )}
        </div>
      </section>

      <section className="kpi-grid" aria-label="핵심 지표">
        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-label"><i className="kpi-icon tone-gain"><PiggyBank size={15} strokeWidth={2.2} /></i>저축률 · 이번 달</span>
            <DeltaBadge value={view.trend.savingsDelta} text={view.trend.savingsDelta == null ? '' : pointText(view.trend.savingsDelta)} tone={view.trend.savingsDelta == null ? 'neutral' : view.trend.savingsDelta >= 0 ? 'good' : 'bad'} hint="전월 대비" />
          </div>
          <strong className={view.rates.latest != null && view.rates.latest < 0 ? 'text-expense' : ''}>{formatPercent(view.rates.latest)}</strong>
          <small>최근 {view.rates.months}개월 평균 {formatPercent(view.rates.trailing)}</small>
          <Sparkline values={view.trend.savings} color="#22A05A" />
        </div>
        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-label"><i className="kpi-icon tone-expense"><Receipt size={15} strokeWidth={2.2} /></i>월평균 지출</span>
            <DeltaBadge value={view.trend.expenseVsAverage} text={view.trend.expenseVsAverage == null ? '' : percentText(view.trend.expenseVsAverage)} tone={view.trend.expenseVsAverage == null ? 'neutral' : view.trend.expenseVsAverage <= 0 ? 'good' : 'bad'} hint="이번 달 지출이 평균보다 얼마나 많은지" />
          </div>
          <strong>{formatMoney(view.rates.averageExpense)}</strong>
          <small>최근 {view.rates.months}개월 · 배지는 이번 달 vs 평균</small>
          <MiniBars values={view.trend.expenses} labels={view.trend.expenseLabels} color="#E05656" />
        </div>
        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-label"><i className="kpi-icon tone-accent"><ShieldCheck size={15} strokeWidth={2.2} /></i>비상자금 커버리지</span>
          </div>
          <strong>{view.liquidity.months == null ? '—' : `${view.liquidity.months.toFixed(1)}개월`}</strong>
          <small>현금·예금 {formatMoney(view.liquidity.cash)} ÷ 월평균 지출</small>
          <ProgressMeter value={view.liquidity.months} target={6} color="#1F9697" label="권장 6개월 대비" />
        </div>
        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-label"><i className="kpi-icon tone-warn"><Landmark size={15} strokeWidth={2.2} /></i>부채비율</span>
            <DeltaBadge value={view.trend.debtDelta} text={view.trend.debtDelta == null ? '' : pointText(view.trend.debtDelta)} tone={view.trend.debtDelta == null ? 'neutral' : view.trend.debtDelta <= 0 ? 'good' : 'bad'} hint={`${view.trend.debtSpan}개월 전 대비`} />
          </div>
          <strong className={view.debtRatio != null && view.debtRatio >= 100 ? 'text-expense' : ''}>{view.debtRatio == null ? '—' : `${view.debtRatio.toFixed(1)}%`}</strong>
          <small>부채 ÷ 자산 · 배지는 {view.trend.debtSpan > 0 ? `${view.trend.debtSpan}개월 전` : '이전'} 대비</small>
          <Sparkline values={view.trend.debt} color="#F0A23B" />
        </div>
      </section>

      {view.holdings.length > 0 && (
        <section className="holdings-card">
          <div className="card-head">
            <h2><TitleIcon icon={Wallet} />주요 보유 자산</h2>
            <span className="muted-note">상위 {view.holdings.length}개 · 자산 대비 비중</span>
          </div>
          <ol className="holdings-list">
            {view.holdings.map((row) => (
              <li key={row.name}>
                <span className="holding-name">{row.name}</span>
                <span className="holding-bar"><i style={{ width: `${Math.max(2, row.share * 100)}%` }} /></span>
                <b>{formatPercent(row.share)}</b>
                <em>{formatMoney(row.value)}</em>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
