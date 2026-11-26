/**
 * Utilitários de formatação para exibição de números, moedas, etc.
 */

// ===== Formatação de Prata (Moeda do Albion) =====
export function formatSilver(amount: number): string {
  if (!isFinite(amount) || amount === 0) return '—';
  
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(1)}k`;
  }
  return `${sign}${amount.toLocaleString('pt-BR')}`;
}

export function formatSilverCompact(amount: number): string {
  if (!isFinite(amount) || amount === 0) return '0';
  
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(1)}k`;
  }
  return `${sign}${abs}`;
}

// ===== Formatação de Porcentagem =====
export function formatPercent(value: number, decimals: number = 1): string {
  if (!isFinite(value)) return '—';
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

// ===== Formatação de Tier/Encantamento =====
export function formatTierEnchantment(tier: number, enchantment: number): string {
  return enchantment > 0 ? `T${tier}.${enchantment}` : `T${tier}`;
}

// ===== Classe CSS para lucro =====
export function getProfitClass(profit: number): string {
  if (!isFinite(profit) || profit <= 0) return 'profit-negative';
  if (profit >= 1_000_000) return 'profit-huge';
  if (profit >= 500_000) return 'profit-high';
  if (profit >= 100_000) return 'profit-medium';
  return 'profit-low';
}

export function getProfitPctClass(pct: number): string {
  if (!isFinite(pct) || pct <= 0) return 'profit-negative';
  if (pct >= 50) return 'profit-huge';
  if (pct >= 20) return 'profit-high';
  if (pct >= 10) return 'profit-medium';
  return 'profit-low';
}

// ===== Debounce =====
export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

// ===== Ordenação =====
export type SortDirection = 'asc' | 'desc';

export function createSortComparator<T>(
  field: keyof T,
  direction: SortDirection = 'asc'
): (a: T, b: T) => number {
  return (a, b) => {
    const aVal = a[field];
    const bVal = b[field];
    
    // Tratar null/undefined
    if (aVal == null && bVal == null) return 0;
    if (aVal == null) return direction === 'asc' ? 1 : -1;
    if (bVal == null) return direction === 'asc' ? -1 : 1;
    
    // Comparação
    let result = 0;
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      result = aVal - bVal;
    } else if (typeof aVal === 'string' && typeof bVal === 'string') {
      result = aVal.localeCompare(bVal, 'pt-BR', { numeric: true });
    } else {
      result = String(aVal).localeCompare(String(bVal), 'pt-BR', { numeric: true });
    }
    
    return direction === 'asc' ? result : -result;
  };
}

// ===== Agrupamento por Tier =====
export function groupByTier<T extends { item: { tier: number } }>(items: T[]): Map<number, T[]> {
  const groups = new Map<number, T[]>();
  for (const item of items) {
    const tier = item.item.tier;
    if (!groups.has(tier)) groups.set(tier, []);
    groups.get(tier)!.push(item);
  }
  return groups;
}

// ===== Cores por Tier =====
export const TIER_COLORS: Record<number, string> = {
  2: '#9ca3af', // cinza
  3: '#22c55e', // verde
  4: '#3b82f6', // azul
  5: '#a855f7', // roxo
  6: '#f59e0b', // âmbar
  7: '#ef4444', // vermelho
  8: '#ec4899', // rosa
};

export function getTierColor(tier: number): string {
  return TIER_COLORS[tier] || '#6b7280';
}

// ===== Formatação de Idade de Preço =====
export function formatPriceAge(minutes: number): string {
  if (!isFinite(minutes)) return '—';
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

export function getPriceAgeColor(minutes: number): string {
  if (!isFinite(minutes)) return '#6b7280'; // cinza - sem dados
  if (minutes <= 5) return '#22c55e'; // verde - muito fresco
  if (minutes <= 15) return '#84cc16'; // verde-amarelo - fresco
  if (minutes <= 60) return '#eab308'; // amarelo - ok
  if (minutes <= 120) return '#f97316'; // laranja - antigo
  return '#ef4444'; // vermelho - muito antigo
}

// ===== Formatação de tempo relativo =====
export function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return 'agora mesmo';
  
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min atrás`;
  
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h atrás`;
  
  const days = Math.floor(hours / 24);
  return `${days}d atrás`;
}