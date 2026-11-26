/**
 * Utilitários para Market Analytics
 */

import type { 
  AggregatedItemPrices, 
  MarketFilters, 
  MarketItem,
  MarketPriceData,
  MarketLocation,
  ItemQuality,
  ItemTier,
  ItemEnchantment,
} from '../../types/market-analytics';
import { 
  LOCATION_COLORS, 
  LOCATION_LABELS 
} from '../../types/market-analytics';

// Re-exportar para uso conveniente
export { LOCATION_COLORS, LOCATION_LABELS };

// ===== Formatação de Preço =====
export function formatPrice(price: number): string {
  if (!isFinite(price) || price === 0) return '—';
  
  const abs = Math.abs(price);
  
  if (abs >= 1_000_000) {
    return `${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${(abs / 1_000).toFixed(0)}k`;
  }
  return price.toLocaleString('pt-BR');
}

export function formatPriceExact(price: number): string {
  if (!isFinite(price) || price === 0) return '—';
  return price.toLocaleString('pt-BR');
}

// ===== Formatação de Tempo =====
export function formatPriceAge(dateString: string | null): string {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '—';
  
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  
  if (diffMinutes < 1) return 'agora';
  if (diffMinutes < 60) return `${diffMinutes}m atrás`;
  if (diffHours < 24) return `${diffHours}h atrás`;
  return `${diffDays}d atrás`;
}

export function getPriceAgeMinutes(dateString: string | null): number {
  if (!dateString) return Infinity;
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return Infinity;
  const now = new Date();
  return Math.floor((now.getTime() - date.getTime()) / 60000);
}

// ===== Badge de Tier/Qualidade =====
export function getTierEnchantmentLabel(tier: ItemTier, enchantment: ItemEnchantment): string {
  return enchantment > 0 ? `T${tier}.${enchantment}` : `T${tier}`;
}

export function getQualityBadgeInfo(quality: ItemQuality) {
  const info = {
    1: { label: 'NORMAL', color: '#9CA3AF', bg: '#374151' },
    2: { label: 'BOM', color: '#22C55E', bg: '#14532D' },
    3: { label: 'EXCELENTE', color: '#3B82F6', bg: '#1E3A5F' },
    4: { label: 'EXCEPCIONAL', color: '#A855F7', bg: '#4C1D95' },
    5: { label: 'OBRA-PRIMA', color: '#F59E0B', bg: '#78350F' },
  } as const;
  
  return info[quality] || info[1];
}

// ===== Agregação de Preços =====
export function aggregatePricesByItem(
  prices: MarketPriceData[],
  items: MarketItem[]
): AggregatedItemPrices[] {
  const itemMap = new Map(items.map(i => [i.uniqueName, i]));
  const pricesByKey = new Map<string, MarketPriceData[]>();
  
  // Agrupar por item_id + quality
  for (const price of prices) {
    const key = `${price.item_id}_${price.quality}`;
    if (!pricesByKey.has(key)) pricesByKey.set(key, []);
    pricesByKey.get(key)!.push(price);
  }
  
  const results: AggregatedItemPrices[] = [];
  
  for (const [key, priceList] of pricesByKey) {
    const [itemId, qualityStr] = key.split('_');
    const quality = parseInt(qualityStr, 10) as ItemQuality;
    const itemInfo = itemMap.get(itemId);
    
    if (!itemInfo || itemInfo.quality !== quality) continue;
    
    // Separar por localização
    const pricesByLocation = new Map<MarketLocation, MarketPriceData[]>();
    for (const p of priceList) {
      const loc = p.location as MarketLocation;
      if (!pricesByLocation.has(loc)) pricesByLocation.set(loc, []);
      pricesByLocation.get(loc)!.push(p);
    }
    
    // Encontrar maiores/menores pedidos
    let highestSellOrder: AggregatedItemPrices['highestSellOrder'] = null;
    let lowestSellOrder: AggregatedItemPrices['lowestSellOrder'] = null;
    let highestBuyOrder: AggregatedItemPrices['highestBuyOrder'] = null;
    let lowestBuyOrder: AggregatedItemPrices['lowestBuyOrder'] = null;
    
    for (const [location, locPrices] of pricesByLocation) {
      for (const p of locPrices) {
        // Maior Pedido Venda (sell_price_max) - quem anuncia vender mais caro
        if (p.sell_price_max > 0) {
          if (!highestSellOrder || p.sell_price_max > highestSellOrder.price) {
            highestSellOrder = {
              location,
              price: p.sell_price_max,
              ageMinutes: getPriceAgeMinutes(p.sell_price_max_date),
              avgPrice: p.avg_price,
              quantity: p.quantity,
            };
          }
        }
        
        // Menor Pedido Venda (sell_price_min) - quem anuncia vender mais barato
        if (p.sell_price_min > 0) {
          if (!lowestSellOrder || p.sell_price_min < lowestSellOrder.price) {
            lowestSellOrder = {
              location,
              price: p.sell_price_min,
              ageMinutes: getPriceAgeMinutes(p.sell_price_min_date),
              avgPrice: p.avg_price,
              quantity: p.quantity,
            };
          }
        }
        
        // Maior Pedido Compra (buy_price_max) - quem anuncia comprar mais caro
        if (p.buy_price_max > 0) {
          if (!highestBuyOrder || p.buy_price_max > highestBuyOrder.price) {
            highestBuyOrder = {
              location,
              price: p.buy_price_max,
              ageMinutes: getPriceAgeMinutes(p.buy_price_max_date),
              quantity: p.quantity,
            };
          }
        }
        
        // Menor Pedido Compra (buy_price_min) - quem anuncia comprar mais barato
        if (p.buy_price_min > 0) {
          if (!lowestBuyOrder || p.buy_price_min < lowestBuyOrder.price) {
            lowestBuyOrder = {
              location,
              price: p.buy_price_min,
              ageMinutes: getPriceAgeMinutes(p.buy_price_min_date),
              quantity: p.quantity,
            };
          }
        }
      }
    }
    
    // Calcular oportunidade: comprar no menor sell_order das cidades reais, vender no maior buy_order do BM
    let opportunity: AggregatedItemPrices['opportunity'] = null;
    
    const royalCities: MarketLocation[] = ['Bridgewatch', 'Fort Sterling', 'Lymhurst', 'Martlock', 'Thetford', 'Caerleon'];
    let bestBuyOrder: { location: MarketLocation; price: number } | null = null;
    let bestSellOrder: { location: MarketLocation; price: number } | null = null;
    
    // Menor preço de compra nas cidades reais (sell_price_min)
    for (const city of royalCities) {
      const locPrices = pricesByLocation.get(city);
      if (locPrices) {
        for (const p of locPrices) {
          if (p.sell_price_min > 0 && (!bestBuyOrder || p.sell_price_min < bestBuyOrder.price)) {
            bestBuyOrder = { location: city, price: p.sell_price_min };
          }
        }
      }
    }
    
    // Maior preço de venda no Black Market (buy_price_max)
    const bmPrices = pricesByLocation.get('Black Market');
    if (bmPrices) {
      for (const p of bmPrices) {
        if (p.buy_price_max > 0 && (!bestSellOrder || p.buy_price_max > bestSellOrder.price)) {
          bestSellOrder = { location: 'Black Market', price: p.buy_price_max };
        }
      }
    }
    
    if (bestBuyOrder && bestSellOrder) {
      const profit = bestSellOrder.price - bestBuyOrder.price;
      const profitPercent = bestBuyOrder.price > 0 ? (profit / bestBuyOrder.price) * 100 : 0;
      
      // Destaque se lucro > 20% e lucro absoluto > 50k
      const isHighlighted = profitPercent > 20 && profit > 50_000;
      
      opportunity = {
        buyCity: bestBuyOrder.location,
        buyPrice: bestBuyOrder.price,
        sellCity: bestSellOrder.location,
        sellPrice: bestSellOrder.price,
        profit,
        profitPercent,
        isHighlighted,
      };
    }
    
    const lastUpdate = Math.max(
      ...priceList.map(p => new Date(p.sell_price_min_date || 0).getTime()),
      ...priceList.map(p => new Date(p.buy_price_max_date || 0).getTime())
    );
    
    results.push({
      item: itemInfo,
      highestSellOrder,
      lowestSellOrder,
      highestBuyOrder,
      lowestBuyOrder,
      opportunity,
      lastUpdate: lastUpdate || Date.now(),
    });
  }
  
  return results;
}

// ===== Filtros =====
export function filterItems(
  items: AggregatedItemPrices[],
  filters: MarketFilters
): AggregatedItemPrices[] {
  return items.filter(item => {
    // Categoria
    if (filters.category !== 'ALL' && item.item.category !== filters.category) {
      return false;
    }
    
    // Busca por nome
    if (filters.searchQuery.trim()) {
      const query = filters.searchQuery.toLowerCase();
      const matches = 
        item.item.localizedName.toLowerCase().includes(query) ||
        item.item.uniqueName.toLowerCase().includes(query) ||
        getTierEnchantmentLabel(item.item.tier, item.item.enchantment).toLowerCase().includes(query);
      if (!matches) return false;
    }
    
    // Tier
    if (filters.tier !== 'ALL' && item.item.tier !== filters.tier) {
      return false;
    }
    
    // Encantamento
    if (filters.enchantment !== 'ALL' && item.item.enchantment !== filters.enchantment) {
      return false;
    }
    
    // Qualidade
    if (filters.quality !== 'ALL' && item.item.quality !== filters.quality) {
      return false;
    }
    
    // Cidade - verifica se tem dados nessa cidade
    if (filters.city !== 'ALL') {
      const hasData = 
        item.highestSellOrder?.location === filters.city ||
        item.lowestSellOrder?.location === filters.city ||
        item.highestBuyOrder?.location === filters.city ||
        item.lowestBuyOrder?.location === filters.city;
      if (!hasData) return false;
    }
    
    return true;
  });
}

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

export function sortItems(
  items: AggregatedItemPrices[],
  field: SortField,
  direction: 'asc' | 'desc'
): AggregatedItemPrices[] {
  return [...items].sort((a, b) => {
    let aVal: number | string = 0;
    let bVal: number | string = 0;
    
    switch (field) {
      case 'itemName':
        aVal = a.item.localizedName;
        bVal = b.item.localizedName;
        break;
      case 'highestSellPrice':
        aVal = a.highestSellOrder?.price || 0;
        bVal = b.highestSellOrder?.price || 0;
        break;
      case 'lowestSellPrice':
        aVal = a.lowestSellOrder?.price || 0;
        bVal = b.lowestSellOrder?.price || 0;
        break;
      case 'highestBuyPrice':
        aVal = a.highestBuyOrder?.price || 0;
        bVal = b.highestBuyOrder?.price || 0;
        break;
      case 'lowestBuyPrice':
        aVal = a.lowestBuyOrder?.price || 0;
        bVal = b.lowestBuyOrder?.price || 0;
        break;
      case 'profit':
        aVal = a.opportunity?.profit || 0;
        bVal = b.opportunity?.profit || 0;
        break;
      case 'profitPercent':
        aVal = a.opportunity?.profitPercent || 0;
        bVal = b.opportunity?.profitPercent || 0;
        break;
      case 'lastUpdate':
        aVal = a.lastUpdate;
        bVal = b.lastUpdate;
        break;
    }
    
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return direction === 'asc' ? aVal - bVal : bVal - aVal;
    }
    
    const cmp = String(aVal).localeCompare(String(bVal), 'pt-BR', { numeric: true });
    return direction === 'asc' ? cmp : -cmp;
  });
}

// ===== Ticker Items =====
export function generateTickerItems(
  items: AggregatedItemPrices[],
  maxItems: number = 10
): import('../../types/market-analytics').TickerItem[] {
  const withOpportunity = items
    .filter(i => i.opportunity && i.opportunity.profit > 0)
    .sort((a, b) => (b.opportunity?.profitPercent || 0) - (a.opportunity?.profitPercent || 0))
    .slice(0, maxItems);
  
  return withOpportunity.map((item, index) => ({
    item: item.item,
    blackMarketPrice: item.highestBuyOrder?.price || 0,
    profitPercent: item.opportunity?.profitPercent || 0,
    isTopOpportunity: index === 0,
    trend: 'up' as const,
  }));
}