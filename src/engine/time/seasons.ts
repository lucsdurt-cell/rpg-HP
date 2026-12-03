/**
 * Estações do ano — regra SIMPLIFICADA e documentada (meteorológica, por meses inteiros):
 *  hemisfério norte: primavera mar–mai · verão jun–ago · outono set–nov · inverno dez–fev;
 *  hemisfério sul: invertido (verão dez–fev …);
 *  zona tropical: estações pouco marcadas — o jogo mostra a estação astronômica do hemisfério
 *  como referência e sinaliza o clima tropical (temperatura/chuvas: etapas futuras).
 * A estação é informação temporal e contexto; não há simulação meteorológica.
 */
import type { WorldDate } from './calendar';

export const SEASON_IDS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASON_IDS)[number];
export type Hemisphere = 'north' | 'south';
export type ClimateZone = 'temperate' | 'tropical' | 'polar';

export const SEASON_LABEL: Record<Season, string> = { spring: 'Primavera', summer: 'Verão', autumn: 'Outono', winter: 'Inverno' };

export interface Region {
  id: string;
  label: string;
  hemisphere: Hemisphere;
  climate: ClimateZone;
}

/**
 * Regiões de referência (por país da criação). Simplificação: o Brasil inteiro é tratado como
 * hemisfério sul, com clima tropical (o norte do país cruza o equador — refinamento: etapa 17).
 */
export const REGIONS: Record<string, Region> = {
  br: { id: 'br', label: 'Brasil', hemisphere: 'south', climate: 'tropical' },
  ar: { id: 'ar', label: 'Argentina', hemisphere: 'south', climate: 'temperate' },
  pt: { id: 'pt', label: 'Portugal', hemisphere: 'north', climate: 'temperate' },
  gb: { id: 'gb', label: 'Reino Unido', hemisphere: 'north', climate: 'temperate' },
  ie: { id: 'ie', label: 'Irlanda', hemisphere: 'north', climate: 'temperate' },
  fr: { id: 'fr', label: 'França', hemisphere: 'north', climate: 'temperate' },
  de: { id: 'de', label: 'Alemanha', hemisphere: 'north', climate: 'temperate' },
  bg: { id: 'bg', label: 'Bulgária', hemisphere: 'north', climate: 'temperate' },
  ru: { id: 'ru', label: 'Rússia', hemisphere: 'north', climate: 'temperate' },
  us: { id: 'us', label: 'Estados Unidos', hemisphere: 'north', climate: 'temperate' },
  mx: { id: 'mx', label: 'México', hemisphere: 'north', climate: 'tropical' },
  es: { id: 'es', label: 'Espanha', hemisphere: 'north', climate: 'temperate' },
  it: { id: 'it', label: 'Itália', hemisphere: 'north', climate: 'temperate' },
  jp: { id: 'jp', label: 'Japão', hemisphere: 'north', climate: 'temperate' },
  cn: { id: 'cn', label: 'China', hemisphere: 'north', climate: 'temperate' },
  in: { id: 'in', label: 'Índia', hemisphere: 'north', climate: 'tropical' },
  ng: { id: 'ng', label: 'Nigéria', hemisphere: 'north', climate: 'tropical' },
  eg: { id: 'eg', label: 'Egito', hemisphere: 'north', climate: 'temperate' },
  other: { id: 'other', label: 'Outra região', hemisphere: 'north', climate: 'temperate' },
};

export const regionOf = (id: string | null | undefined): Region => REGIONS[id ?? 'other'] ?? (REGIONS.other as Region);

const NORTH: readonly Season[] = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
const FLIP: Record<Season, Season> = { spring: 'autumn', summer: 'winter', autumn: 'spring', winter: 'summer' };

export function seasonAt(date: WorldDate, hemisphere: Hemisphere): Season {
  const s = NORTH[date.month - 1] ?? 'winter';
  return hemisphere === 'north' ? s : FLIP[s];
}

export interface SeasonInfo {
  season: Season;
  label: string;
  region: Region;
  note: string | null;
}

export function seasonInfo(date: WorldDate, regionId: string | null | undefined): SeasonInfo {
  const region = regionOf(regionId);
  const season = seasonAt(date, region.hemisphere);
  return {
    season,
    label: SEASON_LABEL[season],
    region,
    note: region.climate === 'tropical' ? 'Clima tropical: estações pouco marcadas (referência do hemisfério).' : null,
  };
}
