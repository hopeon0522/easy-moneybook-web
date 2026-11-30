import type { ReactNode } from 'react';
import { formatMoney } from '../utils/format';

// 모든 차트가 같은 모양의 설명 상자(툴팁)를 쓰도록 하는 공용 컴포넌트입니다. (표시 전용)

export interface ChartTipRow {
  label: ReactNode;
  value: ReactNode;
  /** 왼쪽 색 점 */
  color?: string;
  /** 값에 붙일 클래스 (text-income 등) */
  valueClass?: string;
  /** 값 색을 직접 지정 */
  valueColor?: string;
  /** 위에 구분선 */
  divider?: boolean;
  /** 점선 시리즈 표시 */
  dashed?: boolean;
}

export function ChartTip({ title, rows, note }: { title?: ReactNode; rows: ChartTipRow[]; note?: ReactNode }) {
  return (
    <div className="chart-tip">
      {title != null && title !== '' && <div className="chart-tip-title">{title}</div>}
      {rows.map((row, index) => (
        <div key={index} className={`chart-tip-row ${row.divider ? 'has-divider' : ''}`}>
          <span className="chart-tip-label">
            {row.color && <i className={row.dashed ? 'is-dashed' : ''} style={row.dashed ? { borderColor: row.color } : { backgroundColor: row.color }} />}
            {row.label}
          </span>
          <strong className={row.valueClass} style={row.valueColor ? { color: row.valueColor } : undefined}>{row.value}</strong>
        </div>
      ))}
      {note && <div className="chart-tip-note">{note}</div>}
    </div>
  );
}

type SeriesPayload = Array<{ name?: string | number; dataKey?: string | number; value?: number | string | null; color?: string; stroke?: string; fill?: string; strokeDasharray?: string | number }>;

/** 여러 시리즈를 금액으로 보여주는 기본 툴팁. names로 dataKey → 표시 이름을 바꿉니다. */
export function SeriesTooltip({
  active,
  payload,
  label,
  formatLabel,
  names,
  formatValue = (value) => formatMoney(value),
  dashedKeys = []
}: {
  active?: boolean;
  payload?: SeriesPayload;
  label?: string | number;
  formatLabel?: (label: string | number | undefined) => ReactNode;
  names?: Record<string, string>;
  formatValue?: (value: number) => ReactNode;
  dashedKeys?: string[];
}) {
  if (!active || !payload?.length) return null;
  const rows = payload
    .filter((item) => item.value != null && item.value !== '')
    .map((item) => {
      const key = String(item.dataKey ?? item.name ?? '');
      return {
        label: names?.[key] ?? String(item.name ?? key),
        value: formatValue(Number(item.value)),
        color: item.color ?? item.stroke ?? item.fill,
        dashed: dashedKeys.includes(key)
      };
    });
  if (!rows.length) return null;
  return <ChartTip title={formatLabel ? formatLabel(label) : label} rows={rows} />;
}
