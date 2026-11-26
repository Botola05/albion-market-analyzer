/**
 * Barra de filtros e busca
 */

import { 
  ROYAL_CITIES, 
  type ItemQuality, 
  QUALITY_LABELS, 
  MIN_PROFIT_OPTIONS, 
  PRICE_AGE_THRESHOLDS, 
  type FilterState 
} from '../types';
import { CITY_INFO } from '../types';

interface FilterBarProps {
  filters: FilterState;
  onFilterChange: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void;
  onReset: () => void;
  stats: { total: number; profitableNow: number; profitableOrder: number };
  isLoading: boolean;
}

export function FilterBar({ filters, onFilterChange, onReset, stats, isLoading }: FilterBarProps) {
  const hasActiveFilters = 
    filters.search ||
    filters.minProfit > 0 ||
    isFinite(filters.maxPriceAge) ||
    filters.buyCity !== 'all' ||
    filters.quality !== 'all';
  
  return (
    <div className="filter-bar">
      {/* Linha 1: Busca e Filtros Principais */}
      <div className="filter-row">
        <div className="filter-group search-group">
          <label htmlFor="search" className="sr-only">Buscar item</label>
          <div className="search-input-wrapper">
            <span className="search-icon">🔍</span>
            <input
              id="search"
              type="text"
              placeholder="Buscar por nome, tier (T4.1), código..."
              value={filters.search}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => onFilterChange('search', e.target.value)}
              className="search-input"
              disabled={isLoading}
            />
            {filters.search && (
              <button
                onClick={() => onFilterChange('search', '')}
                className="search-clear"
                aria-label="Limpar busca"
              >
                ✕
              </button>
            )}
          </div>
        </div>
        
        <div className="filter-group">
          <label htmlFor="min-profit" className="filter-label">Lucro Mín.</label>
          <select
            id="min-profit"
            value={filters.minProfit}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onFilterChange('minProfit', Number(e.target.value))}
            className="filter-select"
            disabled={isLoading}
          >
            {MIN_PROFIT_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
        
        <div className="filter-group">
          <label htmlFor="max-age" className="filter-label">Idade Máx. Preço</label>
          <select
            id="max-age"
            value={filters.maxPriceAge}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onFilterChange('maxPriceAge', Number(e.target.value))}
            className="filter-select"
            disabled={isLoading}
          >
            {PRICE_AGE_THRESHOLDS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
        
        <div className="filter-group">
          <label htmlFor="tax-rate" className="filter-label">Taxa</label>
          <select
            id="tax-rate"
            value={filters.taxRate}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onFilterChange('taxRate', Number(e.target.value) as 0.04 | 0.08)}
            className="filter-select"
            disabled={isLoading}
          >
            <option value={0.04}>4% (Premium)</option>
            <option value={0.08}>8% (Sem Premium)</option>
          </select>
        </div>
      </div>
      
      {/* Linha 2: Cenário, Cidade, Qualidade */}
      <div className="filter-row">
        <div className="filter-group">
          <label htmlFor="sell-scenario" className="filter-label">Cenário</label>
          <select
            id="sell-scenario"
            value={filters.sellScenario}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onFilterChange('sellScenario', e.target.value as 'now' | 'order')}
            className="filter-select"
            disabled={isLoading}
          >
            <option value="now">Vender Agora (BM buy)</option>
            <option value="order">Esperar / Ordem (BM sell)</option>
          </select>
        </div>
        
        <div className="filter-group">
          <label htmlFor="buy-city" className="filter-label">Cidade de Compra</label>
          <select
            id="buy-city"
            value={filters.buyCity}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onFilterChange('buyCity', e.target.value as FilterState['buyCity'])}
            className="filter-select"
            disabled={isLoading}
          >
            <option value="all">Todas</option>
            {ROYAL_CITIES.map(city => (
              <option key={city} value={city}>
                {CITY_INFO[city].emoji} {city}
              </option>
            ))}
          </select>
        </div>
        
        <div className="filter-group">
          <label htmlFor="quality" className="filter-label">Qualidade</label>
          <select
            id="quality"
            value={filters.quality}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onFilterChange('quality', e.target.value === 'all' ? 'all' : Number(e.target.value) as ItemQuality)}
            className="filter-select"
            disabled={isLoading}
          >
            <option value="all">Todas</option>
            {(Object.keys(QUALITY_LABELS) as unknown as ItemQuality[]).map(q => (
              <option key={q} value={q}>
                {QUALITY_LABELS[q].label} ({QUALITY_LABELS[q].shortLabel})
              </option>
            ))}
          </select>
        </div>
        
        <div className="filter-group stats-group">
          <span className="stats-summary">
            {stats.total} oportunidades • {stats.profitableNow} lucro agora • {stats.profitableOrder} lucro ordem
          </span>
        </div>
      </div>
      
      {/* Botão limpar filtros */}
      {hasActiveFilters && (
        <div className="filter-actions">
          <button onClick={onReset} className="btn-reset" disabled={isLoading}>
            Limpar todos os filtros
          </button>
        </div>
      )}
    </div>
  );
}