import { useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { CalendarCheck, CalendarDays, ChartColumn, Flame, Receipt, TrendingDown, TrendingUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Transaction } from '../types/domain';
import { formatMoney } from '../utils/format';
import { TitleIcon } from './TitleIcon';
import { SeriesTooltip } from './ChartTip';

// 통계 탭: 선택한 달의 지출 흐름(일별·누적), 요일 패턴, 지출 히트맵을 보여주는 표시 전용 컴포넌트.
// 금액 합산 방식은 카테고리 집계와 같이 지출 거래의 -amount 를 더합니다.

const weekdayLabels = ['일', '월', '화', '수', '목', '금', '토'];
const thisColor = '#2BA3A4';
const prevColor = '#A3ADB8';

interface SpendingStatsProps {
  period: string;
  rows: Transaction[];
  prevRows: Transaction[];
  loading?: boolean;
}

function dailyExpense(rows: Transaction[], period: string) {
  const days = dayjs(`${period}-01`).daysInMonth();
  const values = Array.from({ length: days }, () => 0);
  for (const row of rows) {
    if (row.type !== 'expense' || row.date.slice(0, 7) !== period) continue;
    const day = Number(row.date.slice(8, 10));
    if (day >= 1 && day <= days) values[day - 1] += -row.amount;
  }
  return values;
}

function shortWon(value: number) {
  const abs = Math.abs(value);
  if (abs >= 100_000_000) return `${(value / 100_000_000).toFixed(1).replace(/\.0$/, '')}억`;
  if (abs >= 10_000) return `${Math.round(value / 10_000).toLocaleString('ko-KR')}만`;
  return value.toLocaleString('ko-KR');
}

export function SpendingStats({ period, rows, prevRows, loading }: SpendingStatsProps) {
  const [mode, setMode] = useState<'cumulative' | 'daily'>('cumulative');
  const view = useMemo(() => {
    if (!period) return null;
    const prevPeriod = dayjs(`${period}-01`).subtract(1, 'month').format('YYYY-MM');
    const today = dayjs();
    const isCurrent = today.format('YYYY-MM') === period;
    const isFuture = dayjs(`${period}-01`).isAfter(today, 'month');
    const days = dayjs(`${period}-01`).daysInMonth();
    const elapsed = isFuture ? 0 : isCurrent ? today.date() : days;
    const current = dailyExpense(rows, period);
    const previous = dailyExpense(prevRows, prevPeriod);
    const total = current.reduce((sum, value) => sum + value, 0);
    const prevTotal = previous.reduce((sum, value) => sum + value, 0);
    const prevSamePeriod = previous.slice(0, elapsed).reduce((sum, value) => sum + value, 0);
    const noSpendDays = current.slice(0, elapsed).filter((value) => value <= 0).length;
    const dailyAverage = elapsed ? total / elapsed : 0;
    const maxIndex = current.reduce((best, value, index) => (value > current[best] ? index : best), 0);

    let thisRun = 0;
    let prevRun = 0;
    const chart = Array.from({ length: Math.max(days, previous.length) }, (_, index) => {
      thisRun += current[index] ?? 0;
      prevRun += previous[index] ?? 0;
      const inThis = index < days && index < elapsed;
      return {
        day: index + 1,
        current: inThis ? (mode === 'cumulative' ? thisRun : current[index]) : null,
        previous: index < previous.length ? (mode === 'cumulative' ? prevRun : previous[index]) : null
      };
    });

    // 요일 패턴: 이번 달(지난 날까지)과 지난달 전체의 요일별 하루 평균
    const weekdaySum = Array.from({ length: 7 }, () => 0);
    const weekdayCount = Array.from({ length: 7 }, () => 0);
    current.slice(0, elapsed).forEach((value, index) => {
      const weekday = dayjs(`${period}-01`).date(index + 1).day();
      weekdaySum[weekday] += value;
      weekdayCount[weekday] += 1;
    });
    previous.forEach((value, index) => {
      const weekday = dayjs(`${prevPeriod}-01`).date(index + 1).day();
      weekdaySum[weekday] += value;
      weekdayCount[weekday] += 1;
    });
    const weekdays = weekdayLabels.map((label, index) => ({ label, value: weekdayCount[index] ? weekdaySum[index] / weekdayCount[index] : 0, weekend: index === 0 || index === 6 }));
    const order = [1, 2, 3, 4, 5, 6, 0].map((index) => weekdays[index]);
    const weekendAvg = (weekdaySum[0] + weekdaySum[6]) / Math.max(1, weekdayCount[0] + weekdayCount[6]);
    const weekdayAvg = [1, 2, 3, 4, 5].reduce((sum, index) => sum + weekdaySum[index], 0) / Math.max(1, [1, 2, 3, 4, 5].reduce((sum, index) => sum + weekdayCount[index], 0));
    const topWeekday = weekdays.reduce((best, item) => (item.value > best.value ? item : best), weekdays[0]);
    let insight = '';
    if (weekendAvg > 0 || weekdayAvg > 0) {
      const diff = weekdayAvg ? ((weekendAvg - weekdayAvg) / weekdayAvg) * 100 : 0;
      insight = Math.abs(diff) < 10
        ? `평일과 주말의 하루 평균 지출이 비슷해요. 가장 많이 쓰는 요일은 ${topWeekday.label}요일입니다.`
        : `주말 하루 평균 지출이 평일보다 ${Math.abs(diff).toFixed(0)}% ${diff > 0 ? '많아요' : '적어요'}. 가장 많이 쓰는 요일은 ${topWeekday.label}요일입니다.`;
    }

    // 히트맵: 달력 모양(일~토), 하루 평균 대비 강도
    const first = dayjs(`${period}-01`);
    const lead = first.day();
    const cells = [
      ...Array.from({ length: lead }, (_, index) => ({ key: `lead-${index}`, day: 0, value: 0, level: -1 })),
      ...current.map((value, index) => {
        const future = index >= elapsed;
        const ratio = dailyAverage ? value / dailyAverage : 0;
        const level = future ? -2 : value <= 0 ? 0 : ratio < 0.5 ? 1 : ratio < 1 ? 2 : ratio < 1.5 ? 3 : 4;
        return { key: `d-${index}`, day: index + 1, value, level };
      })
    ];

    return { prevPeriod, days, elapsed, total, prevTotal, prevSamePeriod, noSpendDays, dailyAverage, maxIndex, maxValue: current[maxIndex] ?? 0, chart, order, insight, cells, isCurrent };
  }, [mode, period, prevRows, rows]);

  if (!view) return null;
  const change = view.prevSamePeriod ? ((view.total - view.prevSamePeriod) / view.prevSamePeriod) * 100 : null;
  const monthLabel = `${Number(period.slice(5, 7))}월`;
  const prevLabel = `${Number(view.prevPeriod.slice(5, 7))}월`;

  return (
    <>
      <section className="stats-kpis" aria-label="이번 달 지출 요약">
        <div className="kpi">
          <span className="kpi-label"><i className="kpi-icon tone-expense"><Receipt size={15} strokeWidth={2.2} /></i>{monthLabel} 총 지출</span>
          <strong className="text-expense">{formatMoney(view.total)}</strong>
          <small>{view.isCurrent ? `${view.elapsed}일까지` : `${view.days}일 전체`} · {prevLabel} 전체 {formatMoney(view.prevTotal)}</small>
        </div>
        <div className="kpi">
          <span className="kpi-label"><i className={`kpi-icon ${change != null && change > 0 ? 'tone-expense' : 'tone-gain'}`}>{change != null && change > 0 ? <TrendingUp size={15} strokeWidth={2.2} /> : <TrendingDown size={15} strokeWidth={2.2} />}</i>전월 같은 기간 대비</span>
          <strong className={change == null ? '' : change > 0 ? 'text-expense' : 'text-gain'}>{change == null ? '—' : `${change > 0 ? '+' : ''}${change.toFixed(1)}%`}</strong>
          <small>{prevLabel} 1~{view.elapsed}일 {formatMoney(view.prevSamePeriod)}</small>
        </div>
        <div className="kpi">
          <span className="kpi-label"><i className="kpi-icon tone-accent"><CalendarDays size={15} strokeWidth={2.2} /></i>하루 평균 지출</span>
          <strong>{formatMoney(Math.round(view.dailyAverage))}</strong>
          <small>{view.maxValue > 0 ? `가장 많이 쓴 날 ${view.maxIndex + 1}일 · ${formatMoney(view.maxValue)}` : '지출 없음'}</small>
        </div>
        <div className="kpi">
          <span className="kpi-label"><i className="kpi-icon tone-gain"><CalendarCheck size={15} strokeWidth={2.2} /></i>무지출일</span>
          <strong className="text-gain">{view.noSpendDays}<small className="kpi-unit">일</small></strong>
          <small>{view.elapsed}일 중 {view.elapsed ? Math.round((view.noSpendDays / view.elapsed) * 100) : 0}%</small>
        </div>
      </section>

      <section className="stats-trend rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2><TitleIcon icon={TrendingUp} tone="expense" />{monthLabel} 지출 흐름</h2>
          <div className="flex items-center gap-3">
            <div className="stats-legend"><span><i style={{ background: thisColor }} />{monthLabel}</span><span><i className="is-dashed" style={{ borderColor: prevColor }} />{prevLabel}</span></div>
            <div className="category-view-toggle">
              {(['cumulative', 'daily'] as const).map((value) => (
                <button key={value} type="button" aria-pressed={mode === value} className={mode === value ? 'is-active' : ''} onClick={() => setMode(value)}>{value === 'cumulative' ? '누적' : '일별'}</button>
              ))}
            </div>
          </div>
        </div>
        <div className="h-72">
          {loading ? <div className="skeleton h-full w-full" /> : (
            <ResponsiveContainer>
              {mode === 'cumulative' ? (
                <LineChart data={view.chart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#E8ECEF" vertical={false} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} interval={4} tickFormatter={(value) => `${value}일`} tick={{ fontSize: 11, fill: '#8A94A0' }} />
                  <YAxis axisLine={false} tickLine={false} width={52} tickFormatter={(value) => shortWon(Number(value))} tick={{ fontSize: 11, fill: '#8A94A0' }} />
                  <Tooltip cursor={{ stroke: '#A3ADB8', strokeDasharray: '3 5' }} content={<SeriesTooltip names={{ current: monthLabel, previous: prevLabel }} dashedKeys={['previous']} formatLabel={(label) => `${label}일까지 누적`} />} />
                  <Line type="stepAfter" dataKey="previous" stroke={prevColor} strokeWidth={2} strokeDasharray="5 5" dot={false} isAnimationActive={false} connectNulls={false} />
                  <Line type="stepAfter" dataKey="current" stroke={thisColor} strokeWidth={3} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} connectNulls={false} />
                </LineChart>
              ) : (
                <BarChart data={view.chart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barGap={1}>
                  <CartesianGrid stroke="#E8ECEF" vertical={false} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} interval={4} tickFormatter={(value) => `${value}일`} tick={{ fontSize: 11, fill: '#8A94A0' }} />
                  <YAxis axisLine={false} tickLine={false} width={52} tickFormatter={(value) => shortWon(Number(value))} tick={{ fontSize: 11, fill: '#8A94A0' }} />
                  <Tooltip cursor={{ fill: 'rgb(128 128 128 / .07)' }} content={<SeriesTooltip names={{ current: monthLabel, previous: prevLabel }} formatLabel={(label) => `${label}일`} />} />
                  <Bar dataKey="previous" fill={prevColor} fillOpacity={0.45} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="current" fill={thisColor} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              )}
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <div className="stats-pair">
        <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2><TitleIcon icon={Flame} tone="warn" />지출 히트맵</h2>
            <span className="muted-note">하루 평균 {formatMoney(Math.round(view.dailyAverage))} 기준</span>
          </div>
          <div className="heatmap">
            {weekdayLabels.map((label, index) => <span key={label} className={`heatmap-head ${index === 0 ? 'text-expense' : index === 6 ? 'text-income' : ''}`}>{label}</span>)}
            {view.cells.map((cell) => (
              <span key={cell.key} className={`heatmap-cell level-${cell.level}`} title={cell.day ? `${cell.day}일 ${cell.level === -2 ? '' : formatMoney(cell.value)}` : undefined}>
                {cell.day ? cell.day : ''}
              </span>
            ))}
          </div>
          <div className="heatmap-legend">
            <span><i className="heatmap-cell level-0" />무지출</span>
            <span><i className="heatmap-cell level-1" />평균의 절반 미만</span>
            <span><i className="heatmap-cell level-2" />평균 이하</span>
            <span><i className="heatmap-cell level-3" />평균 1.5배 미만</span>
            <span><i className="heatmap-cell level-4" />1.5배 이상</span>
          </div>
        </section>
        <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2><TitleIcon icon={ChartColumn} />요일별 지출 패턴</h2>
            <span className="muted-note">{prevLabel}~{monthLabel} 하루 평균</span>
          </div>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={view.order} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#E8ECEF" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8A94A0' }} />
                <YAxis axisLine={false} tickLine={false} width={48} tickFormatter={(value) => shortWon(Number(value))} tick={{ fontSize: 11, fill: '#8A94A0' }} />
                <Tooltip cursor={{ fill: 'rgb(128 128 128 / .07)' }} content={<SeriesTooltip names={{ value: '하루 평균' }} formatValue={(value) => formatMoney(Math.round(value))} formatLabel={(label) => `${label}요일`} />} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                  {view.order.map((item) => <Cell key={item.label} fill={item.weekend ? '#F0A23B' : thisColor} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {view.insight && <p className="stats-insight">{view.insight}</p>}
        </section>
      </div>
    </>
  );
}
