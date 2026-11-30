import { Banknote, CreditCard, PiggyBank, Wallet } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string;
  tone?: 'default' | 'blue' | 'red' | 'green';
  note?: string;
}

const toneMeta = {
  default: { text: 'text-zinc-950 dark:text-zinc-50', icon: Wallet },
  blue: { text: 'text-income', icon: Banknote },
  red: { text: 'text-expense', icon: CreditCard },
  green: { text: 'text-gain', icon: PiggyBank }
};

export function StatCard({ label, value, tone = 'default', note }: StatCardProps) {
  const meta = toneMeta[tone];
  const Icon = meta.icon;

  return (
    <div className={`stat-summary tone-${tone}`}>
      <div className="stat-label">
        <i className="stat-icon" aria-hidden="true"><Icon size={15} strokeWidth={2.2} /></i>
        {label}
      </div>
      <div className={`stat-value ${meta.text}`}>{value}</div>
      {note && <div className="stat-note">{note}</div>}
    </div>
  );
}
