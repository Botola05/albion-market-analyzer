/**
 * Tipos para a página Comparador de Mercado (Market Analytics)
 * Baseados na estrutura de dados do Albion Online Data Project
 */

// ===== Tipos Base =====
export type ItemCategory = 
  | 'WEAPON' 
  | 'ARMOR' 
  | 'HEAD' 
  | 'SHOES' 
  | 'BAG' 
  | 'CAPE' 
  | 'MOUNT' 
  | 'OFFHAND' 
  | 'POTION' 
  | 'FOOD';

export type ItemTier = 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type ItemEnchantment = 0 | 1 | 2 | 3 | 4;
export type ItemQuality = 1 | 2 | 3 | 4 | 5;

export type MarketLocation = 
  | 'Black Market' 
  | 'Caerleon' 
  | 'Bridgewatch' 
  | 'Fort Sterling' 
  | 'Lymhurst' 
  | 'Martlock' 
  | 'Thetford';

export const MARKET_LOCATIONS: MarketLocation[] = [
  'Black Market',
  'Caerleon', 
  'Bridgewatch', 
  'Fort Sterling', 
  'Lymhurst', 
  'Martlock', 
  'Thetford',
];

export const LOCATION_COLORS: Record<MarketLocation, string> = {
  'Black Market': '#6B7280',    // cinza
  'Caerleon': '#EF4444',        // vermelho
  'Bridgewatch': '#F97316',     // laranja
  'Fort Sterling': '#F3F4F6',   // branco
  'Lymhurst': '#22C55E',        // verde
  'Martlock': '#EF4444',        // vermelho
  'Thetford': '#A855F7',        // roxo
};

export const LOCATION_LABELS: Record<MarketLocation, string> = {
  'Black Market': 'BLACK MARKET',
  'Caerleon': 'CAERLEON',
  'Bridgewatch': 'BRIDGEWATCH',
  'Fort Sterling': 'FORT STERLING',
  'Lymhurst': 'LYMHURST',
  'Martlock': 'MARTLOCK',
  'Thetford': 'THETFORD',
};

// ===== Qualidade =====
export const QUALITY_INFO: Record<ItemQuality, { 
  label: string; 
  shortLabel: string; 
  color: string; 
  badgeColor: string;
}> = {
  1: { label: 'Normal', shortLabel: 'NORMAL', color: '#9CA3AF', badgeColor: '#374151' },
  2: { label: 'Bom', shortLabel: 'BOM', color: '#22C55E', badgeColor: '#14532D' },
  3: { label: 'Excelente', shortLabel: 'EXCELENTE', color: '#3B82F6', badgeColor: '#1E3A5F' },
  4: { label: 'Excepcional', shortLabel: 'EXCEPCIONAL', color: '#A855F7', badgeColor: '#4C1D95' },
  5: { label: 'Obra-Prima', shortLabel: 'OBRA-PRIMA', color: '#F59E0B', badgeColor: '#78350F' },
};

// ===== Dados de Preço (API Response) =====
export interface MarketPriceData {
  item_id: string;
  location: string;
  quality: ItemQuality;
  sell_price_min: number;
  sell_price_min_date: string | null;
  sell_price_max: number;
  sell_price_max_date: string | null;
  buy_price_min: number;
  buy_price_min_date: string | null;
  buy_price_max: number;
  buy_price_max_date: string | null;
  avg_price?: number;
  quantity?: number;
}

// ===== Item do Catálogo =====
export interface MarketItem {
  uniqueName: string;
  localizedName: string;
  tier: ItemTier;
  enchantment: ItemEnchantment;
  quality: ItemQuality;
  category: ItemCategory;
  displayName: string; // Ex: "T3.0 Arco do Iniciante"
}

// ===== Preços Agregados por Item =====
export interface AggregatedItemPrices {
  item: MarketItem;
  
  // Maior Pedido Venda (sell_price_max) - quem vende mais caro
  highestSellOrder: {
    location: MarketLocation;
    price: number;
    ageMinutes: number;
    avgPrice?: number;
    quantity?: number;
  } | null;
  
  // Menor Pedido Venda (sell_price_min) - quem vende mais barato
  lowestSellOrder: {
    location: MarketLocation;
    price: number;
    ageMinutes: number;
    avgPrice?: number;
    quantity?: number;
  } | null;
  
  // Maior Pedido Compra (buy_price_max) - quem compra mais caro
  highestBuyOrder: {
    location: MarketLocation;
    price: number;
    ageMinutes: number;
    quantity?: number;
  } | null;
  
  // Menor Pedido Compra (buy_price_min) - quem compra mais barato
  lowestBuyOrder: {
    location: MarketLocation;
    price: number;
    ageMinutes: number;
    quantity?: number;
  } | null;
  
  // Cálculos de oportunidade
  opportunity?: {
    // Comprar no menor sell_order das cidades reais, vender no maior buy_order do BM
    buyCity: MarketLocation;
    buyPrice: number;
    sellCity: MarketLocation;
    sellPrice: number;
    profit: number;
    profitPercent: number;
    isHighlighted: boolean; // Grande margem = destaque verde
  } | null;
  
  lastUpdate: number;
}

// ===== Item do Ticker (Barra Superior) =====
export interface TickerItem {
  item: MarketItem;
  blackMarketPrice: number;
  profitPercent: number;
  isTopOpportunity: boolean; // Item mais acessível/maior valor
  trend: 'up' | 'down' | 'stable';
}

// ===== Filtros =====
export interface MarketFilters {
  category: ItemCategory | 'ALL';
  searchQuery: string;
  tier: ItemTier | 'ALL';
  enchantment: ItemEnchantment | 'ALL';
  quality: ItemQuality | 'ALL';
  city: MarketLocation | 'ALL';
}

export const DEFAULT_MARKET_FILTERS: MarketFilters = {
  category: 'ALL',
  searchQuery: '',
  tier: 'ALL',
  enchantment: 'ALL',
  quality: 'ALL',
  city: 'ALL',
};

export const CATEGORY_OPTIONS: { value: ItemCategory | 'ALL'; label: string; icon: string }[] = [
  { value: 'ALL', label: 'Todas', icon: '📦' },
  { value: 'WEAPON', label: 'Armas', icon: '⚔️' },
  { value: 'ARMOR', label: 'Armaduras', icon: '🛡️' },
  { value: 'HEAD', label: 'Capacetes', icon: '🪖' },
  { value: 'SHOES', label: 'Botas', icon: '👢' },
  { value: 'BAG', label: 'Bolsas', icon: '🎒' },
  { value: 'CAPE', label: 'Capas', icon: '🧥' },
  { value: 'MOUNT', label: 'Montarias', icon: '🐎' },
  { value: 'OFFHAND', label: 'Mão Secundária', icon: '🛡️' },
  { value: 'POTION', label: 'Poções', icon: '🧪' },
  { value: 'FOOD', label: 'Comida', icon: '🍖' },
];

export const TIER_OPTIONS: { value: ItemTier | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Todos' },
  { value: 2, label: 'T2' },
  { value: 3, label: 'T3' },
  { value: 4, label: 'T4' },
  { value: 5, label: 'T5' },
  { value: 6, label: 'T6' },
  { value: 7, label: 'T7' },
  { value: 8, label: 'T8' },
];

export const ENCHANTMENT_OPTIONS: { value: ItemEnchantment | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Todos' },
  { value: 0, label: '.0' },
  { value: 1, label: '.1' },
  { value: 2, label: '.2' },
  { value: 3, label: '.3' },
  { value: 4, label: '.4' },
];

export const QUALITY_OPTIONS: { value: ItemQuality | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Todas' },
  { value: 1, label: 'Normal' },
  { value: 2, label: 'Bom' },
  { value: 3, label: 'Excelente' },
  { value: 4, label: 'Excepcional' },
  { value: 5, label: 'Obra-Prima' },
];

export const CITY_OPTIONS: { value: MarketLocation | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Todas as Cidades' },
  { value: 'Black Market', label: 'Black Market' },
  { value: 'Caerleon', label: 'Caerleon' },
  { value: 'Bridgewatch', label: 'Bridgewatch' },
  { value: 'Fort Sterling', label: 'Fort Sterling' },
  { value: 'Lymhurst', label: 'Lymhurst' },
  { value: 'Martlock', label: 'Martlock' },
  { value: 'Thetford', label: 'Thetford' },
];

// ===== Ordenação =====
export type SortField = 
  | 'itemName' 
  | 'highestSellPrice' 
  | 'lowestSellPrice' 
  | 'highestBuyPrice' 
  | 'lowestBuyPrice' 
  | 'profit' 
  | 'profitPercent' 
  | 'lastUpdate';

// ===== Estado da Página =====
export interface MarketAnalyticsState {
  items: AggregatedItemPrices[];
  filteredItems: AggregatedItemPrices[];
  tickerItems: TickerItem[];
  filters: MarketFilters;
  isLoading: boolean;
  isLoadingPrices: boolean;
  error: string | null;
  lastUpdate: number | null;
  fontSize: number; // 12-18px
  highlightColors: boolean;
}