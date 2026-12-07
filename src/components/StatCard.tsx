import { Banknote, CreditCard, PiggyBank, Wallet } from 'lucide-react';
import { DeltaBadge, MiniBars, type DeltaTone } from './KpiParts';

interface StatCardProps {
  label: string;
  value: string;
  tone?: 'default' | 'blue' | 'red' | 'green';
  note?: string;
  /** 전월 대비 등 변화 배지 */
  delta?: { value: number | null; text: string; tone: DeltaTone; hint?: string };
  /** 최근 몇 달의 작은 막대 추이 */
  bars?: number[];
}

const toneMeta = {
  default: { text: 'text-zinc-950 dark:text-zinc-50', icon: Wallet, color: '#8A94A0' },
  blue: { text: 'text-income', icon: Banknote, color: '#3B76D6' },
  red: { text: 'text-expense', icon: CreditCard, color: '#E05656' },
  green: { text: 'text-gain', icon: PiggyBank, color: '#22A05A' }
};

export function StatCard({ label, value, tone = 'default', note, delta, bars }: StatCardProps) {
  const meta = toneMeta[tone];
  const Icon = meta.icon;

  return (
    <div className={`stat-summary tone-${tone}`}>
      <div className="stat-top">
        <div className="stat-label">
          <i className="stat-icon" aria-hidden="true"><Icon size={15} strokeWidth={2.2} /></i>
          {label}
        </div>
        {delta && <DeltaBadge {...delta} />}
      </div>
      <div className={`stat-value ${meta.text}`}>{value}</div>
      {note && <div className="stat-note">{note}</div>}
      {bars && bars.length > 1 && <MiniBars values={bars} color={meta.color} height={30} />}
    </div>
  );
}
