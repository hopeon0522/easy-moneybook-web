import { ChartTip, SeriesTooltip } from './ChartTip';
import { useLayoutEffect, useRef } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AnnualCategoryData } from '../types/domain';
import { formatMoney } from '../utils/format';

const colors = ['#2BA3A4', '#3B76D6', '#4CB872', '#F0A23B', '#8B6FD6', '#F07C6C', '#56B6E0', '#A3ADB8', '#D85C8A'];

function Amount({ value }: { value: number | null }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    let previousWidth = -1;
    const fit = () => {
      const width = element.clientWidth;
      if (width === previousWidth || width === 0) return;
      previousWidth = width;
      element.style.fontSize = '';
      const base = parseFloat(getComputedStyle(element).fontSize);
      if (element.scrollWidth > width) element.style.fontSize = `${base * (width - 1) / element.scrollWidth}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [value]);
  return <span ref={ref} className="annual-number">{value === null ? '—' : value.toLocaleString('ko-KR')}</span>;
}

function compactAxis(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 100_000_000) return `${(value / 100_000_000).toLocaleString('ko-KR', { maximumFractionDigits: 2 })}억`;
  if (absolute >= 10_000) return `${(value / 10_000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}만`;
  return value.toLocaleString('ko-KR');
}

function BarPercent({ x, y, width, height, value }: { x?: number | string; y?: number | string; width?: number | string; height?: number | string; value?: unknown }) {
  const w = Number(width ?? 0);
  if (!w || !Number.isFinite(Number(value))) return null;
  const text = `${Number(value).toFixed(1)}%`;
  return <text x={Number(x) + w / 2} y={Math.min(Number(y), Number(y) + Number(height ?? 0)) - 7} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--muted)" pointerEvents="none">{text}</text>;
}

export function AnnualCategoryPanel({ data, type, loading, onSelect, onTypeChange }: { data?: AnnualCategoryData | null; type: 'income' | 'expense'; loading: boolean; onSelect: (name: string) => void; onTypeChange: (type: 'income' | 'expense') => void }) {
  const rows = data?.rows ?? [];
  const months = data?.availableMonths ?? [];
  const totals = Array.from({ length: 12 }, (_, month) => rows.reduce((sum, row) => sum + row.months[month], 0));
  const total = totals.reduce((sum, amount) => sum + amount, 0);
  return <>
    <section className="rounded-lg bg-white p-4 dark:bg-zinc-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2>{data?.year ? `${data.year}년 ` : ''}카테고리별 {type === 'expense' ? '지출' : '수입'} 비중</h2><span className="text-xs text-zinc-500">{rows.length}개 항목</span></div>
      <div className="mb-5 flex flex-wrap gap-x-7 gap-y-3 text-sm"><span className="text-zinc-500">연 수입 <strong className="ml-2 text-income">{formatMoney(data?.income ?? 0)}</strong></span><span className="text-zinc-500">연 지출 <strong className="ml-2 text-expense">{formatMoney(data?.expense ?? 0)}</strong></span><span className="text-zinc-500">연 순수익 <strong className="ml-2 text-gain">{formatMoney((data?.income ?? 0) - (data?.expense ?? 0))}</strong></span></div>
      {rows.length ? <div className="annual-category-chart"><ResponsiveContainer><BarChart data={rows} margin={{ top: 24, right: 12, bottom: 12, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 6" />
        <XAxis type="category" dataKey="name" interval={0} angle={rows.length > 6 ? -35 : 0} textAnchor={rows.length > 6 ? 'end' : 'middle'} height={rows.length > 6 ? 65 : 35} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#8A94A0' }} tickFormatter={value => String(value).length > 7 ? `${String(value).slice(0, 6)}…` : String(value)} />
        <YAxis type="number" width={42} tickFormatter={value => `${Number(value).toFixed(0)}%`} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#8A94A0' }} />
        <Tooltip cursor={{ fill: 'rgb(128 128 128 / .07)' }} content={({ active, payload }) => { const row = payload?.[0]?.payload as AnnualCategoryData['rows'][number] | undefined; return active && row ? <ChartTip title={row.name} rows={[{ label: '금액', value: formatMoney(row.total) }, { label: '비중', value: `${row.percent.toFixed(1)}%` }]} /> : null; }} />
        <Bar dataKey="percent" isAnimationActive={false} maxBarSize={42} radius={[4, 4, 0, 0]} label={<BarPercent />} onClick={entry => onSelect(String(entry.name))} className="cursor-pointer">{rows.map((row, index) => <Cell key={row.name} fill={colors[index % colors.length]} />)}</Bar>
      </BarChart></ResponsiveContainer></div> : <p className="py-10 text-center text-sm text-zinc-400">{loading ? '불러오는 중...' : '해당 연도의 거래가 없습니다.'}</p>}
    </section>
    <section className="rounded-lg bg-white p-4 dark:bg-zinc-900">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2>분류별 월별 금액</h2><div className="category-view-toggle">{(['expense', 'income'] as const).map(mode => <button key={mode} aria-pressed={type === mode} className={type === mode ? 'is-active' : ''} onClick={() => onTypeChange(mode)}>{mode === 'expense' ? '지출' : '수입'}</button>)}</div></div>
      {rows.length > 0 && months.length > 0 && (() => {
        // 상위 5개 분류 + 그 외를 월별로 쌓은 막대 (표시 전용, 음수 금액은 0으로 그림)
        const top = rows.slice(0, 5);
        const rest = rows.slice(5);
        const keys = top.map((_, index) => `c${index}`);
        const data = months.slice().sort((x, y) => x - y).map((month) => {
          const point: Record<string, number | string> = { label: `${month + 1}월` };
          top.forEach((row, index) => { point[`c${index}`] = Math.max(0, row.months[month]); });
          if (rest.length) point.rest = Math.max(0, rest.reduce((sum, row) => sum + row.months[month], 0));
          return point;
        });
        const names: Record<string, string> = Object.fromEntries(top.map((row, index) => [`c${index}`, row.name]));
        if (rest.length) names.rest = `그 외 ${rest.length}개`;
        return (
          <div className="annual-stack">
            <div className="stats-legend mb-2 flex-wrap">
              {top.map((row, index) => <span key={row.name}><i style={{ background: colors[index % colors.length] }} />{row.name}</span>)}
              {rest.length > 0 && <span><i style={{ background: '#C7CED6' }} />그 외</span>}
            </div>
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="28%">
                  <CartesianGrid vertical={false} stroke="#E8ECEF" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8A94A0' }} />
                  <YAxis axisLine={false} tickLine={false} width={52} tickFormatter={(value) => compactAxis(Number(value))} tick={{ fontSize: 11, fill: '#8A94A0' }} />
                  <Tooltip cursor={{ fill: 'rgb(128 128 128 / .07)' }} content={<SeriesTooltip names={names} />} />
                  {keys.map((key, index) => <Bar key={key} dataKey={key} stackId="m" fill={colors[index % colors.length]} name={names[key]} radius={!rest.length && index === keys.length - 1 ? [4, 4, 0, 0] : undefined} isAnimationActive={false} maxBarSize={36} className="cursor-pointer" onClick={() => onSelect(top[index].name)} />)}
                  {rest.length > 0 && <Bar dataKey="rest" stackId="m" fill="#C7CED6" name={names.rest} radius={[4, 4, 0, 0]} isAnimationActive={false} maxBarSize={36} />}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      })()}
      <p className="mb-3 text-[11px] text-zinc-400">원 단위 · 평균: 자료가 있는 {months.length}개월 기준</p>
      <div className="annual-category-scroll"><table className="annual-category-table"><thead><tr><th scope="col">분류</th>{totals.map((_, index) => <th key={index} scope="col">{index + 1}월</th>)}<th scope="col">Total</th><th scope="col">평균</th></tr></thead><tbody>
        {rows.map((row, index) => <tr key={row.name}><th scope="row"><button onClick={() => onSelect(row.name)}><span style={{ backgroundColor: colors[index % colors.length] }} />{row.name}</button></th>{row.months.map((amount, month) => <td key={month} className={amount < 0 ? 'text-expense' : ''}><Amount value={months.includes(month) ? amount : null} /></td>)}<td className="annual-total"><Amount value={row.total} /></td><td><Amount value={Math.round(row.average)} /></td></tr>)}
        {!rows.length && <tr><td colSpan={15} className="text-center">{loading ? '불러오는 중...' : '표시할 데이터가 없습니다.'}</td></tr>}
      </tbody>{rows.length > 0 && <tfoot><tr><th scope="row">합계</th>{totals.map((amount, month) => <td key={month}><Amount value={months.includes(month) ? amount : null} /></td>)}<td><Amount value={total} /></td><td><Amount value={Math.round(total / (months.length || 1))} /></td></tr></tfoot>}</table></div>
    </section>
  </>;
}
