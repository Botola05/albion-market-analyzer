/**
 * Header Principal do Comparador de Mercado
 */

interface HeaderProps {
  status: 'CALCULANDO OFERTA' | 'ATUALIZADO' | 'ERRO';
  onRefresh: () => void;
  isLoading: boolean;
  lastUpdate: number | null;
}

export function Header({ status, onRefresh, isLoading, lastUpdate }: HeaderProps) {
  const formatTime = (timestamp: number | null) => {
    if (!timestamp) return '—';
    const diff = Date.now() - timestamp;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'agora';
    if (mins < 60) return `${mins}m atrás`;
    const hours = Math.floor(mins / 60);
    return `${hours}h atrás`;
  };

  return (
    <header className="ma-header">
      <div className="ma-header-left">
        <div className="ma-logo">
          <span className="ma-logo-icon">⚔️</span>
          <span className="ma-logo-text">Albion Market Analytics</span>
        </div>
        <span className={`ma-status-pill ${status === 'CALCULANDO OFERTA' ? 'calculating' : status === 'ATUALIZADO' ? 'updated' : 'error'}`}>
          {status}
        </span>
      </div>
      
      <div className="ma-header-center">
        <span className="ma-last-update">
          Última atualização: {formatTime(lastUpdate)}
        </span>
      </div>
      
      <div className="ma-header-right">
        <button 
          onClick={onRefresh} 
          disabled={isLoading}
          className="ma-refresh-btn"
          title="Atualizar dados do mercado"
        >
          <span className={`ma-refresh-icon ${isLoading ? 'spinning' : ''}`}>🔄</span>
          <span>Atualizar</span>
        </button>
        <div className="ma-user-avatar" title="Usuário">
          <span>👤</span>
        </div>
      </div>
    </header>
  );
}