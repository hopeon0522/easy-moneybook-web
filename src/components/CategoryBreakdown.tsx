import { formatMoney } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

interface CategoryBreakdownProps {
  rows: Array<{ name: string; value: number; signedValue?: number }>;
  /** true면 금액을 signedValue(환불 등 음수 포함)로 표시 */
  showSigned?: boolean;
  /** 맨 위 가로 누적 막대 표시 (도넛과 함께 쓸 때는 끔) */
  showStack?: boolean;
  colors: string[];
  /** 목록에 보여줄 최대 행 수 (나머지는 '그 외'로 묶음) */
  limit?: number;
  selected?: string;
  onSelect?: (name: string) => void;
  emptyText?: string;
}

/** 가로 누적 막대 + 아이콘 목록으로 카테고리 비중을 보여주는 표시 전용 컴포넌트 */
export function CategoryBreakdown({ rows, colors, limit = 8, selected, onSelect, showSigned = false, showStack = true, emptyText = '표시할 지출이 없습니다.' }: CategoryBreakdownProps) {
  const positive = rows.filter((row) => Number(row.value) > 0);
  const total = positive.reduce((sum, row) => sum + Number(row.value || 0), 0);
  if (!positive.length || !total) return <div className="empty-note">{emptyText}</div>;

  const colored = positive.map((row, index) => ({ ...row, color: colors[index % colors.length] }));
  const visible = colored.slice(0, limit);
  const rest = colored.slice(limit);
  const restValue = rest.reduce((sum, row) => sum + row.value, 0);
  const maxValue = Math.max(...visible.map((row) => row.value), restValue);

  return (
    <div className="cat-breakdown">
      {showStack && <div className="cat-stack" role="img" aria-label="카테고리 비중 막대">
        {colored.map((row) => (
          <span key={row.name} style={{ width: `${(row.value / total) * 100}%`, backgroundColor: row.color }} title={`${row.name} ${((row.value / total) * 100).toFixed(1)}%`} />
        ))}
      </div>}
      <ul className="cat-rows">
        {visible.map((row) => {
          const percent = (row.value / total) * 100;
          const content = (
            <>
              <CategoryIcon name={row.name} color={row.color} size={32} />
              <span className="cat-row-main">
                <span className="cat-row-top">
                  <span className="cat-row-name">{row.name}</span>
                  <span className={`cat-row-amount ${showSigned && (row.signedValue ?? 0) < 0 ? 'text-expense' : ''}`}>{formatMoney(showSigned ? row.signedValue ?? row.value : row.value)}</span>
                </span>
                <span className="cat-row-bottom">
                  <span className="cat-row-bar"><span style={{ width: `${(row.value / maxValue) * 100}%`, backgroundColor: row.color }} /></span>
                  <span className="cat-row-pct">{percent.toFixed(1)}%</span>
                </span>
              </span>
            </>
          );
          return (
            <li key={row.name}>
              {onSelect ? (
                <button type="button" className={`cat-row ${selected === row.name ? 'is-selected' : ''}`} onClick={() => onSelect(row.name)}>{content}</button>
              ) : (
                <div className="cat-row">{content}</div>
              )}
            </li>
          );
        })}
        {restValue > 0 && (
          <li>
            <div className="cat-row is-rest">
              <CategoryIcon name="" size={32} />
              <span className="cat-row-main">
                <span className="cat-row-top">
                  <span className="cat-row-name">그 외 {rest.length}개</span>
                  <span className="cat-row-amount">{formatMoney(restValue)}</span>
                </span>
                <span className="cat-row-bottom">
                  <span className="cat-row-bar"><span style={{ width: `${(restValue / maxValue) * 100}%` }} /></span>
                  <span className="cat-row-pct">{((restValue / total) * 100).toFixed(1)}%</span>
                </span>
              </span>
            </div>
          </li>
        )}
      </ul>
    </div>
  );
}
