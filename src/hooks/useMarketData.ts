/**
 * Hook principal para gerenciamento de dados de mercado
 * Encapsula carregamento de catálogo, busca de preços e geração de oportunidades
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  loadItemCatalog, 
  fetchPrices, 
  getItemIdsForPricing,
  generateFlipOpportunities,
  MIN_PROFIT_OPTIONS,
  PRICE_AGE_THRESHOLDS,
} from '../services/api';
import type { 
  ParsedItemInfo, 
  FlipOpportunity, 
  ServerRegion, 
  FilterState, 
  SortField,
  MarketPrice,
} from '../types';

const DEFAULT_FILTERS: FilterState = {
  search: '',
  minProfit: 0,
  maxPriceAge: Infinity,
  taxRate: 0.04,
  sellScenario: 'now',
  buyCity: 'all',
  quality: 'all',
  sortBy: 'profitNow',
  sortOrder: 'desc',
};

export function useMarketData(initialServer: ServerRegion = 'americas') {
  // Estado principal
  const [server, setServer] = useState<ServerRegion>(initialServer);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingPrices, setIsLoadingPrices] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<ParsedItemInfo[]>([]);
  const [rawPrices, setRawPrices] = useState<MarketPrice[]>([]);
  const [opportunities, setOpportunities] = useState<FlipOpportunity[]>([]);
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  
  // Oportunidades filtradas e ordenadas (inclui busca por nome)
  const filteredOpportunities = useMemo(() => {
    let result = [...opportunities];
    
    // Filtro: busca por nome do item (localizado, uniqueName, tier)
    if (filters.search.trim()) {
      const lowerQuery = filters.search.toLowerCase();
      result = result.filter(op => 
        op.item.localizedName.toLowerCase().includes(lowerQuery) ||
        op.item.uniqueName.toLowerCase().includes(lowerQuery) ||
        op.item.baseName.toLowerCase().includes(lowerQuery) ||
        `t${op.item.tier}.${op.item.enchantment}`.includes(lowerQuery) ||
        `t${op.item.tier}`.includes(lowerQuery)
      );
    }
    
    // Filtro: lucro mínimo (usando cenário de venda selecionado)
    if (filters.minProfit > 0) {
      const profitField = filters.sellScenario === 'now' ? 'profitNow' : 'profitOrder';
      result = result.filter(op => op[profitField] >= filters.minProfit);
    }
    
    // Filtro: idade máxima do preço
    if (isFinite(filters.maxPriceAge)) {
      result = result.filter(op => {
        const buyAgeOk = op.buyPriceAge <= filters.maxPriceAge;
        const sellAgeOk = filters.sellScenario === 'now' 
          ? op.sellPriceNowAge <= filters.maxPriceAge 
          : op.sellPriceOrderAge <= filters.maxPriceAge;
        return buyAgeOk && sellAgeOk;
      });
    }
    
    // Filtro: cidade de compra
    if (filters.buyCity !== 'all') {
      result = result.filter(op => op.buyCity === filters.buyCity);
    }
    
    // Filtro: qualidade
    if (filters.quality !== 'all') {
      result = result.filter(op => op.item.quality === filters.quality);
    }
    
    // Ordenação
    const direction = filters.sortOrder;
    result.sort((a, b) => {
      let aVal: unknown;
      let bVal: unknown;
      
      // Campos especiais que estão no objeto item
      if (filters.sortBy === 'itemName') {
        aVal = a.item.localizedName;
        bVal = b.item.localizedName;
      } else if (filters.sortBy === 'tier') {
        aVal = a.item.tier;
        bVal = b.item.tier;
      } else {
        aVal = a[filters.sortBy as keyof FlipOpportunity];
        bVal = b[filters.sortBy as keyof FlipOpportunity];
      }
      
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return direction === 'asc' ? 1 : -1;
      if (bVal == null) return direction === 'asc' ? -1 : 1;
      
      let cmp = 0;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        cmp = aVal - bVal;
      } else {
        cmp = String(aVal).localeCompare(String(bVal), 'pt-BR', { numeric: true });
      }
      
      return direction === 'asc' ? cmp : -cmp;
    });
    
    return result;
  }, [opportunities, filters]);
  
  // Estatísticas rápidas
  const stats = useMemo(() => {
    const total = filteredOpportunities.length;
    const profitableNow = filteredOpportunities.filter(o => o.profitNow > 0).length;
    const profitableOrder = filteredOpportunities.filter(o => o.profitOrder > 0).length;
    const bestProfitNow = filteredOpportunities.length > 0 
      ? Math.max(...filteredOpportunities.map(o => o.profitNow)) 
      : 0;
    const bestProfitOrder = filteredOpportunities.length > 0 
      ? Math.max(...filteredOpportunities.map(o => o.profitOrder)) 
      : 0;
    const avgRoiNow = filteredOpportunities.length > 0
      ? filteredOpportunities.reduce((sum, o) => sum + o.profitNowPct, 0) / filteredOpportunities.length
      : 0;
    
    return { total, profitableNow, profitableOrder, bestProfitNow, bestProfitOrder, avgRoiNow };
  }, [filteredOpportunities]);
  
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
  
  // Atualizar preços - busca para TODOS os itens do catálogo (não filtrados)
  const refreshPrices = useCallback(async () => {
    if (catalog.length === 0) return;
    
    setIsLoadingPrices(true);
    setError(null);
    
    try {
      const itemIds = getItemIdsForPricing(catalog); // USA CATÁLOGO COMPLETO
      const prices = await fetchPrices(server, itemIds);
      setRawPrices(prices);
      
      // Gerar oportunidades com taxa atual
      const ops = generateFlipOpportunities(prices, catalog, filters.taxRate); // USA CATÁLOGO COMPLETO
      setOpportunities(ops);
      setLastUpdate(Date.now());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao buscar preços';
      setError(msg);
      console.error('Erro ao buscar preços:', err);
    } finally {
      setIsLoadingPrices(false);
    }
  }, [server, catalog, filters.taxRate]);
  
  // Recarregar tudo (catálogo + preços)
  const reloadAll = useCallback(async () => {
    await loadCatalog();
  }, [loadCatalog]);
  
  // Efeitos
  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);
  
  useEffect(() => {
    if (catalog.length > 0) {
      refreshPrices();
    }
  }, [catalog.length, refreshPrices]);
  
  // Atualizar oportunidades quando taxa mudar (sem refazer request de preços)
  useEffect(() => {
    if (rawPrices.length > 0 && catalog.length > 0) {
      const ops = generateFlipOpportunities(rawPrices, catalog, filters.taxRate);
      setOpportunities(ops);
    }
  }, [filters.taxRate, rawPrices, catalog]);
  
  // Handlers de filtro
  const updateFilter = useCallback(<K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  }, []);
  
  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);
  
  const toggleSort = useCallback((field: SortField) => {
    setFilters(prev => ({
      ...prev,
      sortBy: field,
      sortOrder: prev.sortBy === field && prev.sortOrder === 'desc' ? 'asc' : 'desc',
    }));
  }, []);
  
  return {
    // Estado
    server,
    setServer,
    isLoading,
    isLoadingPrices,
    error,
    catalog,
    opportunities,
    filteredOpportunities,
    rawPrices,
    lastUpdate,
    filters,
    stats,
    
    // Ações
    loadCatalog,
    refreshPrices,
    reloadAll,
    updateFilter,
    resetFilters,
    toggleSort,
    
    // Constantes para UI
    minProfitOptions: MIN_PROFIT_OPTIONS,
    priceAgeThresholds: PRICE_AGE_THRESHOLDS,
  };
}