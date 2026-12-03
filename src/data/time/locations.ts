/**
 * Locais e deslocamentos SIMPLES (etapa 4). Exploração e viagens completas: etapa 17.
 * Durações são explicitamente configuradas aqui; nenhuma distância é inventada. Um meio de
 * transporte no catálogo não significa que o personagem sabe ou pode usá-lo.
 */
export interface LocationDefinition {
  id: string;
  label: string;
  /** Região para estações (null = região de origem do personagem). */
  regionId: string | null;
  /** Recursos oferecidos (biblioteca, sala de aula, campo de voo…). */
  provides: string[];
}

export const LOCATIONS: readonly LocationDefinition[] = [
  // Casa: cama, cozinha, livros próprios/escolares (estudo teórico possível; a qualidade do
  // material é a da rotina), espaço aberto e família. Biblioteca e professores: só na escola.
  { id: 'home', label: 'Casa da família', regionId: null, provides: ['bed', 'kitchen', 'books', 'open-space', 'family'] },
  {
    id: 'hogwarts', label: 'Hogwarts', regionId: 'gb',
    provides: ['bed', 'great-hall', 'kitchen', 'books', 'library', 'classroom', 'teachers', 'practice-space', 'open-space', 'flying-area', 'partner', 'laboratory-school'],
  },
  { id: 'diagon-alley', label: 'Beco Diagonal', regionId: 'gb', provides: ['shops', 'kitchen'] },
  { id: 'hogsmeade', label: 'Hogsmeade', regionId: 'gb', provides: ['shops', 'kitchen'] },
  { id: 'kings-cross', label: "Estação King's Cross", regionId: 'gb', provides: [] },
];

export const TRANSPORT_IDS = ['walk', 'muggle-transport', 'broom', 'hogwarts-express', 'floo', 'portkey', 'apparition', 'creature', 'other'] as const;
export type TransportId = (typeof TRANSPORT_IDS)[number];

export interface TransportDefinition {
  id: TransportId;
  label: string;
  /** Implementado nesta etapa (durações configuradas) ou apenas contrato futuro. */
  implemented: boolean;
  /** Exigências (conhecimento, licença, equipamento, autorização). */
  requires: string[];
  futureStage: number | null;
  note: string;
}

export const TRANSPORTS: readonly TransportDefinition[] = [
  { id: 'walk', label: 'Caminhada', implemented: true, requires: [], futureStage: null, note: 'Disponível a todos.' },
  { id: 'muggle-transport', label: 'Transporte trouxa', implemented: true, requires: [], futureStage: null, note: 'Custos: etapa 16.' },
  { id: 'hogwarts-express', label: 'Expresso de Hogwarts', implemented: true, requires: ['student'], futureStage: null, note: 'Somente nas datas de ida e volta do ano letivo.' },
  { id: 'broom', label: 'Vassoura', implemented: false, requires: ['broom', 'flying-skill'], futureStage: 14, note: 'Viagens de vassoura: etapas 14 e 17.' },
  { id: 'floo', label: 'Rede de Flu', implemented: false, requires: ['floo-access'], futureStage: 17, note: 'Lareiras conectadas: etapa 17.' },
  { id: 'portkey', label: 'Chave de Portal', implemented: false, requires: ['authorization'], futureStage: 17, note: 'Exige autorização.' },
  { id: 'apparition', label: 'Aparatação', implemented: false, requires: ['apparition-license', 'apparition-knowledge'], futureStage: 17, note: 'Nunca sem conhecimento, licença e condições adequadas.' },
  { id: 'creature', label: 'Criaturas de transporte', implemented: false, requires: ['creature-bond'], futureStage: 7, note: 'Bestiário: etapa 7.' },
  { id: 'other', label: 'Outros meios autorizados', implemented: false, requires: ['authorization'], futureStage: 17, note: '' },
];

export interface TravelLink {
  from: string;
  to: string;
  transport: TransportId;
  minutes: number;
}

/** Ligações configuradas (simétricas). Não há ligação direta casa ↔ Hogwarts fora do Expresso. */
export const TRAVEL_LINKS: readonly TravelLink[] = [
  { from: 'home', to: 'diagon-alley', transport: 'muggle-transport', minutes: 60 },
  { from: 'home', to: 'kings-cross', transport: 'muggle-transport', minutes: 60 },
  { from: 'hogwarts', to: 'hogsmeade', transport: 'walk', minutes: 30 },
  { from: 'kings-cross', to: 'hogwarts', transport: 'hogwarts-express', minutes: 8 * 60 },
];

export const findLocation = (id: string | null | undefined) => LOCATIONS.find((l) => l.id === id);
export const findTransport = (id: string) => TRANSPORTS.find((t) => t.id === id);

/** Rota direta utilizável (mesmo local = 0 min). `null` = sem rota configurada/permitida. */
export function travelBetween(from: string, to: string, usable: readonly string[]): TravelLink | null {
  if (from === to) return { from, to, transport: 'walk', minutes: 0 };
  const can = (t: TransportId) => t === 'walk' || t === 'muggle-transport' || usable.includes(t);
  for (const l of TRAVEL_LINKS) {
    if (!can(l.transport) || l.transport === 'hogwarts-express') continue;
    if ((l.from === from && l.to === to) || (l.from === to && l.to === from)) return l;
  }
  return null;
}
