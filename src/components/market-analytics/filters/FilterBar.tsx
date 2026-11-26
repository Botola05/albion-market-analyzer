/**
 * Barra de Filtros Interativos do Comparador de Mercado
 */

import { 
  CATEGORY_OPTIONS, 
  TIER_OPTIONS, 
  ENCHANTMENT_OPTIONS, 
  QUALITY_OPTIONS, 
  CITY_OPTIONS,
  type MarketFilters,
  type ItemTier,
  type ItemEnchantment,
  type ItemQuality,
  type MarketLocation,
} from '../../../types/market-analytics';

interface FilterBarProps {
  filters: MarketFilters;
  onFiltersChange: (filters: MarketFilters) => void;
  onFontSizeChange: (delta: number) => void;
  onToggleColors: () => void;
  onRefresh: () => void;
  fontSize: number;
  highlightColors: boolean;
  isLoading: boolean;
}

export function FilterBar({ 
  filters, 
  onFiltersChange, 
  onFontSizeChange, 
  onToggleColors, 
  onRefresh,
  fontSize,
  highlightColors,
  isLoading,
}: FilterBarProps) {
  const handleChange = (key: keyof MarketFilters, value: any) => {
    onFiltersChange({ ...filters, [key]: value });
  };
  
  return (
    <div className="ma-filter-bar">
      <div className="ma-filter-title-row">
        <h2 className="ma-filter-title">COMPARADOR DE MERCADO</h2>
        <div className="ma-filter-controls">
          <button onClick={() => onFontSizeChange(-1)} className="ma-font-btn" title="Diminuir fonte">−</button>
          <span className="ma-font-size">{fontSize}px</span>
          <button onClick={() => onFontSizeChange(1)} className="ma-font-btn" title="Aumentar fonte">+</button>
          <button 
            onClick={onToggleColors} 
            className={`ma-color-btn ${highlightColors ? 'active' : ''}`}
            title="Alternar cores de destaque"
          >
            COLORIR
          </button>
          <button 
            onClick={onRefresh} 
            disabled={isLoading}
            className="ma-refresh-btn"
            title="Atualizar dados"
          >
            <span className={isLoading ? 'spinning' : ''}>🔄</span>
          </button>
        </div>
      </div>
      
      <div className="ma-filter-card">
        <div className="ma-filter-fields">
          {/* 1. CATEGORIA */}
          <div className="ma-filter-field">
            <label className="ma-filter-label">CATEGORIA</label>
            <select
              value={filters.category}
              onChange={e => handleChange('category', e.target.value)}
              disabled={isLoading}
              className="ma-filter-select"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.icon} {opt.label}
                </option>
              ))}
            </select>
          </div>
          
          {/* 2. FILTRAR POR NOME */}
          <div className="ma-filter-field ma-filter-field-search">
            <label className="ma-filter-label">FILTRAR POR NOME</label>
            <div className="ma-search-wrapper">
              <input
                type="text"
                placeholder="Ex: Bow, Spear..."
                value={filters.searchQuery}
                onChange={e => handleChange('searchQuery', e.target.value)}
                disabled={isLoading}
                className="ma-search-input"
              />
              <span className="ma-search-icon">🔍</span>
            </div>
          </div>
          
          {/* 3. TIER */}
          <div className="ma-filter-field">
            <label className="ma-filter-label">TIER</label>
            <select
              value={filters.tier}
              onChange={e => handleChange('tier', e.target.value as ItemTier | 'ALL')}
              disabled={isLoading}
              className="ma-filter-select"
            >
              {TIER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          
          {/* 4. ENCANTO */}
          <div className="ma-filter-field">
            <label className="ma-filter-label">ENCANTO</label>
            <select
              value={filters.enchantment}
              onChange={e => handleChange('enchantment', e.target.value as ItemEnchantment | 'ALL')}
              disabled={isLoading}
              className="ma-filter-select"
            >
              {ENCHANTMENT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          
          {/* 5. QUALIDADE */}
          <div className="ma-filter-field">
            <label className="ma-filter-label">QUALIDADE</label>
            <select
              value={filters.quality}
              onChange={e => handleChange('quality', e.target.value as ItemQuality | 'ALL')}
              disabled={isLoading}
              className="ma-filter-select"
            >
              {QUALITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          
          {/* 6. CIDADE */}
          <div className="ma-filter-field">
            <label className="ma-filter-label">CIDADE</label>
            <select
              value={filters.city}
              onChange={e => handleChange('city', e.target.value as MarketLocation | 'ALL')}
              disabled={isLoading}
              className="ma-filter-select"
            >
              {CITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}