/**
 * Cabeçalho da aplicação com seleção de servidor e título
 */

import { SERVERS, type ServerRegion } from '../types';
import { formatRelativeTime } from '../utils/formatters';

interface HeaderProps {
  server: ServerRegion;
  onServerChange: (server: ServerRegion) => void;
  isLoading: boolean;
  isLoadingPrices: boolean;
  lastUpdate: number | null;
  error: string | null;
  onRefresh: () => void;
}

export function Header({
  server,
  onServerChange,
  isLoading,
  isLoadingPrices,
  lastUpdate,
  error,
  onRefresh,
}: HeaderProps) {
  return (
    <header className="app-header">
      <div className="header-left">
        <div className="logo">
          <span className="logo-icon">⚔️</span>
          <span className="logo-text">Albion Market Analyzer</span>
        </div>
        <span className="subtitle">Flipping & Análise de Vendas — 100% Gratuito</span>
      </div>
      
      <div className="header-center">
        <div className="server-selector">
          <label htmlFor="server-select" className="sr-only">Selecionar Servidor</label>
          <select
            id="server-select"
            value={server}
            onChange={e => onServerChange(e.target.value as ServerRegion)}
            disabled={isLoading || isLoadingPrices}
            className="server-select"
          >
            {SERVERS.map(s => (
              <option key={s.id} value={s.id}>
                {s.flag} {s.name}
              </option>
            ))}
          </select>
        </div>
        
        <div className="status-indicators">
          {isLoading && <span className="status-badge loading">🔄 Carregando catálogo...</span>}
          {isLoadingPrices && !isLoading && <span className="status-badge loading">🔄 Atualizando preços...</span>}
          {lastUpdate && !isLoading && !isLoadingPrices && (
            <span className="status-badge updated">
              ✓ Atualizado {formatRelativeTime(lastUpdate)}
            </span>
          )}
          {error && (
            <span className="status-badge error" title={error}>
              ⚠ Erro: {error.length > 50 ? error.slice(0, 50) + '…' : error}
            </span>
          )}
        </div>
      </div>
      
      <div className="header-right">
        <button
          onClick={onRefresh}
          disabled={isLoading || isLoadingPrices}
          className="btn-refresh"
          title="Atualizar preços (mantém filtros)"
        >
          <span className={`refresh-icon ${isLoadingPrices ? 'spinning' : ''}`}>🔄</span>
          <span>Atualizar</span>
        </button>
      </div>
    </header>
  );
}