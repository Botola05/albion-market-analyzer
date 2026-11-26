/**
 * Tabela principal de oportunidades de flipping
 */

import { 
  type FlipOpportunity, 
  type SortField, 
  CITY_INFO, 
  QUALITY_LABELS, 
  type ItemQuality 
} from '../types';
import { 
  formatSilver, 
  formatPercent, 
  formatTierEnchantment, 
  getProfitClass, 
  getProfitPctClass,
  getTierColor,
  formatPriceAge,
  getPriceAgeColor,
} from '../utils/formatters';

interface OpportunityTableProps {
  opportunities: FlipOpportunity[];
  filters: {
    sellScenario: 'now' | 'order';
    taxRate: number;
    sortBy: SortField;
    sortOrder: 'asc' | 'desc';
  };
  onSort: (field: SortField) => void;
}

function SortableHeader({ 
  field, 
  label, 
  currentSort, 
  currentOrder, 
  onSort 
}: { 
  field: SortField; 
  label: string; 
  currentSort: SortField; 
  currentOrder: 'asc' | 'desc'; 
  onSort: (field: SortField) => void; 
}) {
  const isActive = currentSort === field;
  const icon = isActive ? (currentOrder === 'asc' ? '▲' : '▼') : '⇅';
  
  return (
    <th onClick={() => onSort(field)} className={`sortable ${isActive ? 'active' : ''}`}>
      <span>{label}</span>
      <span className="sort-icon">{icon}</span>
    </th>
  );
}

function QualityBadge({ quality }: { quality: ItemQuality }) {
  const info = QUALITY_LABELS[quality];
  return (
    <span 
      className="quality-badge" 
      style={{ backgroundColor: info.color + '20', borderColor: info.color, color: info.color }}
      title={info.label}
    >
      {info.shortLabel}
    </span>
  );
}

function PriceAgeCell({ minutes }: { minutes: number }) {
  if (!isFinite(minutes)) return <td className="price-age no-data">—</td>;
  
  const color = getPriceAgeColor(minutes);
  const text = formatPriceAge(minutes);
  
  return (
    <td className="price-age" style={{ color }}>
      <span className="age-dot" style={{ backgroundColor: color }}></span>
      {text}
    </td>
  );
}

function ProfitCell({ 
  profit, 
  profitPct, 
  isSelectedScenario 
}: { 
  profit: number; 
  profitPct: number; 
  isSelectedScenario: boolean; 
}) {
  if (!isFinite(profit) || !isFinite(profitPct)) {
    return <td className="profit-cell no-data">—</td>;
  }
  
  const profitClass = getProfitClass(profit);
  const pctClass = getProfitPctClass(profitPct);
  
  return (
    <td className={`profit-cell ${isSelectedScenario ? 'highlight' : ''}`}>
      <div className="profit-values">
        <span className={`profit-amount ${profitClass}`}>{profit >= 0 ? '+' : ''}{formatSilver(profit)}</span>
        <span className={`profit-pct ${pctClass}`}>{formatPercent(profitPct)}</span>
      </div>
    </td>
  );
}

export function OpportunityTable({ opportunities, filters, onSort }: OpportunityTableProps) {
  const { sellScenario, sortBy, sortOrder } = filters;
  const isNowScenario = sellScenario === 'now';
  
  if (opportunities.length === 0) {
    return (
      <div className="table-empty">
        <div className="empty-icon">📊</div>
        <p>Nenhuma oportunidade encontrada com os filtros atuais</p>
        <span className="empty-hint">Tente ajustar os filtros ou aguarde a atualização de preços</span>
      </div>
    );
  }
  
  return (
    <div className="table-wrapper">
      <table className="opportunity-table">
        <thead>
          <tr>
            <SortableHeader field="itemName" label="Item" currentSort={sortBy} currentOrder={sortOrder} onSort={onSort} />
            <SortableHeader field="tier" label="Tier" currentSort={sortBy} currentOrder={sortOrder} onSort={onSort} />
            <SortableHeader field="buyPrice" label="Compra (Cidade Real)" currentSort={sortBy} currentOrder={sortOrder} onSort={onSort} />
            <SortableHeader field="buyPriceAge" label="Idade" currentSort={sortBy} currentOrder={sortOrder} onSort={onSort} />
            <th className="city-col">Cidade</th>
            <SortableHeader field="sellPriceNow" label="Vender Agora (BM buy)" currentSort={sortBy} currentOrder={sortOrder} onSort={onSort} />
            <SortableHeader field="sellPriceNowAge" label="Idade" currentSort={sortBy} currentOrder={sortOrder} onSort={onSort} />
            <SortableHeader field="sellPriceOrder" label="Ordem Venda (BM sell)" currentSort={sortBy} currentOrder={sortOrder} onSort={onSort} />
            <SortableHeader field="sellPriceOrderAge" label="Idade" currentSort={sortBy} currentOrder={sortOrder} onSort={onSort} />
            <SortableHeader field="profitNow" label="Lucro Agora" currentSort={sortBy} currentOrder={sortOrder} onSort={onSort} />
            <SortableHeader field="profitOrder" label="Lucro Ordem" currentSort={sortBy} currentOrder={sortOrder} onSort={onSort} />
          </tr>
        </thead>
        <tbody>
          {opportunities.map((op, index) => (
            <tr key={`${op.item.uniqueName}-${op.buyCity}`} className={index % 2 === 0 ? 'even' : 'odd'}>
              {/* Item */}
              <td className="item-cell">
                <div className="item-info">
                  <span 
                    className="item-tier" 
                    style={{ color: getTierColor(op.item.tier) }}
                  >
                    {formatTierEnchantment(op.item.tier, op.item.enchantment)}
                  </span>
                  <span className="item-name">{op.item.localizedName}</span>
                  <QualityBadge quality={op.item.quality} />
                </div>
              </td>
              
              {/* Tier (coluna separada para sort) */}
              <td className="tier-cell">
                <span style={{ color: getTierColor(op.item.tier) }}>
                  {formatTierEnchantment(op.item.tier, op.item.enchantment)}
                </span>
              </td>
              
              {/* Preço de compra */}
              <td className="price-cell buy-price">
                {formatSilver(op.buyPrice)}
              </td>
              
              {/* Idade preço compra */}
              <PriceAgeCell minutes={op.buyPriceAge} />
              
              {/* Cidade de compra */}
              <td className="city-cell">
                <span className="city-badge" style={{ borderColor: CITY_INFO[op.buyCity].color || '#6b7280' }}>
                  {CITY_INFO[op.buyCity].emoji} {op.buyCity}
                </span>
              </td>
              
              {/* Vender Agora (BM buy_price_max) */}
              <td className="price-cell sell-price now">
                {formatSilver(op.sellPriceNow)}
              </td>
              
              {/* Idade vender agora */}
              <PriceAgeCell minutes={op.sellPriceNowAge} />
              
              {/* Ordem de Venda (BM sell_price_min) */}
              <td className="price-cell sell-price order">
                {formatSilver(op.sellPriceOrder)}
              </td>
              
              {/* Idade ordem venda */}
              <PriceAgeCell minutes={op.sellPriceOrderAge} />
              
              {/* Lucro Agora */}
              <td className="profit-cell-wrapper">
                <ProfitCell 
                  profit={isNowScenario ? op.profitNow : op.profitNowNoPremium} 
                  profitPct={isNowScenario ? op.profitNowPct : op.profitNowPctNoPremium} 
                  isSelectedScenario={isNowScenario}
                />
              </td>
              
              {/* Lucro Ordem */}
              <td className="profit-cell-wrapper">
                <ProfitCell 
                  profit={isNowScenario ? op.profitOrder : op.profitOrderNoPremium} 
                  profitPct={isNowScenario ? op.profitOrderPct : op.profitOrderPctNoPremium} 
                  isSelectedScenario={!isNowScenario}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}