/**
 * Rodapé com informações e links úteis
 */

export function Footer() {
  return (
    <footer className="app-footer">
      <div className="footer-content">
        <div className="footer-section">
          <h4>Albion Market Analyzer</h4>
          <p>Ferramenta 100% gratuita e open source para análise de mercado do Albion Online.</p>
          <p className="no-vip-badge">✨ Sem VIP • Sem Login • Sem Paywall • Todos os recursos liberados</p>
        </div>
        
        <div className="footer-section">
          <h4>Dados</h4>
          <ul>
            <li><a href="https://west.albion-online-data.com" target="_blank" rel="noopener noreferrer">Albion Online Data Project (Americas)</a></li>
            <li><a href="https://europe.albion-online-data.com" target="_blank" rel="noopener noreferrer">Albion Online Data Project (Europe)</a></li>
            <li><a href="https://east.albion-online-data.com" target="_blank" rel="noopener noreferrer">Albion Online Data Project (Asia)</a></li>
          </ul>
        </div>
        
        <div className="footer-section">
          <h4>Cálculos</h4>
          <ul>
            <li>Taxa Premium: 4% (com Premium ativo)</li>
            <li>Taxa Standard: 8% (sem Premium)</li>
            <li>Lucro = Venda - Taxa - Compra</li>
            <li>ROI = Lucro / Compra × 100</li>
          </ul>
        </div>
        
        <div className="footer-section">
          <h4>Legenda de Idade dos Preços</h4>
          <div className="age-legend">
            <span className="age-item fresh">🟢 ≤ 5 min</span>
            <span className="age-item recent">🟢 ≤ 15 min</span>
            <span className="age-item ok">🟡 ≤ 1 hora</span>
            <span className="age-item old">🟠 ≤ 2 horas</span>
            <span className="age-item stale">🔴 mais de 2 horas</span>
          </div>
        </div>
      </div>
      
      <div className="footer-bottom">
        <p>Não afiliado à Sandbox Interactive GmbH. Albion Online é marca registrada da Sandbox Interactive GmbH.</p>
      </div>
    </footer>
  );
}