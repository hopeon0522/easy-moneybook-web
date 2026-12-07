import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';

// Tremor 스타일 KPI 카드 부품: 변화율 배지 · 작은 추이 선 · 작은 막대 · 진행 막대 (모두 표시 전용)

export type DeltaTone = 'good' | 'bad' | 'neutral';

/** 변화 배지. tone은 '좋은 방향인지'(초록/빨강), 화살표는 값의 방향을 따릅니다. */
export function DeltaBadge({ value, text, tone, hint }: { value: number | null; text: string; tone?: DeltaTone; hint?: string }) {
  if (value == null || !Number.isFinite(value)) return null;
  const direction = value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : ArrowRight;
  return (
    <span className={`delta-badge is-${tone ?? 'neutral'}`} title={hint}>
      <Icon size={13} strokeWidth={2.4} />
      {text}
    </span>
  );
}

/** 작은 면적 추이 선 (마지막 값 강조 없음) */
export function Sparkline({ values, color, height = 40 }: { values: number[]; color: string; height?: number }) {
  const clean = values.filter((value) => Number.isFinite(value));
  if (clean.length < 2) return <div className="kpi-spark is-empty" style={{ height }} />;
  const width = 200;
  const pad = 3;
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const span = max - min || 1;
  const points = clean.map((value, index) => [pad + (index * (width - pad * 2)) / (clean.length - 1), pad + (1 - (value - min) / span) * (height - pad * 2)]);
  const line = points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${points[points.length - 1][0].toFixed(1)} ${height} L${points[0][0].toFixed(1)} ${height} Z`;
  const id = `spark-${color.replace(/[^a-z0-9]/gi, '')}`;
  return (
    <svg className="kpi-spark" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{ height }} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.22} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.8} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** 작은 막대 추이. 마지막 막대만 진하게 */
export function MiniBars({ values, color, height = 40, labels }: { values: number[]; color: string; height?: number; labels?: string[] }) {
  if (!values.length) return <div className="kpi-spark is-empty" style={{ height }} />;
  const max = Math.max(...values.map((value) => Math.abs(value)), 1);
  return (
    <div className="kpi-bars" style={{ height }} aria-hidden="true">
      {values.map((value, index) => (
        <span
          key={index}
          title={labels?.[index]}
          style={{
            height: `${Math.max(4, (Math.abs(value) / max) * 100)}%`,
            backgroundColor: color,
            opacity: index === values.length - 1 ? 1 : value < 0 ? 0.25 : 0.35
          }}
        />
      ))}
    </div>
  );
}

/** 목표 대비 진행 막대 (Tremor ProgressBar) */
export function ProgressMeter({ value, target, color, label }: { value: number | null; target: number; color: string; label: string }) {
  const ratio = value == null ? 0 : Math.max(0, Math.min(1, value / target));
  return (
    <div className="kpi-progress">
      <div className="kpi-progress-track"><span style={{ width: `${ratio * 100}%`, backgroundColor: color }} /></div>
      <div className="kpi-progress-label"><span>{label}</span><span>{value == null ? '—' : `${Math.round((value / target) * 100)}%`}</span></div>
    </div>
  );
}
