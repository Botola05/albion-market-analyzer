/**
 * Ticker/Carrossel de Atualizações do Black Market em Tempo Real
 */

import { useEffect, useRef, useState } from 'react';
import type { TickerItem } from '../../../types/market-analytics';
import { formatPrice } from '../utils';

interface TickerProps {
  items: TickerItem[];
  onItemClick: (item: TickerItem) => void;
  highlightedItemId: string | null;
  setHighlightedItemId: (id: string | null) => void;
}

export function Ticker({ items, onItemClick, highlightedItemId, setHighlightedItemId }: TickerProps) {
  const [position, setPosition] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  
  // Auto-scroll animation
  useEffect(() => {
    if (isPaused || items.length === 0) return;
    
    const track = trackRef.current;
    if (!track) return;
    
    const itemWidth = 320; // largura aproximada do card + gap
    const totalWidth = items.length * itemWidth;
    
    let animationId: number;
    let lastTime = 0;
    const speed = 0.5; // pixels por frame
    
    const animate = (time: number) => {
      if (lastTime === 0) lastTime = time;
      const delta = time - lastTime;
      lastTime = time;
      
      setPosition(prev => {
        const newPos = prev + speed * delta;
        // Reset quando chegar ao fim
        if (newPos >= totalWidth) {
          return newPos - totalWidth;
        }
        return newPos;
      });
      
      animationId = requestAnimationFrame(animate);
    };
    
    animationId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationId);
  }, [isPaused, items.length]);
  
  // Aplicar transform no track
  useEffect(() => {
    const track = trackRef.current;
    if (track) {
      track.style.transform = `translateX(-${position}px)`;
    }
  }, [position]);
  
  if (items.length === 0) {
    return (
      <div className="ma-ticker-empty">
        <span>Nenhuma atualização do Black Market no momento</span>
      </div>
    );
  }
  
  return (
    <div 
      className="ma-ticker"
      ref={containerRef}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      <div className="ma-ticker-label">
        ATUALIZAÇÕES DO BLACK MARKET (EM TEMPO REAL)
      </div>
      
      <div className="ma-ticker-track" ref={trackRef}>
        {/* Renderizar items duplicados para loop infinito suave */}
        {[...items, ...items].map((item, index) => (
          <TickerCard
            key={`${item.item.uniqueName}-${index}`}
            item={item}
            isHighlighted={item.isTopOpportunity && highlightedItemId === item.item.uniqueName}
            onClick={() => {
              onItemClick(item);
              setHighlightedItemId(item.item.uniqueName);
            }}
          />
        ))}
      </div>
      
      {/* Gradientes nas bordas para efeito de fade */}
      <div className="ma-ticker-fade ma-ticker-fade-left" />
      <div className="ma-ticker-fade ma-ticker-fade-right" />
    </div>
  );
}

function TickerCard({ item, isHighlighted, onClick }: { 
  item: TickerItem; 
  isHighlighted: boolean;
  onClick: () => void;
}) {
  const tierLabel = item.item.enchantment > 0 
    ? `T${item.item.tier}.${item.item.enchantment}` 
    : `T${item.item.tier}`;
  
  return (
    <button 
      className={`ma-ticker-card ${isHighlighted ? 'top-opportunity' : ''}`}
      onClick={onClick}
      title={`Clique para filtrar: ${item.item.localizedName}`}
    >
      {/* Placeholder para arte do item */}
      <div className="ma-ticker-item-icon" />
      
      <div className="ma-ticker-item-info">
        <div className="ma-ticker-item-name">
          <span className="ma-ticker-tier-badge">{tierLabel}</span>
          <span className="ma-ticker-item-title">{item.item.localizedName}</span>
          {item.trend === 'up' && <span className="ma-ticker-trend-up">↑</span>}
        </div>
        
        {isHighlighted && (
          <div className="ma-ticker-highlight">
            <span className="ma-ticker-highlight-label">MAIS ACESSÍVEL / MAIOR VALOR</span>
            <span className="ma-ticker-bm-price">
              BLACK MARKET: {formatPrice(item.blackMarketPrice)}
            </span>
          </div>
        )}
      </div>
    </button>
  );
}