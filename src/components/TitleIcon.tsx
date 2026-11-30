import type { LucideIcon } from 'lucide-react';

/** 카드 제목 앞의 작은 아이콘 칩 */
export function TitleIcon({ icon: Icon, tone = 'accent' }: { icon: LucideIcon; tone?: 'accent' | 'income' | 'expense' | 'gain' | 'warn' }) {
  return (
    <i className={`title-icon tone-${tone}`} aria-hidden="true">
      <Icon size={15} strokeWidth={2.2} />
    </i>
  );
}
