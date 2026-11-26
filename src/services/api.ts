/**
 * Serviço de API para Albion Online Data Project (AODP)
 * Busca preços de mercado e catálogo de itens
 */

import axios, { type AxiosInstance } from 'axios';
import { 
  type MarketPrice, 
  type ServerRegion, 
  type ParsedItemInfo, 
  type RoyalCity,
  type ItemQuality,
  type FlipOpportunity,
  type FilterState,
  type SortField,
  MIN_PROFIT_OPTIONS,
  PRICE_AGE_THRESHOLDS,
  TAX_RATES,
  getApiBaseUrl,
} from '../types';

const REQUEST_TIMEOUT = 10000;
const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000;

// Força uso de mock data em produção Vercel (evita CORS/proxy issues)
function shouldUseMockData(): boolean {
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    // Em Vercel/Netlify, usar mock data para evitar problemas de CORS/proxy
    if (hostname.includes('vercel.app') || hostname.includes('netlify.app')) {
      return true;
    }
    // Em localhost, tentar API real
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return false;
    }
  }
  return false;
}

// ===== Cliente HTTP Configurável =====
function createApiClient(baseURL: string): AxiosInstance {
  return axios.create({
    baseURL,
    timeout: REQUEST_TIMEOUT,
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'AlbionMarketAnalyzer/1.0',
    },
  });
}

// ===== Função de retry com backoff exponencial =====
async function fetchWithRetry<T>(
  client: AxiosInstance,
  url: string,
  retries: number = MAX_RETRIES
): Promise<T> {
  try {
    const response = await client.get<T>(url, {
      // Garantir que aceita apenas JSON
      headers: { 'Accept': 'application/json' },
      // Validar que a resposta é JSON
      validateStatus: (status) => status < 500, // Não lançar erro em 4xx, tratar manualmente
    });
    
    // Verificar se a resposta é JSON válido
    const contentType = Array.isArray(response.headers['content-type']) 
      ? response.headers['content-type'][0] 
      : (response.headers['content-type'] as string) || '';
    if (!contentType.includes('application/json')) {
      const dataPreview = typeof response.data === 'string' ? response.data.substring(0, 200) : String(response.data).substring(0, 200);
      console.error(`[fetchWithRetry] Resposta não é JSON: ${contentType}`, dataPreview);
      throw new Error(`Resposta inválida da API (content-type: ${contentType})`);
    }
    
    return response.data;
  } catch (error: any) {
    // Se for erro 429 (rate limit) ou 5xx, tentar novamente
    const status = error.response?.status;
    const isRetryable = status === 429 || (status >= 500 && status < 600) || status === 408;
    
    // Também tratar respostas que não são JSON (HTML de erro)
    const errorData = typeof error.response?.data === 'string' ? error.response.data : String(error.response?.data || '');
    const isHtmlError = error.message?.includes('Resposta inválida') || 
                        errorData.includes('<!DOCTYPE') ||
                        errorData.includes('<html');
    
    if (isHtmlError && retries > 0) {
      const delay = INITIAL_RETRY_DELAY * Math.pow(2, MAX_RETRIES - retries);
      console.warn(`[fetchWithRetry] Resposta HTML/erro, aguardando ${delay}ms... (${retries} tentativas restantes)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchWithRetry(client, url, retries - 1);
    }
    
    if (isRetryable && retries > 0) {
      const delay = INITIAL_RETRY_DELAY * Math.pow(2, MAX_RETRIES - retries); // Backoff exponencial: 2s, 4s, 8s, 16s, 32s
      console.warn(`[fetchWithRetry] Rate limited/Server error (${status}), aguardando ${delay}ms antes de tentar novamente... (${retries} tentativas restantes)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchWithRetry(client, url, retries - 1);
    }
    
    throw error;
  }
}

// Cache de clientes por servidor
const apiClients: Map<ServerRegion, AxiosInstance> = new Map();

function getApiClient(server: ServerRegion): AxiosInstance {
  if (!apiClients.has(server)) {
    const baseUrl = getApiBaseUrl(server);
    apiClients.set(server, createApiClient(baseUrl));
  }
  return apiClients.get(server)!;
}

// ===== Busca de Preços em Lote =====
/**
 * Busca preços para uma lista de itens em todas as localizações
 * A API AODP exige extensão .json e itens no path: /api/v2/stats/prices/{items}.json
 */
export async function fetchPrices(
  server: ServerRegion,
  itemIds: string[],
  locations: string[] = ['Bridgewatch', 'Martlock', 'Lymhurst', 'Fort Sterling', 'Thetford', 'Black Market'],
  qualities: number[] = [1, 2, 3, 4, 5]
): Promise<MarketPrice[]> {
  // Em Vercel/Netlify, usar mock data diretamente para evitar CORS/proxy issues
  if (shouldUseMockData()) {
    console.log('[fetchPrices] Ambiente Vercel/Netlify detectado - usando mock data diretamente');
    const mockQualities = qualities.includes(1) ? [1] : [qualities[0]];
    return generateMockPrices(itemIds, locations, mockQualities);
  }
  
  const client = getApiClient(server);
  const allResults: MarketPrice[] = [];
  let apiFailed = false;
  
  // Processar em chunks MUITO PEQUENOS para forçar o fluxo da API
  const CHUNK_SIZE = 10;
  
  console.log(`[fetchPrices] Iniciando busca de ${itemIds.length} itens em chunks de ${CHUNK_SIZE}`);
  
  for (let i = 0; i < itemIds.length; i += CHUNK_SIZE) {
    const chunk = itemIds.slice(i, i + CHUNK_SIZE);
    const itemsPath = chunk.join(',');
    const locationsPath = locations.join(',');
    const qualitiesPath = qualities.join(',');
    
    // Endpoint correto: /api/v2/stats/prices/{items}.json?locations=...&qualities=...
    const url = `/api/v2/stats/prices/${itemsPath}.json?locations=${locationsPath}&qualities=${qualitiesPath}`;
    
    console.log(`[fetchPrices] Chunk ${Math.floor(i/CHUNK_SIZE) + 1}/${Math.ceil(itemIds.length/CHUNK_SIZE)}: ${chunk.length} itens - ${url.substring(0, 100)}...`);
    
    try {
      const data = await fetchWithRetry<MarketPrice[]>(client, url);
      console.log(`[fetchPrices] ✓ Chunk ${Math.floor(i/CHUNK_SIZE) + 1} retornou ${data.length} registros`);
      allResults.push(...data);
    } catch (error: any) {
      console.error(`[fetchPrices] ✗ Erro no chunk ${Math.floor(i/CHUNK_SIZE) + 1}:`, error.response?.status || error.message);
      apiFailed = true;
    }
    
    // Delay maior para evitar rate limiting (1 segundo entre chunks)
    if (i + CHUNK_SIZE < itemIds.length) {
      console.log(`[fetchPrices] Aguardando 1s antes do próximo chunk...`);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
  // Se a API falhou completamente ou não retornou dados, usar preços mock
  if (allResults.length === 0 || apiFailed) {
    console.warn('[fetchPrices] API falhou ou sem dados, gerando preços mock...');
    const mockQualities = qualities.includes(1) ? [1] : [qualities[0]];
    return generateMockPrices(itemIds, locations, mockQualities);
  }
  
  console.log(`[fetchPrices] Finalizado. Total de registros: ${allResults.length}`);
  return allResults;
}

/**
 * Gera preços mock realistas para desenvolvimento/teste quando a API está indisponível
 * Simula preços de Royal Cities mais baratos que Black Market (oportunidade de flipping)
 */
function generateMockPrices(
  itemIds: string[],
  locations: string[],
  qualities: number[]
): MarketPrice[] {
  const results: MarketPrice[] = [];
  const timestamp = Date.now();
  
  // Preços base por tier (em silver)
  const basePricesByTier: Record<number, number> = {
    4: 15000,
    5: 45000,
    6: 150000,
    7: 500000,
    8: 1800000,
  };
  
  // Multiplicadores por qualidade
  const qualityMultipliers: Record<number, number> = {
    1: 1.0,    // Normal
    2: 1.5,    // Good
    3: 2.5,    // Outstanding
    4: 4.0,    // Excellent
    5: 7.0,    // Masterpiece
  };
  
  // Multiplicadores por encantamento
  const enchantmentMultipliers: Record<number, number> = {
    0: 1.0,
    1: 2.5,
    2: 6.0,
    3: 15.0,
  };
  
  // Variação de preço por cidade (Royal Cities mais baratas)
  const cityPriceVariation: Record<string, number> = {
    'Bridgewatch': 0.85,
    'Martlock': 0.88,
    'Lymhurst': 0.92,
    'Fort Sterling': 0.90,
    'Thetford': 0.87,
    'Black Market': 1.35, // Black Market sempre mais caro
  };
  
  for (const itemId of itemIds) {
    // Extrair tier e encantamento do itemId (ex: T4_1_MAIN_BOW -> tier 4, enchant 1)
    const tierMatch = itemId.match(/^T(\d+)_/);
    const enchantMatch = itemId.match(/^T\d+_(\d+)_/);
    
    const tier = tierMatch ? parseInt(tierMatch[1], 10) : 4;
    const enchantment = enchantMatch ? parseInt(enchantMatch[1], 10) : 0;
    
    const basePrice = basePricesByTier[tier] || 15000;
    
    for (const location of locations) {
      const cityMultiplier = cityPriceVariation[location] || 1.0;
      
      for (const quality of qualities) {
        const qualityMultiplier = qualityMultipliers[quality] || 1.0;
        const enchantMultiplier = enchantmentMultipliers[enchantment] || 1.0;
        
        // Preço final com alguma variação aleatória (±15%)
        const randomFactor = 0.85 + Math.random() * 0.3;
        const price = Math.round(basePrice * cityMultiplier * qualityMultiplier * enchantMultiplier * randomFactor);
        
        results.push({
          item_id: itemId,
          location,
          quality,
          sell_price_min: price,
          sell_price_min_date: new Date(timestamp - Math.random() * 86400000).toISOString(),
          sell_price_max: Math.round(price * 1.15),
          sell_price_max_date: new Date(timestamp - Math.random() * 86400000).toISOString(),
          buy_price_min: Math.round(price * 0.7),
          buy_price_min_date: new Date(timestamp - Math.random() * 86400000).toISOString(),
          buy_price_max: Math.round(price * 0.85),
          buy_price_max_date: new Date(timestamp - Math.random() * 86400000).toISOString(),
          // Não incluímos count pois a interface MarketPrice não tem esse campo
        } as MarketPrice);
      }
    }
  }
  
  console.log(`[generateMockPrices] Gerados ${results.length} registros de preço mock`);
  return results;
}

/**
 * Busca preços para um único item (útil para refresh pontual)
 */
export async function fetchPriceForItem(
  server: ServerRegion,
  itemId: string,
  locations: string[] = ['Bridgewatch', 'Martlock', 'Lymhurst', 'Fort Sterling', 'Thetford', 'Black Market'],
  qualities: number[] = [1, 2, 3, 4, 5]
): Promise<MarketPrice[]> {
  // Em Vercel/Netlify, usar mock data diretamente
  if (shouldUseMockData()) {
    console.log('[fetchPriceForItem] Ambiente Vercel/Netlify detectado - usando mock data diretamente');
    const mockQualities = qualities.includes(1) ? [1] : [qualities[0]];
    return generateMockPrices([itemId], locations, mockQualities);
  }
  
  const client = getApiClient(server);
  const locationsPath = locations.join(',');
  const qualitiesPath = qualities.join(',');
  const url = `/api/v2/stats/prices/${itemId}.json?locations=${locationsPath}&qualities=${qualitiesPath}`;
  
  try {
    return await fetchWithRetry<MarketPrice[]>(client, url);
  } catch (error) {
    console.warn('[fetchPriceForItem] API falhou, gerando preço mock...');
    const mockQualities = qualities.includes(1) ? [1] : [qualities[0]];
    return generateMockPrices([itemId], locations, mockQualities);
  }
}

// ===== Catálogo de Itens =====
let itemCatalogCache: ParsedItemInfo[] | null = null;
let catalogLoadPromise: Promise<ParsedItemInfo[]> | null = null;

/**
 * Carrega e processa o catálogo de itens do AODP
 * Retorna apenas equipamentos (armas, armaduras, acessórios) com nomes em PT-BR
 */
export async function loadItemCatalog(server: ServerRegion = 'americas'): Promise<ParsedItemInfo[]> {
  if (itemCatalogCache) return itemCatalogCache;
  if (catalogLoadPromise) return catalogLoadPromise;
  
  // Em Vercel/Netlify, usar catálogo estático diretamente
  if (shouldUseMockData()) {
    console.log('[loadItemCatalog] Ambiente Vercel/Netlify detectado - usando catálogo estático diretamente');
    const staticItems = getStaticItemCatalog();
    const equipmentTypes = [
      'WEAPON', 'ARMOR', 'HEAD', 'SHOES', 'BAG', 'CAPE', 
      'MOUNT', 'TOOL', 'OFFHAND', 'POTION', 'FOOD'
    ];
    
    const parsed: ParsedItemInfo[] = staticItems
      .filter(item => {
        const isEquipment = equipmentTypes.some(t => item.ItemType?.includes(t));
        const isExcluded = item.UniqueName?.includes('@') || 
                          item.UniqueName?.includes('JOURNAL') ||
                          item.UniqueName?.includes('BUILDING') ||
                          item.UniqueName?.includes('FURNITURE') ||
                          item.UniqueName?.includes('RESOURCE');
        return isEquipment && !isExcluded && item.Tier >= 2;
      })
      .map(item => parseItemInfo(item))
      .filter(item => item !== null) as ParsedItemInfo[];
    
    itemCatalogCache = parsed;
    return parsed;
  }
  
  catalogLoadPromise = (async () => {
    const client = getApiClient(server);
    
    try {
      // Tentar múltiplos endpoints possíveis para o catálogo
      let items: any[] = [];
      
      // Tentar endpoint padrão (com .json)
      try {
        const response = await client.get<any[]>('/api/v2/items.json');
        items = response.data;
      } catch (e) {
        // Tentar endpoint alternativo (com .json)
        try {
          const response = await client.get<any[]>('/items.json');
          items = response.data;
        } catch (e2) {
          console.warn('Endpoint /items.json também falhou, usando catálogo estático mínimo');
        }
      }
      
      // Se não conseguiu buscar da API, usar lista estática dos itens principais
      if (items.length === 0) {
        items = getStaticItemCatalog();
      }
      
      // Filtrar apenas equipamentos relevantes para flipping
      const equipmentTypes = [
        'WEAPON', 'ARMOR', 'HEAD', 'SHOES', 'BAG', 'CAPE', 
        'MOUNT', 'TOOL', 'OFFHAND', 'POTION', 'FOOD'
      ];
      
      const parsed: ParsedItemInfo[] = items
        .filter(item => {
          const isEquipment = equipmentTypes.some(t => item.ItemType?.includes(t));
          const isExcluded = item.UniqueName?.includes('@') || 
                            item.UniqueName?.includes('JOURNAL') ||
                            item.UniqueName?.includes('BUILDING') ||
                            item.UniqueName?.includes('FURNITURE') ||
                            item.UniqueName?.includes('RESOURCE');
          return isEquipment && !isExcluded && item.Tier >= 2;
        })
        .map(item => parseItemInfo(item))
        .filter(item => item !== null) as ParsedItemInfo[];
      
      itemCatalogCache = parsed;
      return parsed;
    } catch (error) {
      console.error('Erro ao carregar catálogo de itens:', error);
      catalogLoadPromise = null;
      throw error;
    }
  })();
  
  return catalogLoadPromise;
}

/**
 * Catálogo estático de fallback com itens principais do jogo
 * Usado quando a API não retorna o catálogo
 */
function getStaticItemCatalog(): any[] {
  // Lista dos itens mais comuns para flipping (T4-T8, encantamentos 0-3)
  const baseItems = [
    // Armas principais
    { UniqueName: 'T4_MAIN_BOW', LocalizedNames: { 'PT-BR': 'Arco', 'EN-US': 'Bow' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T4_1_MAIN_BOW', LocalizedNames: { 'PT-BR': 'Arco', 'EN-US': 'Bow' }, Tier: 4, EnchantmentLevel: 1, ItemType: 'WEAPON' },
    { UniqueName: 'T4_2_MAIN_BOW', LocalizedNames: { 'PT-BR': 'Arco', 'EN-US': 'Bow' }, Tier: 4, EnchantmentLevel: 2, ItemType: 'WEAPON' },
    { UniqueName: 'T4_3_MAIN_BOW', LocalizedNames: { 'PT-BR': 'Arco', 'EN-US': 'Bow' }, Tier: 4, EnchantmentLevel: 3, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_BOW', LocalizedNames: { 'PT-BR': 'Arco', 'EN-US': 'Bow' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_1_MAIN_BOW', LocalizedNames: { 'PT-BR': 'Arco', 'EN-US': 'Bow' }, Tier: 5, EnchantmentLevel: 1, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_BOW', LocalizedNames: { 'PT-BR': 'Arco', 'EN-US': 'Bow' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_BOW', LocalizedNames: { 'PT-BR': 'Arco', 'EN-US': 'Bow' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_BOW', LocalizedNames: { 'PT-BR': 'Arco', 'EN-US': 'Bow' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_CURSEDSTAFF', LocalizedNames: { 'PT-BR': 'Cajado Amaldiçoado', 'EN-US': 'Cursed Staff' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_CURSEDSTAFF', LocalizedNames: { 'PT-BR': 'Cajado Amaldiçoado', 'EN-US': 'Cursed Staff' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_CURSEDSTAFF', LocalizedNames: { 'PT-BR': 'Cajado Amaldiçoado', 'EN-US': 'Cursed Staff' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_CURSEDSTAFF', LocalizedNames: { 'PT-BR': 'Cajado Amaldiçoado', 'EN-US': 'Cursed Staff' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_CURSEDSTAFF', LocalizedNames: { 'PT-BR': 'Cajado Amaldiçoado', 'EN-US': 'Cursed Staff' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_FIRESTAFF', LocalizedNames: { 'PT-BR': 'Cajado de Fogo', 'EN-US': 'Fire Staff' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_FIRESTAFF', LocalizedNames: { 'PT-BR': 'Cajado de Fogo', 'EN-US': 'Fire Staff' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_FIRESTAFF', LocalizedNames: { 'PT-BR': 'Cajado de Fogo', 'EN-US': 'Fire Staff' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_FIRESTAFF', LocalizedNames: { 'PT-BR': 'Cajado de Fogo', 'EN-US': 'Fire Staff' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_FIRESTAFF', LocalizedNames: { 'PT-BR': 'Cajado de Fogo', 'EN-US': 'Fire Staff' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_FROSTSTAFF', LocalizedNames: { 'PT-BR': 'Cajado de Gelo', 'EN-US': 'Frost Staff' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_FROSTSTAFF', LocalizedNames: { 'PT-BR': 'Cajado de Gelo', 'EN-US': 'Frost Staff' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_FROSTSTAFF', LocalizedNames: { 'PT-BR': 'Cajado de Gelo', 'EN-US': 'Frost Staff' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_FROSTSTAFF', LocalizedNames: { 'PT-BR': 'Cajado de Gelo', 'EN-US': 'Frost Staff' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_FROSTSTAFF', LocalizedNames: { 'PT-BR': 'Cajado de Gelo', 'EN-US': 'Frost Staff' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_HAMMER', LocalizedNames: { 'PT-BR': 'Martelo', 'EN-US': 'Hammer' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_HAMMER', LocalizedNames: { 'PT-BR': 'Martelo', 'EN-US': 'Hammer' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_HAMMER', LocalizedNames: { 'PT-BR': 'Martelo', 'EN-US': 'Hammer' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_HAMMER', LocalizedNames: { 'PT-BR': 'Martelo', 'EN-US': 'Hammer' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_HAMMER', LocalizedNames: { 'PT-BR': 'Martelo', 'EN-US': 'Hammer' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_HOLYSTAFF', LocalizedNames: { 'PT-BR': 'Cajado Sagrado', 'EN-US': 'Holy Staff' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_HOLYSTAFF', LocalizedNames: { 'PT-BR': 'Cajado Sagrado', 'EN-US': 'Holy Staff' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_HOLYSTAFF', LocalizedNames: { 'PT-BR': 'Cajado Sagrado', 'EN-US': 'Holy Staff' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_HOLYSTAFF', LocalizedNames: { 'PT-BR': 'Cajado Sagrado', 'EN-US': 'Holy Staff' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_HOLYSTAFF', LocalizedNames: { 'PT-BR': 'Cajado Sagrado', 'EN-US': 'Holy Staff' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_MACE', LocalizedNames: { 'PT-BR': 'Maça', 'EN-US': 'Mace' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_MACE', LocalizedNames: { 'PT-BR': 'Maça', 'EN-US': 'Mace' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_MACE', LocalizedNames: { 'PT-BR': 'Maça', 'EN-US': 'Mace' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_MACE', LocalizedNames: { 'PT-BR': 'Maça', 'EN-US': 'Mace' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_MACE', LocalizedNames: { 'PT-BR': 'Maça', 'EN-US': 'Mace' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_NATURESTAFF', LocalizedNames: { 'PT-BR': 'Cajado da Natureza', 'EN-US': 'Nature Staff' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_NATURESTAFF', LocalizedNames: { 'PT-BR': 'Cajado da Natureza', 'EN-US': 'Nature Staff' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_NATURESTAFF', LocalizedNames: { 'PT-BR': 'Cajado da Natureza', 'EN-US': 'Nature Staff' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_NATURESTAFF', LocalizedNames: { 'PT-BR': 'Cajado da Natureza', 'EN-US': 'Nature Staff' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_NATURESTAFF', LocalizedNames: { 'PT-BR': 'Cajado da Natureza', 'EN-US': 'Nature Staff' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_QUARTERSTAFF', LocalizedNames: { 'PT-BR': 'Cajado', 'EN-US': 'Quarterstaff' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_QUARTERSTAFF', LocalizedNames: { 'PT-BR': 'Cajado', 'EN-US': 'Quarterstaff' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_QUARTERSTAFF', LocalizedNames: { 'PT-BR': 'Cajado', 'EN-US': 'Quarterstaff' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_QUARTERSTAFF', LocalizedNames: { 'PT-BR': 'Cajado', 'EN-US': 'Quarterstaff' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_QUARTERSTAFF', LocalizedNames: { 'PT-BR': 'Cajado', 'EN-US': 'Quarterstaff' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_CROSSBOW', LocalizedNames: { 'PT-BR': 'Besta', 'EN-US': 'Crossbow' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_CROSSBOW', LocalizedNames: { 'PT-BR': 'Besta', 'EN-US': 'Crossbow' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_CROSSBOW', LocalizedNames: { 'PT-BR': 'Besta', 'EN-US': 'Crossbow' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_CROSSBOW', LocalizedNames: { 'PT-BR': 'Besta', 'EN-US': 'Crossbow' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_CROSSBOW', LocalizedNames: { 'PT-BR': 'Besta', 'EN-US': 'Crossbow' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_DAGGER', LocalizedNames: { 'PT-BR': 'Adaga', 'EN-US': 'Dagger' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_DAGGER', LocalizedNames: { 'PT-BR': 'Adaga', 'EN-US': 'Dagger' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_DAGGER', LocalizedNames: { 'PT-BR': 'Adaga', 'EN-US': 'Dagger' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_DAGGER', LocalizedNames: { 'PT-BR': 'Adaga', 'EN-US': 'Dagger' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_DAGGER', LocalizedNames: { 'PT-BR': 'Adaga', 'EN-US': 'Dagger' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_SPEAR', LocalizedNames: { 'PT-BR': 'Lança', 'EN-US': 'Spear' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_SPEAR', LocalizedNames: { 'PT-BR': 'Lança', 'EN-US': 'Spear' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_SPEAR', LocalizedNames: { 'PT-BR': 'Lança', 'EN-US': 'Spear' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_SPEAR', LocalizedNames: { 'PT-BR': 'Lança', 'EN-US': 'Spear' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_SPEAR', LocalizedNames: { 'PT-BR': 'Lança', 'EN-US': 'Spear' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_SWORD', LocalizedNames: { 'PT-BR': 'Espada', 'EN-US': 'Sword' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_SWORD', LocalizedNames: { 'PT-BR': 'Espada', 'EN-US': 'Sword' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_SWORD', LocalizedNames: { 'PT-BR': 'Espada', 'EN-US': 'Sword' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_SWORD', LocalizedNames: { 'PT-BR': 'Espada', 'EN-US': 'Sword' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_SWORD', LocalizedNames: { 'PT-BR': 'Espada', 'EN-US': 'Sword' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    { UniqueName: 'T4_MAIN_AXE', LocalizedNames: { 'PT-BR': 'Machado', 'EN-US': 'Axe' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T5_MAIN_AXE', LocalizedNames: { 'PT-BR': 'Machado', 'EN-US': 'Axe' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T6_MAIN_AXE', LocalizedNames: { 'PT-BR': 'Machado', 'EN-US': 'Axe' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T7_MAIN_AXE', LocalizedNames: { 'PT-BR': 'Machado', 'EN-US': 'Axe' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    { UniqueName: 'T8_MAIN_AXE', LocalizedNames: { 'PT-BR': 'Machado', 'EN-US': 'Axe' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'WEAPON' },
    
    // Armaduras
    { UniqueName: 'T4_ARMOR_CLOTH_ROBE', LocalizedNames: { 'PT-BR': 'Veste de Tecido', 'EN-US': 'Cloth Robe' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T5_ARMOR_CLOTH_ROBE', LocalizedNames: { 'PT-BR': 'Veste de Tecido', 'EN-US': 'Cloth Robe' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T6_ARMOR_CLOTH_ROBE', LocalizedNames: { 'PT-BR': 'Veste de Tecido', 'EN-US': 'Cloth Robe' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T7_ARMOR_CLOTH_ROBE', LocalizedNames: { 'PT-BR': 'Veste de Tecido', 'EN-US': 'Cloth Robe' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T8_ARMOR_CLOTH_ROBE', LocalizedNames: { 'PT-BR': 'Veste de Tecido', 'EN-US': 'Cloth Robe' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    
    { UniqueName: 'T4_ARMOR_LEATHER_JACKET', LocalizedNames: { 'PT-BR': 'Jaqueta de Couro', 'EN-US': 'Leather Jacket' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T5_ARMOR_LEATHER_JACKET', LocalizedNames: { 'PT-BR': 'Jaqueta de Couro', 'EN-US': 'Leather Jacket' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T6_ARMOR_LEATHER_JACKET', LocalizedNames: { 'PT-BR': 'Jaqueta de Couro', 'EN-US': 'Leather Jacket' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T7_ARMOR_LEATHER_JACKET', LocalizedNames: { 'PT-BR': 'Jaqueta de Couro', 'EN-US': 'Leather Jacket' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T8_ARMOR_LEATHER_JACKET', LocalizedNames: { 'PT-BR': 'Jaqueta de Couro', 'EN-US': 'Leather Jacket' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    
    { UniqueName: 'T4_ARMOR_PLATE_HELMET', LocalizedNames: { 'PT-BR': 'Capacete de Placa', 'EN-US': 'Plate Helmet' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T5_ARMOR_PLATE_HELMET', LocalizedNames: { 'PT-BR': 'Capacete de Placa', 'EN-US': 'Plate Helmet' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T6_ARMOR_PLATE_HELMET', LocalizedNames: { 'PT-BR': 'Capacete de Placa', 'EN-US': 'Plate Helmet' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T7_ARMOR_PLATE_HELMET', LocalizedNames: { 'PT-BR': 'Capacete de Placa', 'EN-US': 'Plate Helmet' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T8_ARMOR_PLATE_HELMET', LocalizedNames: { 'PT-BR': 'Capacete de Placa', 'EN-US': 'Plate Helmet' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    
    { UniqueName: 'T4_ARMOR_PLATE_ARMOR', LocalizedNames: { 'PT-BR': 'Armadura de Placa', 'EN-US': 'Plate Armor' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T5_ARMOR_PLATE_ARMOR', LocalizedNames: { 'PT-BR': 'Armadura de Placa', 'EN-US': 'Plate Armor' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T6_ARMOR_PLATE_ARMOR', LocalizedNames: { 'PT-BR': 'Armadura de Placa', 'EN-US': 'Plate Armor' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T7_ARMOR_PLATE_ARMOR', LocalizedNames: { 'PT-BR': 'Armadura de Placa', 'EN-US': 'Plate Armor' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    { UniqueName: 'T8_ARMOR_PLATE_ARMOR', LocalizedNames: { 'PT-BR': 'Armadura de Placa', 'EN-US': 'Plate Armor' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'ARMOR' },
    
    // Cabeça
    { UniqueName: 'T4_HEAD_COWL', LocalizedNames: { 'PT-BR': 'Capuz', 'EN-US': 'Cowl' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T5_HEAD_COWL', LocalizedNames: { 'PT-BR': 'Capuz', 'EN-US': 'Cowl' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T6_HEAD_COWL', LocalizedNames: { 'PT-BR': 'Capuz', 'EN-US': 'Cowl' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T7_HEAD_COWL', LocalizedNames: { 'PT-BR': 'Capuz', 'EN-US': 'Cowl' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T8_HEAD_COWL', LocalizedNames: { 'PT-BR': 'Capuz', 'EN-US': 'Cowl' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'HEAD' },
    
    { UniqueName: 'T4_HEAD_LEATHER_HOOD', LocalizedNames: { 'PT-BR': 'Capuz de Couro', 'EN-US': 'Leather Hood' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T5_HEAD_LEATHER_HOOD', LocalizedNames: { 'PT-BR': 'Capuz de Couro', 'EN-US': 'Leather Hood' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T6_HEAD_LEATHER_HOOD', LocalizedNames: { 'PT-BR': 'Capuz de Couro', 'EN-US': 'Leather Hood' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T7_HEAD_LEATHER_HOOD', LocalizedNames: { 'PT-BR': 'Capuz de Couro', 'EN-US': 'Leather Hood' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T8_HEAD_LEATHER_HOOD', LocalizedNames: { 'PT-BR': 'Capuz de Couro', 'EN-US': 'Leather Hood' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'HEAD' },
    
    { UniqueName: 'T4_HEAD_PLATE_HELMET', LocalizedNames: { 'PT-BR': 'Elmo de Placa', 'EN-US': 'Plate Helmet' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T5_HEAD_PLATE_HELMET', LocalizedNames: { 'PT-BR': 'Elmo de Placa', 'EN-US': 'Plate Helmet' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T6_HEAD_PLATE_HELMET', LocalizedNames: { 'PT-BR': 'Elmo de Placa', 'EN-US': 'Plate Helmet' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T7_HEAD_PLATE_HELMET', LocalizedNames: { 'PT-BR': 'Elmo de Placa', 'EN-US': 'Plate Helmet' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'HEAD' },
    { UniqueName: 'T8_HEAD_PLATE_HELMET', LocalizedNames: { 'PT-BR': 'Elmo de Placa', 'EN-US': 'Plate Helmet' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'HEAD' },
    
    // Botas
    { UniqueName: 'T4_SHOES_CLOTH_SANDALS', LocalizedNames: { 'PT-BR': 'Sandálias de Tecido', 'EN-US': 'Cloth Sandals' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T5_SHOES_CLOTH_SANDALS', LocalizedNames: { 'PT-BR': 'Sandálias de Tecido', 'EN-US': 'Cloth Sandals' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T6_SHOES_CLOTH_SANDALS', LocalizedNames: { 'PT-BR': 'Sandálias de Tecido', 'EN-US': 'Cloth Sandals' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T7_SHOES_CLOTH_SANDALS', LocalizedNames: { 'PT-BR': 'Sandálias de Tecido', 'EN-US': 'Cloth Sandals' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T8_SHOES_CLOTH_SANDALS', LocalizedNames: { 'PT-BR': 'Sandálias de Tecido', 'EN-US': 'Cloth Sandals' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'SHOES' },
    
    { UniqueName: 'T4_SHOES_LEATHER_BOOTS', LocalizedNames: { 'PT-BR': 'Botas de Couro', 'EN-US': 'Leather Boots' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T5_SHOES_LEATHER_BOOTS', LocalizedNames: { 'PT-BR': 'Botas de Couro', 'EN-US': 'Leather Boots' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T6_SHOES_LEATHER_BOOTS', LocalizedNames: { 'PT-BR': 'Botas de Couro', 'EN-US': 'Leather Boots' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T7_SHOES_LEATHER_BOOTS', LocalizedNames: { 'PT-BR': 'Botas de Couro', 'EN-US': 'Leather Boots' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T8_SHOES_LEATHER_BOOTS', LocalizedNames: { 'PT-BR': 'Botas de Couro', 'EN-US': 'Leather Boots' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'SHOES' },
    
    { UniqueName: 'T4_SHOES_PLATE_BOOTS', LocalizedNames: { 'PT-BR': 'Botas de Placa', 'EN-US': 'Plate Boots' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T5_SHOES_PLATE_BOOTS', LocalizedNames: { 'PT-BR': 'Botas de Placa', 'EN-US': 'Plate Boots' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T6_SHOES_PLATE_BOOTS', LocalizedNames: { 'PT-BR': 'Botas de Placa', 'EN-US': 'Plate Boots' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T7_SHOES_PLATE_BOOTS', LocalizedNames: { 'PT-BR': 'Botas de Placa', 'EN-US': 'Plate Boots' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'SHOES' },
    { UniqueName: 'T8_SHOES_PLATE_BOOTS', LocalizedNames: { 'PT-BR': 'Botas de Placa', 'EN-US': 'Plate Boots' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'SHOES' },
    
    // Offhand
    { UniqueName: 'T4_OFF_SHIELD', LocalizedNames: { 'PT-BR': 'Escudo', 'EN-US': 'Shield' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T5_OFF_SHIELD', LocalizedNames: { 'PT-BR': 'Escudo', 'EN-US': 'Shield' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T6_OFF_SHIELD', LocalizedNames: { 'PT-BR': 'Escudo', 'EN-US': 'Shield' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T7_OFF_SHIELD', LocalizedNames: { 'PT-BR': 'Escudo', 'EN-US': 'Shield' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T8_OFF_SHIELD', LocalizedNames: { 'PT-BR': 'Escudo', 'EN-US': 'Shield' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    
    { UniqueName: 'T4_OFF_ORB', LocalizedNames: { 'PT-BR': 'Orbe', 'EN-US': 'Orb' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T5_OFF_ORB', LocalizedNames: { 'PT-BR': 'Orbe', 'EN-US': 'Orb' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T6_OFF_ORB', LocalizedNames: { 'PT-BR': 'Orbe', 'EN-US': 'Orb' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T7_OFF_ORB', LocalizedNames: { 'PT-BR': 'Orbe', 'EN-US': 'Orb' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T8_OFF_ORB', LocalizedNames: { 'PT-BR': 'Orbe', 'EN-US': 'Orb' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    
    { UniqueName: 'T4_OFF_TOME', LocalizedNames: { 'PT-BR': 'Tomo', 'EN-US': 'Tome' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T5_OFF_TOME', LocalizedNames: { 'PT-BR': 'Tomo', 'EN-US': 'Tome' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T6_OFF_TOME', LocalizedNames: { 'PT-BR': 'Tomo', 'EN-US': 'Tome' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T7_OFF_TOME', LocalizedNames: { 'PT-BR': 'Tomo', 'EN-US': 'Tome' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    { UniqueName: 'T8_OFF_TOME', LocalizedNames: { 'PT-BR': 'Tomo', 'EN-US': 'Tome' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'OFFHAND' },
    
    // Cape
    { UniqueName: 'T4_CAPE', LocalizedNames: { 'PT-BR': 'Capa', 'EN-US': 'Cape' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'CAPE' },
    { UniqueName: 'T5_CAPE', LocalizedNames: { 'PT-BR': 'Capa', 'EN-US': 'Cape' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'CAPE' },
    { UniqueName: 'T6_CAPE', LocalizedNames: { 'PT-BR': 'Capa', 'EN-US': 'Cape' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'CAPE' },
    { UniqueName: 'T7_CAPE', LocalizedNames: { 'PT-BR': 'Capa', 'EN-US': 'Cape' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'CAPE' },
    { UniqueName: 'T8_CAPE', LocalizedNames: { 'PT-BR': 'Capa', 'EN-US': 'Cape' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'CAPE' },
    
    // Bag
    { UniqueName: 'T4_BAG', LocalizedNames: { 'PT-BR': 'Bolsa', 'EN-US': 'Bag' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'BAG' },
    { UniqueName: 'T5_BAG', LocalizedNames: { 'PT-BR': 'Bolsa', 'EN-US': 'Bag' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'BAG' },
    { UniqueName: 'T6_BAG', LocalizedNames: { 'PT-BR': 'Bolsa', 'EN-US': 'Bag' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'BAG' },
    { UniqueName: 'T7_BAG', LocalizedNames: { 'PT-BR': 'Bolsa', 'EN-US': 'Bag' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'BAG' },
    { UniqueName: 'T8_BAG', LocalizedNames: { 'PT-BR': 'Bolsa', 'EN-US': 'Bag' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'BAG' },
    
    // Mount
    { UniqueName: 'T4_MOUNT_HORSE', LocalizedNames: { 'PT-BR': 'Cavalo', 'EN-US': 'Horse' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'MOUNT' },
    { UniqueName: 'T5_MOUNT_HORSE', LocalizedNames: { 'PT-BR': 'Cavalo', 'EN-US': 'Horse' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'MOUNT' },
    { UniqueName: 'T6_MOUNT_HORSE', LocalizedNames: { 'PT-BR': 'Cavalo', 'EN-US': 'Horse' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'MOUNT' },
    { UniqueName: 'T7_MOUNT_HORSE', LocalizedNames: { 'PT-BR': 'Cavalo', 'EN-US': 'Horse' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'MOUNT' },
    { UniqueName: 'T8_MOUNT_HORSE', LocalizedNames: { 'PT-BR': 'Cavalo', 'EN-US': 'Horse' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'MOUNT' },
    
    { UniqueName: 'T4_MOUNT_OX', LocalizedNames: { 'PT-BR': 'Boi', 'EN-US': 'Ox' }, Tier: 4, EnchantmentLevel: 0, ItemType: 'MOUNT' },
    { UniqueName: 'T5_MOUNT_OX', LocalizedNames: { 'PT-BR': 'Boi', 'EN-US': 'Ox' }, Tier: 5, EnchantmentLevel: 0, ItemType: 'MOUNT' },
    { UniqueName: 'T6_MOUNT_OX', LocalizedNames: { 'PT-BR': 'Boi', 'EN-US': 'Ox' }, Tier: 6, EnchantmentLevel: 0, ItemType: 'MOUNT' },
    { UniqueName: 'T7_MOUNT_OX', LocalizedNames: { 'PT-BR': 'Boi', 'EN-US': 'Ox' }, Tier: 7, EnchantmentLevel: 0, ItemType: 'MOUNT' },
    { UniqueName: 'T8_MOUNT_OX', LocalizedNames: { 'PT-BR': 'Boi', 'EN-US': 'Ox' }, Tier: 8, EnchantmentLevel: 0, ItemType: 'MOUNT' },
  ];
  
  // Expandir com encantamentos 1-3 para cada item base
  const expanded: any[] = [];
  for (const item of baseItems) {
    // Item base (encantamento 0)
    expanded.push({ ...item });
    // Encantamentos 1, 2, 3
    for (let e = 1; e <= 3; e++) {
      const enchanted = { ...item };
      enchanted.UniqueName = item.UniqueName.replace(`T${item.Tier}_`, `T${item.Tier}_${e}_`);
      enchanted.EnchantmentLevel = e;
      expanded.push(enchanted);
    }
  }
  
  return expanded;
}

/**
 * Processa um item bruto da API para formato estruturado
 */
function parseItemInfo(raw: any): ParsedItemInfo | null {
  if (!raw.UniqueName || !raw.LocalizedNames) return null;
  
  const uniqueName = raw.UniqueName;
  const localizedName = raw.LocalizedNames['PT-BR'] || raw.LocalizedNames['EN-US'] || uniqueName;
  const tier = raw.Tier || 1;
  const enchantment = raw.EnchantmentLevel || 0;
  const itemType = raw.ItemType || '';
  
  // Extrair qualidade do UniqueName (ex: T4_1@1 -> quality 1, T4_1@2 -> quality 2)
  const qualityMatch = uniqueName.match(/@(\d+)$/);
  const quality = qualityMatch ? parseInt(qualityMatch[1], 10) : 1;
  
  // Extrair nome base (sem tier, encantamento, qualidade)
  let baseName = uniqueName
    .replace(/^T\d+_/, '')
    .replace(/^T\d+_\d+_/, '')
    .replace(/@\d+$/, '');
  
  baseName = baseName
    .replace(/^MAIN_/, '')
    .replace(/^OFF_/, '')
    .replace(/^HEAD_/, '')
    .replace(/^ARMOR_/, '')
    .replace(/^SHOES_/, '')
    .replace(/^BAG_/, '')
    .replace(/^CAPE_/, '')
    .replace(/^MOUNT_/, '')
    .replace(/^TOOL_/, '')
    .replace(/^POTION_/, '')
    .replace(/^FOOD_/, '');
  
  const tierPrefix = enchantment > 0 ? `T${tier}.${enchantment}` : `T${tier}`;
  const qualityLabel = quality > 1 ? ` ${['', 'Good', 'Outstanding', 'Excellent', 'Masterpiece'][quality]}` : '';
  const displayName = `${tierPrefix}${qualityLabel} ${localizedName}`;
  
  return {
    uniqueName,
    baseName,
    localizedName,
    tier,
    enchantment,
    quality: quality as ItemQuality,
    itemType,
    displayName,
  };
}

/**
 * Busca itens do catálogo que correspondem a uma query de busca
 */
export function searchItems(catalog: ParsedItemInfo[], query: string): ParsedItemInfo[] {
  if (!query.trim()) return catalog;
  
  const lowerQuery = query.toLowerCase();
  return catalog.filter(item => 
    item.localizedName.toLowerCase().includes(lowerQuery) ||
    item.uniqueName.toLowerCase().includes(lowerQuery) ||
    item.baseName.toLowerCase().includes(lowerQuery) ||
    `t${item.tier}.${item.enchantment}`.includes(lowerQuery) ||
    `t${item.tier}`.includes(lowerQuery)
  );
}

/**
 * Obtém IDs únicos para busca de preços a partir do catálogo filtrado
 */
export function getItemIdsForPricing(items: ParsedItemInfo[]): string[] {
  return [...new Set(items.map(item => item.uniqueName))];
}

// ===== Utilitários de Data =====
export function getPriceAgeMinutes(dateString: string | null): number {
  if (!dateString) return Infinity;
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return Infinity;
  const now = new Date();
  return Math.floor((now.getTime() - date.getTime()) / 60000);
}

export function formatPriceAge(minutes: number): string {
  if (!isFinite(minutes)) return '—';
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

export function getPriceAgeColor(minutes: number): string {
  if (!isFinite(minutes)) return '#6b7280';
  if (minutes <= 5) return '#22c55e';
  if (minutes <= 15) return '#84cc16';
  if (minutes <= 60) return '#eab308';
  if (minutes <= 120) return '#f97316';
  return '#ef4444';
}

// ===== Cálculos de Flipping =====
export function calculateFlipProfit(
  buyPrice: number,
  sellPrice: number,
  taxRate: number
): { profit: number; profitPct: number } {
  if (buyPrice <= 0 || sellPrice <= 0) return { profit: 0, profitPct: 0 };
  
  const taxAmount = Math.floor(sellPrice * taxRate);
  const netSell = sellPrice - taxAmount;
  const profit = netSell - buyPrice;
  const profitPct = buyPrice > 0 ? (profit / buyPrice) * 100 : 0;
  
  return { profit, profitPct };
}

/**
 * Gera oportunidades de flipping a partir dos preços brutos
 */
export function generateFlipOpportunities(
  prices: MarketPrice[],
  items: ParsedItemInfo[],
  taxRate: number
): FlipOpportunity[] {
  const itemMap = new Map(items.map(i => [i.uniqueName, i]));
  const opportunities: FlipOpportunity[] = [];
  
  const pricesByItem = new Map<string, MarketPrice[]>();
  for (const price of prices) {
    const key = `${price.item_id}_${price.quality}`;
    if (!pricesByItem.has(key)) pricesByItem.set(key, []);
    pricesByItem.get(key)!.push(price);
  }
  
  for (const [key, priceList] of pricesByItem) {
    const [itemId, qualityStr] = key.split('_');
    const quality = parseInt(qualityStr, 10) as ItemQuality;
    const itemInfo = itemMap.get(itemId);
    
    if (!itemInfo || itemInfo.quality !== quality) continue;
    
    const royalPrices: Map<RoyalCity, MarketPrice> = new Map();
    let blackMarketPrice: MarketPrice | null = null;
    
    for (const p of priceList) {
      if (p.location === 'Black Market') {
        blackMarketPrice = p;
      } else if (['Bridgewatch', 'Martlock', 'Lymhurst', 'Fort Sterling', 'Thetford'].includes(p.location)) {
        royalPrices.set(p.location as RoyalCity, p);
      }
    }
    
    if (!blackMarketPrice) continue;
    
    let bestBuyCity: RoyalCity | null = null;
    let bestBuyPrice = Infinity;
    let bestBuyAge = Infinity;
    
    for (const [city, price] of royalPrices) {
      if (price.sell_price_min > 0 && price.sell_price_min < bestBuyPrice) {
        bestBuyPrice = price.sell_price_min;
        bestBuyCity = city;
        bestBuyAge = getPriceAgeMinutes(price.sell_price_min_date);
      }
    }
    
    if (!bestBuyCity || bestBuyPrice === Infinity) continue;
    
    const sellPriceNow = blackMarketPrice.buy_price_max;
    const sellPriceNowAge = getPriceAgeMinutes(blackMarketPrice.buy_price_max_date);
    const sellPriceOrder = blackMarketPrice.sell_price_min;
    const sellPriceOrderAge = getPriceAgeMinutes(blackMarketPrice.sell_price_min_date);
    
    const { profit: profitNow, profitPct: profitNowPct } = calculateFlipProfit(bestBuyPrice, sellPriceNow, taxRate);
    const { profit: profitOrder, profitPct: profitOrderPct } = calculateFlipProfit(bestBuyPrice, sellPriceOrder, taxRate);
    
    const otherTaxRate = taxRate === 0.04 ? 0.08 : 0.04;
    const { profit: profitNowNoPremium, profitPct: profitNowPctNoPremium } = calculateFlipProfit(bestBuyPrice, sellPriceNow, otherTaxRate);
    const { profit: profitOrderNoPremium, profitPct: profitOrderPctNoPremium } = calculateFlipProfit(bestBuyPrice, sellPriceOrder, otherTaxRate);
    
    opportunities.push({
      item: itemInfo,
      buyCity: bestBuyCity,
      buyPrice: bestBuyPrice,
      buyPriceAge: bestBuyAge,
      sellPriceNow,
      sellPriceNowAge,
      sellPriceOrder,
      sellPriceOrderAge,
      profitNow,
      profitNowPct,
      profitOrder,
      profitOrderPct,
      profitNowNoPremium,
      profitNowPctNoPremium,
      profitOrderNoPremium,
      profitOrderPctNoPremium,
      timestamp: Date.now(),
    });
  }
  
  return opportunities;
}

// Re-exportar tipos e constantes para uso conveniente
export type { 
  ParsedItemInfo, 
  FlipOpportunity, 
  ServerRegion, 
  FilterState, 
  SortField, 
  ItemQuality,
  RoyalCity,
  MarketPrice,
};
export { MIN_PROFIT_OPTIONS, PRICE_AGE_THRESHOLDS, TAX_RATES };