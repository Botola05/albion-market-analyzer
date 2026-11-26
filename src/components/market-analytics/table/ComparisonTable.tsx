/**
 * Tabela de Comparação de Preços - Cards Horizontais Empilhados
 */

import { useState } from 'react';
import type { AggregatedItemPrices, SortField } from '../../../types/market-analytics';
import { 
  formatPrice, 
  formatPriceExact, 
  getTierEnchantmentLabel,
  getQualityBadgeInfo,
  LOCATION_COLORS,
  LOCATION_LABELS,
} from '../utils';

interface ComparisonTableProps {
  items: AggregatedItemPrices[];
  sortField: SortField;
  sortDirection: 'asc' | 'desc';
  onSort: (field: SortField) => void;
  highlightColors: boolean;
  fontSize: number;
}

export function ComparisonTable({ 
  items, 
  sortField, 
  sortDirection, 
  onSort, 
  highlightColors,
  fontSize,
}: ComparisonTableProps) {
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  
  const toggleExpand = (uniqueName: string) => {
    setExpandedItems(prev => {
      const next = new Set(prev);
      if (next.has(uniqueName)) {
        next.delete(uniqueName);
      } else {
        next.add(uniqueName);
      }
      return next;
    });
  };
  
  const isExpanded = (uniqueName: string) => expandedItems.has(uniqueName);
  
  const sortableHeaders: { field: SortField; label: string }[] = [
    { field: 'itemName', label: 'ITEM' },
    { field: 'highestSellPrice', label: 'MAIOR PEDIDO VENDA' },
    { field: 'lowestSellPrice', label: 'MENOR PEDIDO VENDA' },
    { field: 'highestBuyPrice', label: 'MAIOR PEDIDO COMPRA' },
    { field: 'lowestBuyPrice', label: 'MENOR PEDIDO COMPRA' },
  ];
  
  if (items.length === 0) {
    return (
      <div className="ma-table-empty">
        <div className="ma-empty-icon">📊</div>
        <p>Nenhum item encontrado com os filtros atuais</p>
        <span>Ajuste os filtros ou aguarde a atualização de preços</span>
      </div>
    );
  }
  
  return (
    <div className="ma-table-wrapper" style={{ fontSize: `${fontSize}px` } as React.CSSProperties}>
      {/* Cabeçalho da Tabela */}
      <div className="ma-table-header" role="row">
        {sortableHeaders.map(({ field, label }) => (
          <button
            key={field}
            className={`ma-header-cell ${sortField === field ? 'sorted' : ''}`}
            onClick={() => onSort(field)}
            style={{ fontSize: `${fontSize}px` } as React.CSSProperties}
          >
            <span>{label}</span>
            <span className="ma-sort-icon">
              {sortField === field ? (sortDirection === 'asc' ? '▲' : '▼') : '⇅'}
            </span>
          </button>
        ))}
      </div>
      
      {/* Linhas da Tabela */}
      <div className="ma-table-body" role="list">
        {items.map((item, index) => (
          <ComparisonRow
            key={item.item.uniqueName}
            item={item}
            index={index}
            isHighlighted={!!item.opportunity?.isHighlighted && highlightColors}
            isExpanded={isExpanded(item.item.uniqueName)}
            onToggleExpand={() => toggleExpand(item.item.uniqueName)}
            fontSize={fontSize}
          />
        ))}
      </div>
    </div>
  );
}

function ComparisonRow({ 
  item, 
  index, 
  isHighlighted, 
  isExpanded, 
  onToggleExpand,
  fontSize,
}: { 
  item: AggregatedItemPrices;
  index: number;
  isHighlighted: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  fontSize: number;
}) {
  const tierLabel = getTierEnchantmentLabel(item.item.tier, item.item.enchantment);
  const qualityInfo = getQualityBadgeInfo(item.item.quality);
  
  // Classe de destaque para oportunidade
  const rowClass = `ma-table-row ${isHighlighted ? 'highlight-opportunity' : ''} ${index % 2 === 0 ? 'even' : 'odd'}`;
  
  return (
    <div 
      className={rowClass}
      style={{ fontSize: `${fontSize}px` } as React.CSSProperties}
      role="listitem"
    >
      {/* Coluna 1: ITEM */}
      <div className="ma-cell ma-cell-item">
        <button 
          className="ma-item-main"
          onClick={onToggleExpand}
          title="Clique para expandir/recolher"
        >
          {/* Placeholder para arte do item */}
          <div className="ma-item-icon" />
          
          <div className="ma-item-info">
            <div className="ma-item-badges">
              <span 
                className="ma-tier-badge"
                style={{ 
                  backgroundColor: qualityInfo.bg,
                  color: qualityInfo.color,
                  borderColor: qualityInfo.color,
                } as React.CSSProperties}
              >
                {tierLabel} • {qualityInfo.label}
              </span>
            </div>
            <span className="ma-item-name">{item.item.localizedName}</span>
          </div>
          
          <span className="ma-expand-icon">{isExpanded ? '▲' : '▼'}</span>
        </button>
        
        {/* Detalhes expandidos */}
        {isExpanded && (
          <div className="ma-item-expanded">
            <div className="ma-expanded-detail">
              <span className="ma-expanded-label">ID Único:</span>
              <span className="ma-expanded-value">{item.item.uniqueName}</span>
            </div>
            <div className="ma-expanded-detail">
              <span className="ma-expanded-label">Categoria:</span>
              <span className="ma-expanded-value">{item.item.category}</span>
            </div>
            {item.opportunity && (
              <div className="ma-expanded-detail ma-opportunity-detail">
                <span className="ma-expanded-label">Oportunidade:</span>
                <span className="ma-expanded-value opportunity">
                  Comprar em {item.opportunity.buyCity} por {formatPrice(item.opportunity.buyPrice)} 
                  → Vender em {item.opportunity.sellCity} por {formatPrice(item.opportunity.sellPrice)}
                  = <strong>{formatPrice(item.opportunity.profit)} ({item.opportunity.profitPercent.toFixed(1)}%)</strong>
                </span>
              </div>
            )}
          </div>
        )}
      </div>
      
      {/* Coluna 2: MAIOR PEDIDO VENDA */}
      <div className="ma-cell ma-cell-price">
        <PriceColumn
          data={item.highestSellOrder}
          label="MAIOR PEDIDO VENDA"
          priceColor="#EF4444"
        />
      </div>
      
      {/* Coluna 3: MENOR PEDIDO VENDA */}
      <div className="ma-cell ma-cell-price">
        <PriceColumn
          data={item.lowestSellOrder}
          label="MENOR PEDIDO VENDA"
          priceColor="#22C55E"
        />
      </div>
      
      {/* Coluna 4: MAIOR PEDIDO COMPRA */}
      <div className="ma-cell ma-cell-price">
        <PriceColumn
          data={item.highestBuyOrder}
          label="MAIOR PEDIDO COMPRA"
          priceColor="#06B6D4"
        />
      </div>
      
      {/* Coluna 5: MENOR PEDIDO COMPRA */}
      <div className="ma-cell ma-cell-price">
        <PriceColumn
          data={item.lowestBuyOrder}
          label="MENOR PEDIDO COMPRA"
          priceColor="#10B981"
        />
      </div>
    </div>
  );
}

function PriceColumn({ 
  data, 
  label, 
  priceColor,
}: { 
  data: AggregatedItemPrices['highestSellOrder'];
  label: string;
  priceColor: string;
}) {
  if (!data) {
    return (
      <div className="ma-price-column ma-price-empty">
        <span className="ma-price-label">{label}</span>
        <div className="ma-price-main">
          <span className="ma-price-city">—</span>
          <span className="ma-price-value">—</span>
        </div>
        <div className="ma-price-details">
          <span>avg: —</span>
          <span>QTD: —</span>
        </div>
      </div>
    );
  }
  
  const locationLabel = LOCATION_LABELS[data.location] || data.location;
  const locationColor = LOCATION_COLORS[data.location] || '#9CA3AF';
  
  return (
    <div className="ma-price-column" style={{ '--price-color': priceColor } as React.CSSProperties}>
      <span className="ma-price-label">{label}</span>
      
      <div className="ma-price-main">
        <span 
          className="ma-price-city" 
          style={{ color: locationColor } as React.CSSProperties}
        >
          {locationLabel}
        </span>
        <span className="ma-price-value" style={{ color: priceColor } as React.CSSProperties}>
          {formatPrice(data.price)}
        </span>
      </div>
      
      <div className="ma-price-meta">
        <span className="ma-price-age">{formatPriceAge(data.ageMinutes)}</span>
      </div>
      
      <div className="ma-price-details">
        {data.avgPrice !== undefined && (
          <span>avg: {formatPriceExact(data.avgPrice)}</span>
        )}
        {data.quantity !== undefined && (
          <span>QTD: {data.quantity.toLocaleString('pt-BR')}</span>
        )}
      </div>
    </div>
  );
}

// Helper para formatPriceAge usando ageMinutes
function formatPriceAge(minutes: number): string {
  if (!isFinite(minutes)) return '—';
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${minutes}m atrás`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h atrás`;
  const days = Math.floor(hours / 24);
  return `${days}d atrás`;
}