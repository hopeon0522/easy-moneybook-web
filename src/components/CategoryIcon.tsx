import {
  ArrowLeftRight,
  Baby,
  Banknote,
  BookOpen,
  Briefcase,
  Bus,
  Car,
  CircleDollarSign,
  Clapperboard,
  Coffee,
  CreditCard,
  Dumbbell,
  Fuel,
  Gift,
  GraduationCap,
  HandCoins,
  HeartPulse,
  House,
  Landmark,
  PawPrint,
  PiggyBank,
  Plane,
  Receipt,
  Scissors,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
  Wrench,
  Zap,
  type LucideIcon
} from 'lucide-react';
import type { AssetKind } from '../types/domain';

// 카테고리 이름의 키워드로 아이콘·색을 고르는 표시 전용 규칙입니다. (데이터는 바꾸지 않음)
// 위에서부터 먼저 맞는 규칙을 씁니다.
const rules: Array<{ keys: string[]; icon: LucideIcon; color: string }> = [
  { keys: ['카페', '커피', '간식', '디저트'], icon: Coffee, color: '#B07A4F' },
  { keys: ['식비', '식료', '식사', '식당', '외식', '음식', '배달', '술', '밥'], icon: Utensils, color: '#F0A23B' },
  { keys: ['마트', '장보기', '생필', '생활용품', '생활'], icon: ShoppingCart, color: '#4CB872' },
  { keys: ['쇼핑', '잡화'], icon: ShoppingBag, color: '#D85C8A' },
  { keys: ['의복', '의류', '옷', '패션'], icon: Shirt, color: '#D85C8A' },
  { keys: ['미용', '뷰티', '화장'], icon: Scissors, color: '#E879A6' },
  { keys: ['주유', '연료'], icon: Fuel, color: '#6B7B86' },
  { keys: ['자동차', '차량', '주차'], icon: Car, color: '#6B7B86' },
  { keys: ['교통', '대중교통', '택시'], icon: Bus, color: '#3B76D6' },
  { keys: ['여행', '숙박', '항공'], icon: Plane, color: '#56B6E0' },
  { keys: ['주거', '관리비', '월세', '집', '공과금'], icon: House, color: '#8B6FD6' },
  { keys: ['전기', '가스', '수도'], icon: Zap, color: '#F0A23B' },
  { keys: ['통신', '휴대폰', '인터넷', '구독'], icon: Smartphone, color: '#56B6E0' },
  { keys: ['의료', '병원', '건강', '약'], icon: HeartPulse, color: '#E05656' },
  { keys: ['운동', '헬스', '스포츠'], icon: Dumbbell, color: '#2BA3A4' },
  { keys: ['문화', '여가', '취미', '영화', '공연', '게임'], icon: Clapperboard, color: '#8B6FD6' },
  { keys: ['도서', '책'], icon: BookOpen, color: '#8FA14A' },
  { keys: ['교육', '학원', '학비', '강의'], icon: GraduationCap, color: '#3B76D6' },
  { keys: ['육아', '아이', '자녀'], icon: Baby, color: '#F07C6C' },
  { keys: ['반려', '애완', '펫'], icon: PawPrint, color: '#B07A4F' },
  { keys: ['경조', '선물', '축의', '부의'], icon: Gift, color: '#F07C6C' },
  { keys: ['회비', '모임', '친목'], icon: Users, color: '#8B6FD6' },
  { keys: ['보험'], icon: ShieldCheck, color: '#2BA3A4' },
  { keys: ['세금', '이자', '수수료', '공과'], icon: Receipt, color: '#6B7B86' },
  { keys: ['카드'], icon: CreditCard, color: '#6B7B86' },
  { keys: ['대출', '상환'], icon: Landmark, color: '#6B7B86' },
  { keys: ['수리', '정비', '유지'], icon: Wrench, color: '#6B7B86' },
  { keys: ['저축', '적금', '예금'], icon: PiggyBank, color: '#2BA3A4' },
  { keys: ['투자', '주식', '배당', '금융수입'], icon: TrendingUp, color: '#4CB872' },
  { keys: ['급여', '월급', '월세수입'], icon: Banknote, color: '#3B76D6' },
  { keys: ['상여', '보너스', '성과'], icon: Sparkles, color: '#F0A23B' },
  { keys: ['사업', '부업', '프리랜'], icon: Briefcase, color: '#3B76D6' },
  { keys: ['용돈'], icon: HandCoins, color: '#F0A23B' },
  { keys: ['수입', '환급', '캐시백'], icon: CircleDollarSign, color: '#3B76D6' },
  { keys: ['이체', '송금', '계좌'], icon: ArrowLeftRight, color: '#6B7B86' }
];

const cache = new Map<string, { icon: LucideIcon; color: string }>();

export function categoryVisual(name: string | null | undefined): { icon: LucideIcon; color: string } {
  const key = (name ?? '').trim();
  const hit = cache.get(key);
  if (hit) return hit;
  const lower = key.toLowerCase();
  const rule = rules.find((item) => item.keys.some((word) => lower.includes(word)));
  const value = rule ? { icon: rule.icon, color: rule.color } : { icon: Tag, color: '#8A94A0' };
  cache.set(key, value);
  return value;
}

/** 카테고리 아이콘이 들어간 둥근 칩. color를 주면 그 색을 우선합니다(차트 색과 맞출 때). */
export function CategoryIcon({ name, size = 30, color }: { name: string | null | undefined; size?: number; color?: string }) {
  const visual = categoryVisual(name);
  const Icon = visual.icon;
  const tint = color ?? visual.color;
  return (
    <span className="cat-icon" style={{ width: size, height: size, color: tint, backgroundColor: `${tint}1F` }} aria-hidden="true">
      <Icon size={Math.round(size * 0.55)} strokeWidth={2.1} />
    </span>
  );
}

// 자산 분류별 아이콘·색 (자산 탭 분류와 같은 의미)
const assetKindVisuals: Record<AssetKind, { icon: LucideIcon; color: string }> = {
  savings: { icon: PiggyBank, color: '#3B76D6' },
  investment: { icon: TrendingUp, color: '#4CB872' },
  realEstate: { icon: House, color: '#8B6FD6' },
  card: { icon: CreditCard, color: '#F0A23B' },
  checkCard: { icon: CreditCard, color: '#2BA3A4' },
  loan: { icon: Landmark, color: '#E05656' },
  other: { icon: Wallet, color: '#8A94A0' }
};

export function AssetKindIcon({ kind, size = 30 }: { kind: AssetKind; size?: number }) {
  const visual = assetKindVisuals[kind] ?? assetKindVisuals.other;
  const Icon = visual.icon;
  return (
    <span className="cat-icon" style={{ width: size, height: size, color: visual.color, backgroundColor: `${visual.color}1F` }} aria-hidden="true">
      <Icon size={Math.round(size * 0.55)} strokeWidth={2.1} />
    </span>
  );
}
