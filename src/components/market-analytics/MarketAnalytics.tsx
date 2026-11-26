/**
 * Página Principal: Comparador de Mercado (Market Analytics)
 * Integra todos os componentes: Header, Ticker, FilterBar, ComparisonTable
 */

import { useState, useEffect, useCallback } from 'react';
import { Header } from './Header';
import { Ticker } from './ticker/Ticker';
import { FilterBar } from './filters/FilterBar';
import { ComparisonTable } from './table/ComparisonTable';
import { 
  loadItemCatalog, 
  fetchPrices, 
  getItemIdsForPricing,
  type ParsedItemInfo,
} from '../../services/api';
import type { 
  MarketFilters, 
  AggregatedItemPrices, 
  TickerItem,
  SortField,
} from '../../types/market-analytics';
import { 
  DEFAULT_MARKET_FILTERS,
} from '../../types/market-analytics';
import { 
  aggregatePricesByItem, 
  filterItems, 
  sortItems, 
  generateTickerItems,
} from './utils';
import { useMarketData } from '../../hooks/useMarketData';

/**
 * Converte ParsedItemInfo (do hook useMarketData) para MarketItem (do Market Analytics)
 */
function convertToMarketItem(item: ParsedItemInfo): import('../../types/market-analytics').MarketItem {
  // Mapear itemType para category
  const categoryMap: Record<string, import('../../types/market-analytics').ItemCategory> = {
    'WEAPON': 'WEAPON',
    'ARMOR': 'ARMOR',
    'HEAD': 'HEAD',
    'SHOES': 'SHOES',
    'BAG': 'BAG',
    'CAPE': 'CAPE',
    'MOUNT': 'MOUNT',
    'OFFHAND': 'OFFHAND',
    'POTION': 'POTION',
    'FOOD': 'FOOD',
  };
  
  const category = categoryMap[item.itemType] || 'WEAPON';
  
  return {
    uniqueName: item.uniqueName,
    localizedName: item.localizedName,
    tier: item.tier as import('../../types/market-analytics').ItemTier,
    enchantment: item.enchantment as import('../../types/market-analytics').ItemEnchantment,
    quality: item.quality as import('../../types/market-analytics').ItemQuality,
    category,
    displayName: item.displayName,
  };
}

export function MarketAnalytics() {
  // Estado principal
  const [catalog, setCatalog] = useState<ParsedItemInfo[]>([]);
  const [aggregatedItems, setAggregatedItems] = useState<AggregatedItemPrices[]>([]);
  const [filteredItems, setFilteredItems] = useState<AggregatedItemPrices[]>([]);
  const [tickerItems, setTickerItems] = useState<TickerItem[]>([]);
  const [filters, setFilters] = useState<MarketFilters>(DEFAULT_MARKET_FILTERS);
  const [sortField, setSortField] = useState<SortField>('profitPercent');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [fontSize, setFontSize] = useState(13);
  const [highlightColors, setHighlightColors] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingPrices, setIsLoadingPrices] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  
  // Reutilizar o hook existente para servidor
  const { server } = useMarketData('americas');
  
  // Status do header
  const headerStatus = isLoadingPrices ? 'CALCULANDO OFERTA' : error ? 'ERRO' : 'ATUALIZADO';
  
  // Carregar catálogo
  const loadCatalog = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const items = await loadItemCatalog(server);
      setCatalog(items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao carregar catálogo';
      setError(msg);
      console.error('Erro ao carregar catálogo:', err);
    } finally {
      setIsLoading(false);
    }
  }, [server]);
  
  // Atualizar preços
  const refreshPrices = useCallback(async () => {
    if (catalog.length === 0) return;
    
    setIsLoadingPrices(true);
    setError(null);
    
    try {
      const itemIds = getItemIdsForPricing(catalog);
      const prices = await fetchPrices(server, itemIds);
      
      // Converter catálogo para MarketItem e agregar preços
      const marketItems = catalog.map(convertToMarketItem);
      const aggregated = aggregatePricesByItem(prices, marketItems);
      setAggregatedItems(aggregated);
      
      // Gerar ticker items
      const ticker = generateTickerItems(aggregated);
      setTickerItems(ticker);
      
      setLastUpdate(Date.now());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao buscar preços';
      setError(msg);
      console.error('Erro ao buscar preços:', err);
    } finally {
      setIsLoadingPrices(false);
    }
  }, [server, catalog]);
  
  // Efeitos
  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);
  
  useEffect(() => {
    if (catalog.length > 0) {
      refreshPrices();
    }
  }, [catalog.length, refreshPrices]);
  
  // Filtrar e ordenar quando filtros mudam
  useEffect(() => {
    const filtered = filterItems(aggregatedItems, filters);
    const sorted = sortItems(filtered, sortField, sortDirection);
    setFilteredItems(sorted);
    
    // Regenerar ticker com dados filtrados
    const ticker = generateTickerItems(filtered);
    setTickerItems(ticker);
  }, [aggregatedItems, filters, sortField, sortDirection]);
  
  // Handlers
  const handleFilterChange = useCallback((newFilters: MarketFilters) => {
    setFilters(newFilters);
    setHighlightedItemId(null); // Limpar destaque ao filtrar
  }, []);
  
  const handleSort = useCallback((field: SortField) => {
    setSortField((prev: SortField) => {
      if (prev === field) {
        setSortDirection(d => d === 'asc' ? 'desc' : 'asc');
        return prev;
      }
      setSortDirection('desc');
      return field;
    });
  }, []);
  
  const handleFontSizeChange = useCallback((delta: number) => {
    setFontSize(prev => Math.max(10, Math.min(18, prev + delta)));
  }, []);
  
  const handleToggleColors = useCallback(() => {
    setHighlightColors(prev => !prev);
  }, []);
  
  const handleTickerItemClick = useCallback((tickerItem: TickerItem) => {
    // Filtrar para mostrar apenas esse item
    setFilters(prev => ({
      ...prev,
      searchQuery: tickerItem.item.localizedName,
    }));
  }, []);
  
  return (
    <div className="ma-page">
      {/* Header */}
      <Header
        status={headerStatus}
        onRefresh={refreshPrices}
        isLoading={isLoading || isLoadingPrices}
        lastUpdate={lastUpdate}
      />
      
      {/* Ticker - Atualizações do Black Market */}
      <Ticker
        items={tickerItems}
        onItemClick={handleTickerItemClick}
        highlightedItemId={highlightedItemId}
        setHighlightedItemId={setHighlightedItemId}
      />
      
      {/* Main Content */}
      <main className="ma-main">
        {/* Filter Bar */}
        <FilterBar
          filters={filters}
          onFiltersChange={handleFilterChange}
          onFontSizeChange={handleFontSizeChange}
          onToggleColors={handleToggleColors}
          onRefresh={refreshPrices}
          fontSize={fontSize}
          highlightColors={highlightColors}
          isLoading={isLoading || isLoadingPrices}
        />
        
        {/* Comparison Table */}
        <section className="ma-table-section" aria-label="Comparação de preços">
          <ComparisonTable
            items={filteredItems}
            sortField={sortField}
            sortDirection={sortDirection}
            onSort={handleSort}
            highlightColors={highlightColors}
            fontSize={fontSize}
          />
        </section>
      </main>
    </div>
  );
}