/**
 * Tipos centrais da aplicação Albion Market Analyzer
 * Baseados na API do Albion Online Data Project (AODP)
 */

// ===== Configuração de Servidor =====
export type ServerRegion = 'americas' | 'europe' | 'asia';

export interface ServerConfig {
  id: ServerRegion;
  name: string;
  apiUrl: string;
  flag: string;
}

export const SERVERS: ServerConfig[] = [
  { id: 'americas', name: 'Americas', apiUrl: 'https://west.albion-online-data.com', flag: '🇺🇸' },
  { id: 'europe', name: 'Europe', apiUrl: 'https://europe.albion-online-data.com', flag: '🇪🇺' },
  { id: 'asia', name: 'Asia', apiUrl: 'https://east.albion-online-data.com', flag: '🇯🇵' },
];

// Proxy path for Vercel deployment (bypasses CORS)
// Em produção na Vercel, usamos /api que é reescrito para a API real
export function getApiBaseUrl(server: ServerRegion): string {
  // Se estiver rodando na Vercel (window.location.hostname contém vercel.app)
  // ou se FORCE_API_PROXY for definido, usar proxy local
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname.includes('vercel.app') || hostname.includes('netlify.app') || import.meta.env.VITE_USE_API_PROXY === 'true') {
      return '/api'; // Será proxied pelo vercel.json rewrites
    }
  }
  // Desenvolvimento local: usar API direta (requer CORS habilitado no servidor ou extensão)
  const serverConfig = SERVERS.find(s => s.id === server);
  return serverConfig?.apiUrl || SERVERS[0].apiUrl;
}

// ===== Cidades Reais e Black Market =====
export type RoyalCity = 'Bridgewatch' | 'Martlock' | 'Lymhurst' | 'Fort Sterling' | 'Thetford';
export type MarketLocation = RoyalCity | 'Black Market';

export const ROYAL_CITIES: RoyalCity[] = ['Bridgewatch', 'Martlock', 'Lymhurst', 'Fort Sterling', 'Thetford'];
export const ALL_LOCATIONS: MarketLocation[] = [...ROYAL_CITIES, 'Black Market'];

export const CITY_INFO: Record<MarketLocation, { displayName: string; emoji: string; isRoyal: boolean; color: string }> = {
  Bridgewatch: { displayName: 'Bridgewatch', emoji: '🌉', isRoyal: true, color: '#3b82f6' },
  Martlock: { displayName: 'Martlock', emoji: '⚔️', isRoyal: true, color: '#ef4444' },
  Lymhurst: { displayName: 'Lymhurst', emoji: '🌿', isRoyal: true, color: '#22c55e' },
  'Fort Sterling': { displayName: 'Fort Sterling', emoji: '🏰', isRoyal: true, color: '#f59e0b' },
  Thetford: { displayName: 'Thetford', emoji: '🌑', isRoyal: true, color: '#a855f7' },
  'Black Market': { displayName: 'Black Market', emoji: '🖤', isRoyal: false, color: '#6b7280' },
};

// ===== Qualidades de Item =====
export type ItemQuality = 1 | 2 | 3 | 4 | 5;

export const QUALITY_LABELS: Record<ItemQuality, { label: string; shortLabel: string; color: string }> = {
  1: { label: 'Normal', shortLabel: 'N', color: '#9ca3af' },
  2: { label: 'Good', shortLabel: 'G', color: '#22c55e' },
  3: { label: 'Outstanding', shortLabel: 'O', color: '#3b82f6' },
  4: { label: 'Excellent', shortLabel: 'E', color: '#a855f7' },
  5: { label: 'Masterpiece', shortLabel: 'M', color: '#f59e0b' },
};

// ===== Dados de Mercado (resposta da API AODP) =====
export interface MarketPrice {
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
}

// ===== Catálogo de Itens =====
export interface ItemCatalogEntry {
  UniqueName: string;
  LocalizedNames: {
    'PT-BR': string;
    'EN-US': string;
    [key: string]: string;
  };
  Tier: number;
  Enchantment: number;
  ItemType: string;
  // Para identificação rápida
  BaseName?: string;
}

export interface ParsedItemInfo {
  uniqueName: string;
  baseName: string;
  localizedName: string;
  tier: number;
  enchantment: number;
  quality: ItemQuality;
  itemType: string;
  displayName: string; // Ex: "T4.1 Excellent Bow"
}

// ===== Oportunidade de Flipping =====
export interface FlipOpportunity {
  item: ParsedItemInfo;
  buyCity: RoyalCity;
  buyPrice: number;
  buyPriceAge: number; // minutos
  sellPriceNow: number; // Black Market buy_price_max (vender agora)
  sellPriceNowAge: number;
  sellPriceOrder: number; // Black Market sell_price_min (ordem de venda)
  sellPriceOrderAge: number;
  profitNow: number;
  profitNowPct: number;
  profitOrder: number;
  profitOrderPct: number;
  profitNowNoPremium: number;
  profitNowPctNoPremium: number;
  profitOrderNoPremium: number;
  profitOrderPctNoPremium: number;
  timestamp: number;
}

// ===== Filtros da UI =====
export interface FilterState {
  search: string;
  minProfit: number; // 0, 100000, 500000, etc.
  maxPriceAge: number; // minutos (1, 15, 60, 120, Infinity)
  taxRate: 0.04 | 0.08; // 4% ou 8%
  sellScenario: 'now' | 'order'; // vender agora vs esperar
  buyCity: RoyalCity | 'all';
  quality: ItemQuality | 'all';
  sortBy: SortField;
  sortOrder: 'asc' | 'desc';
}

export type SortField = 
  | 'profitNow' 
  | 'profitOrder' 
  | 'profitNowPct' 
  | 'profitOrderPct' 
  | 'buyPrice' 
  | 'sellPriceNow' 
  | 'sellPriceOrder' 
  | 'buyPriceAge' 
  | 'sellPriceNowAge' 
  | 'sellPriceOrderAge' 
  | 'itemName' 
  | 'tier';

// ===== Estado da Aplicação =====
export interface AppState {
  server: ServerRegion;
  isLoading: boolean;
  error: string | null;
  items: ParsedItemInfo[];
  opportunities: FlipOpportunity[];
  filteredOpportunities: FlipOpportunity[];
  filters: FilterState;
  lastUpdate: number | null;
}

// ===== Constantes de Cálculo =====
export const TAX_RATES = {
  PREMIUM: 0.04,
  NO_PREMIUM: 0.08,
} as const;

export const PRICE_AGE_THRESHOLDS = [
  { value: 1, label: '≤ 1 min' },
  { value: 15, label: '≤ 15 min' },
  { value: 60, label: '≤ 1 hora' },
  { value: 120, label: '≤ 2 horas' },
  { value: Infinity, label: 'Todos' },
] as const;

export const MIN_PROFIT_OPTIONS = [
  { value: 0, label: 'Qualquer' },
  { value: 100000, label: '100k+' },
  { value: 500000, label: '500k+' },
  { value: 1000000, label: '1M+' },
  { value: 5000000, label: '5M+' },
  { value: 10000000, label: '10M+' },
] as const;