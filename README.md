<<<<<<< HEAD
# albion-market-analyzer
=======
# Albion Market Analyzer

> **Ferramenta 100% gratuita e open source para análise de mercado do Albion Online**  
> Flipping entre Cidades Reais e Black Market • Comparação de preços • Cálculo de ROI • Sem VIP, sem login, sem paywall

![Albion Market Analyzer](public/og-image.svg)

## ✨ Funcionalidades

### 🎯 Análise de Flipping (Cidades Reais → Black Market)
- Compara o **menor preço de compra** (`sell_price_min`) nas 5 Cidades Reais contra o **Black Market**
- Mostra **Vender Agora** (`buy_price_max` do BM) vs **Esperar/Ordem** (`sell_price_min` do BM)
- Calcula **lucro líquido** e **ROI %** com taxa de **4% (Premium)** e **8% (Sem Premium)**

### 🔍 Filtros Avançados
- Busca por nome, tier (ex: `T4.1`), código do item
- Filtro por lucro mínimo (0, 100k+, 500k+, 1M+, 5M+, 10M+)
- Filtro por idade dos preços (≤1min, ≤15min, ≤1h, ≤2h, todos)
- Filtro por taxa (4% ou 8%), cenário de venda, cidade de compra, qualidade
- Ordenação clicável em **todas as colunas**

### 🌍 Multi-Servidor
- **Americas** (`west.albion-online-data.com`) 🇺🇸
- **Europe** (`europe.albion-online-data.com`) 🇪🇺
- **Asia** (`east.albion-online-data.com`) 🇯🇵

### 🎨 Interface Otimizada
- **Dark mode** nativo, limpo e rápido
- Indicadores visuais de frescor dos preços (🟢 fresco → 🔴 antigo)
- Destaque para oportunidades de alto lucro
- Responsivo: funciona no monitor ultrawide e no celular
- Pensado para consulta rápida **enquanto joga** (alt+tab friendly)

### 📦 Dados Completos
- Catálogo de itens com nomes em **PT-BR**
- Tier, encantamento (0-3), qualidade (1-5)
- Idade exata de cada cotação (minutos/horas/dias)
- Tratamento gracioso para itens sem liquidez ou preços desatualizados

---

## 🚀 Instalação e Execução

### Pré-requisitos
- **Node.js 18+** (recomendado 20+)
- **npm** ou **pnpm** ou **yarn**

### Passos

```bash
# 1. Clone ou baixe o projeto
cd albion-market-analyzer

# 2. Instale as dependências
npm install

# 3. Inicie o servidor de desenvolvimento
npm run dev
```

A aplicação estará disponível em **http://localhost:5173** (ou porta indicada no terminal).

### Build para Produção

```bash
# Gera build otimizado na pasta dist/
npm run build

# Preview do build de produção
npm run preview
```

### Deploy Estático
O build gera arquivos estáticos na pasta `dist/` que podem ser hospedados em:
- **Vercel** / **Netlify** / **Cloudflare Pages** (recomendado)
- GitHub Pages
- Qualquer servidor web estático (Nginx, Apache, Caddy)

---

## 🏗️ Arquitetura do Projeto

```
albion-market-analyzer/
├── public/                 # Assets estáticos
│   ├── favicon.svg
│   └── og-image.svg
├── src/
│   ├── components/         # Componentes React
│   │   ├── Header.tsx      # Cabeçalho com seletor de servidor
│   │   ├── FilterBar.tsx   # Barra de filtros e busca
│   │   ├── OpportunityTable.tsx  # Tabela principal de oportunidades
│   │   └── Footer.tsx      # Rodapé com links e legenda
│   ├── hooks/
│   │   └── useMarketData.ts    # Hook principal: estado + lógica de dados
│   ├── services/
│   │   └── api.ts          # Integração com API AODP + cálculos
│   ├── types/
│   │   └── index.ts        # TypeScript types centrais
│   ├── utils/
│   │   └── formatters.ts   # Formatação de números, moedas, cores
│   ├── styles/
│   │   └── main.css        # Estilos globais (CSS custom properties)
│   ├── App.tsx             # Componente raiz
│   └── main.tsx            # Entry point
├── index.html              # HTML template
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

---

## 🔧 Tecnologias

| Categoria | Tecnologia |
|-----------|------------|
| Framework | **React 18** + **TypeScript** |
| Build | **Vite 5** |
| HTTP Client | **Axios** |
| Datas | **date-fns** |
| Estilos | **CSS Vanilla** (Custom Properties, Grid, Flexbox) |
| API | **Albion Online Data Project (AODP)** |

---

## 📡 API - Albion Online Data Project

A aplicação consome a API pública do [AODP](https://west.albion-online-data.com):

- **Preços**: `GET /api/v2/stats/prices?items=...&locations=...&qualities=...`
- **Catálogo**: `GET /api/v2/items`

> **Nota**: A API tem rate limiting. A aplicação faz batching automático (chunks de 100 itens) e delays entre requests para ser respeitosa.

### Endpoints por Região
| Região | Base URL |
|--------|----------|
| Americas | `https://west.albion-online-data.com` |
| Europe | `https://europe.albion-online-data.com` |
| Asia | `https://east.albion-online-data.com` |

---

## 💡 Como Usar

1. **Selecione o servidor** (Americas/Europe/Asia) no topo
2. **Aguarde o carregamento** do catálogo e preços (indicador 🔄)
3. **Use os filtros** para refinar:
   - Digite parte do nome do item na busca
   - Ajuste "Lucro Mín." para filtrar oportunidades pequenas
   - "Idade Máx. Preço" garante dados frescos
   - "Taxa" alterna entre 4% (Premium) e 8% (Sem Premium)
   - "Cenário" escolhe entre vender agora ou colocar ordem
4. **Clique nos cabeçalhos da tabela** para ordenar
5. **Atualize** com o botão 🔄 quando quiser preços frescos

### Interpretação das Cores de Idade
| Cor | Significado |
|-----|-------------|
| 🟢 Verde | ≤ 5 min (muito fresco) |
| 🟢 Verde-claro | ≤ 15 min (fresco) |
| 🟡 Amarelo | ≤ 1 hora (ok) |
| 🟠 Laranja | ≤ 2 horas (antigo) |
| 🔴 Vermelho | > 2 horas (muito antigo) |
| ⚪ Cinza | Sem dados |

### Lucro / ROI - Classes Visuais
| Classe | Lucro | ROI |
|--------|-------|-----|
| 🟡 **Huge** | ≥ 1M | ≥ 50% |
| 🟢 **High** | ≥ 500k | ≥ 20% |
| 🟢 **Medium** | ≥ 100k | ≥ 10% |
| 🔵 **Low** | > 0 | > 0% |
| ⚪ **Negative** | ≤ 0 | ≤ 0% |

---

## 🛠️ Desenvolvimento

### Scripts Disponíveis

```bash
npm run dev      # Servidor dev com HMR
npm run build    # Build de produção (TypeScript + Vite)
npm run preview  # Preview do build
npm run lint     # ESLint (se configurado)
```

### Estrutura de Dados Principal

```typescript
// Oportunidade de flipping
interface FlipOpportunity {
  item: ParsedItemInfo;           // Item com nome PT-BR, tier, enchant, quality
  buyCity: RoyalCity;             // Melhor cidade real para comprar
  buyPrice: number;               // Preço de compra (sell_price_min)
  buyPriceAge: number;            // Idade em minutos
  sellPriceNow: number;           // BM buy_price_max (vender agora)
  sellPriceNowAge: number;
  sellPriceOrder: number;         // BM sell_price_min (ordem de venda)
  sellPriceOrderAge: number;
  profitNow: number;              // Lucro líquido (vender agora)
  profitNowPct: number;           // ROI % (vender agora)
  profitOrder: number;            // Lucro líquido (ordem)
  profitOrderPct: number;         // ROI % (ordem)
  // ... versões sem premium (taxa 8%)
}
```

---

## ⚠️ Limitações Conhecidas

1. **Rate Limit da API**: Em servidores muito populosos, pode haver delay ou erro 429. A aplicação trata com retry e continua funcionando com dados parciais.

2. **Itens sem Liquidez**: Itens muito nichados podem não ter preço recente em todas as cidades. Eles aparecem com idade "—" e são ordenados por último.

3. **Preços do Black Market**: O BM só mostra `buy_price_max` (ordens de compra existentes) e `sell_price_min` (ordens de venda existentes). Não há histórico de transações reais.

4. **Catálogo Inicial**: O primeiro carregamento baixa ~3000+ itens. Em conexões lentas pode levar 10-30s.

---

## 🤝 Contribuição

Contribuições são bem-vindas! 

1. Fork o projeto
2. Crie uma branch: `git checkout -b feature/nova-funcionalidade`
3. Commit: `git commit -m 'feat: adiciona nova funcionalidade'`
4. Push: `git push origin feature/nova-funcionalidade`
5. Abra um Pull Request

### Ideias para Contribuir
- [ ] Gráficos de histórico de preços (chart.js / recharts)
- [ ] Alertas de oportunidade (webhook Discord, notificação browser)
- [ ] Modo "Crafting Profit" (matérias-primas → item final)
- [ ] Export CSV/JSON das oportunidades
- [ ] PWA (instalável, offline-first com cache)
- [ ] Tradução para EN/ES/DE/FR/RU/PT/CN/JP/KR

---

## 📄 Licença

**MIT License** - Use, modifique, distribua livremente.

```
MIT License

Copyright (c) 2024 Albion Market Analyzer Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 🙏 Créditos

- **Albion Online Data Project** - API pública de dados de mercado
- **Sandbox Interactive GmbH** - Criadores do Albion Online
- Comunidade Albion PT-BR - Feedback e sugestões

---

## 📞 Suporte

- **Issues**: [GitHub Issues](https://github.com/seu-usuario/albion-market-analyzer/issues)
- **Discord Albion PT-BR**: #ferramentas-e-sites
- **Reddit**: r/albiononline

---

> **Feito por jogadores, para jogadores.**  
> *Boas flips e que a prata seja sempre a seu favor!* ⚔️💰
>>>>>>> b9ecdd5 (Unified Albion Market Analyzer)
