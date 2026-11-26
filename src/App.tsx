/**
 * Componente principal da aplicação - Versão Unificada
 * Combina Flipping Analyzer + Market Analytics em uma única view
 */

import { useState, useMemo, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { FilterBar } from './components/FilterBar';
import { OpportunityTable } from './components/OpportunityTable';
import { Footer } from './components/Footer';
import { Ticker } from './components/market-analytics/ticker/Ticker';
import { FilterBar as MAFilterBar } from './components/market-analytics/filters/FilterBar';
import { ComparisonTable } from './components/market-analytics/table/ComparisonTable';
import { useMarketData } from './hooks/useMarketData';
import type { ServerRegion } from './types';
import type { ParsedItemInfo } from './types';
import type { 
  MarketFilters, 
  AggregatedItemPrices, 
  TickerItem,
  SortField,
} from './types/market-analytics';
import { 
  DEFAULT_MARKET_FILTERS,
} from './types/market-analytics';
import { 
  aggregatePricesByItem, 
  filterItems, 
  sortItems, 
  generateTickerItems,
} from './components/market-analytics/utils';

function convertToMarketItem(item: ParsedItemInfo): import('./types/market-analytics').MarketItem {
  const categoryMap: Record<string, import('./types/market-analytics').ItemCategory> = {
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
    tier: item.tier as import('./types/market-analytics').ItemTier,
    enchantment: item.enchantment as import('./types/market-analytics').ItemEnchantment,
    quality: item.quality as import('./types/market-analytics').ItemQuality,
    category,
    displayName: item.displayName,
  };
}

function App() {
  // Hook principal para Flipping Analyzer
  const {
    server,
    setServer,
    isLoading,
    isLoadingPrices,
    error,
    lastUpdate,
    filters,
    stats,
    filteredOpportunities,
    catalog,
    rawPrices,
    refreshPrices,
    updateFilter,
    resetFilters,
    toggleSort,
  } = useMarketData('americas');
  
  // Estado para Market Analytics (Comparador)
  const [aggregatedItems, setAggregatedItems] = useState<AggregatedItemPrices[]>([]);
  const [filteredItems, setFilteredItems] = useState<AggregatedItemPrices[]>([]);
  const [tickerItems, setTickerItems] = useState<TickerItem[]>([]);
  const [maFilters, setMAFilters] = useState<MarketFilters>(DEFAULT_MARKET_FILTERS);
  const [sortField, setSortField] = useState<SortField>('profitPercent');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [fontSize, setFontSize] = useState(13);
  const [highlightColors, setHighlightColors] = useState(true);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  
  // Handler para mudança de servidor
  const handleServerChange = useCallback((newServer: ServerRegion) => {
    setServer(newServer);
  }, [setServer]);
  
  // Handler para refresh (ambos)
  const handleRefresh = useCallback(() => {
    refreshPrices();
  }, [refreshPrices]);
  
  // Gerar dados do Market Analytics quando preços atualizarem
  useEffect(() => {
    if (rawPrices.length > 0 && catalog.length > 0) {
      const marketItems = catalog.map(convertToMarketItem);
      const aggregated = aggregatePricesByItem(rawPrices, marketItems);
      setAggregatedItems(aggregated);
      
      // Gerar ticker items
      const ticker = generateTickerItems(aggregated);
      setTickerItems(ticker);
    }
  }, [rawPrices, catalog]);
  
  // Filtrar e ordenar Market Analytics quando filtros mudam
  useEffect(() => {
    if (aggregatedItems.length > 0) {
      const filtered = filterItems(aggregatedItems, maFilters);
      const sorted = sortItems(filtered, sortField, sortDirection);
      setFilteredItems(sorted);
      
      // Regenerar ticker com dados filtrados
      const ticker = generateTickerItems(filtered);
      setTickerItems(ticker);
    }
  }, [aggregatedItems, maFilters, sortField, sortDirection]);
  
  // Handlers do Market Analytics
  const handleMAFilterChange = useCallback((newFilters: MarketFilters) => {
    setMAFilters(newFilters);
    setHighlightedItemId(null);
  }, []);
  
  const handleMASort = useCallback((field: SortField) => {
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
    setMAFilters(prev => ({
      ...prev,
      searchQuery: tickerItem.item.localizedName,
    }));
  }, []);
  
  // Memoizar callbacks
  const handleFilterChange = useMemo(
    () => updateFilter,
    [updateFilter]
  );
  
  const handleSort = useMemo(
    () => toggleSort,
    [toggleSort]
  );

  return (
    <div className="app">
      <Header
        server={server}
        onServerChange={handleServerChange}
        isLoading={isLoading}
        isLoadingPrices={isLoadingPrices}
        lastUpdate={lastUpdate}
        error={error}
        onRefresh={handleRefresh}
      />
      
      <main className="app-main">
        <section className="tab-panel" role="tabpanel" aria-label="Análise Unificada de Mercado">
          
          {/* ========== SEÇÃO 1: TICKER (Black Market) ========== */}
          <Ticker
            items={tickerItems}
            onItemClick={handleTickerItemClick}
            highlightedItemId={highlightedItemId}
            setHighlightedItemId={setHighlightedItemId}
          />
          
          {/* ========== SEÇÃO 2: BARRA DE FILTROS UNIFICADA ========== */}
          <div className="unified-filters">
            {/* Filtros do Flipping Analyzer (esquerda) */}
            <FilterBar
              filters={filters}
              onFilterChange={handleFilterChange}
              onReset={resetFilters}
              stats={stats}
              isLoading={isLoading || isLoadingPrices}
            />
            
            {/* Filtros do Market Analytics (direita - compacto) */}
            <MAFilterBar
              filters={maFilters}
              onFiltersChange={handleMAFilterChange}
              onFontSizeChange={handleFontSizeChange}
              onToggleColors={handleToggleColors}
              onRefresh={handleRefresh}
              fontSize={fontSize}
              highlightColors={highlightColors}
              isLoading={isLoading || isLoadingPrices}
            />
          </div>
          
          {/* ========== SEÇÃO 3: TABELAS LADO A LADO (ou empilhadas no mobile) ========== */}
          <div className="unified-tables">
            
            {/* Tabela 1: Flipping Analyzer (Oportunidades) */}
            <section className="table-section flipping-section" aria-label="Oportunidades de Flipping">
              <h2 className="table-title">💰 Flipping Analyzer - Oportunidades</h2>
              <OpportunityTable
                opportunities={filteredOpportunities}
                filters={{
                  sellScenario: filters.sellScenario,
                  taxRate: filters.taxRate,
                  sortBy: filters.sortBy,
                  sortOrder: filters.sortOrder,
                }}
                onSort={handleSort}
              />
            </section>
            
            {/* Tabela 2: Market Analytics (Comparador Horizontal) */}
            <section className="table-section analytics-section" aria-label="Comparador de Preços">
              <h2 className="table-title">📊 Comparador de Mercado</h2>
              <ComparisonTable
                items={filteredItems}
                sortField={sortField}
                sortDirection={sortDirection}
                onSort={handleMASort}
                highlightColors={highlightColors}
                fontSize={fontSize}
              />
            </section>
            
          </div>
          
        </section>
      </main>
      
      <Footer />
    </div>
  );
}

export default App;