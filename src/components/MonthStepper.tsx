import { ChevronLeft, ChevronRight } from 'lucide-react';

/** 데이터가 있는 달 사이를 이전/다음으로 이동하는 버튼 */
export function MonthStepper({ periods, selected, onSelect }: { periods: string[]; selected: string; onSelect: (period: string) => void }) {
  const sorted = [...periods].sort();
  const index = sorted.indexOf(selected);
  const prev = index > 0 ? sorted[index - 1] : '';
  const next = index >= 0 && index < sorted.length - 1 ? sorted[index + 1] : '';
  const label = selected ? `${selected.slice(0, 4)}년 ${Number(selected.slice(5, 7))}월` : '데이터 없음';
  return (
    <div className="month-stepper">
      <button type="button" aria-label="이전 달" disabled={!prev} onClick={() => prev && onSelect(prev)}><ChevronLeft size={18} strokeWidth={2.2} /></button>
      <strong>{label}</strong>
      <button type="button" aria-label="다음 달" disabled={!next} onClick={() => next && onSelect(next)}><ChevronRight size={18} strokeWidth={2.2} /></button>
    </div>
  );
}
