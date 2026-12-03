/** Rótulos e explicações das opções da criação (pt-BR). Dados puros. */
import type * as E from '@/types/creationEnums';

export interface OptionInfo {
  label: string;
  description?: string;
}
type Ids<T extends readonly string[]> = T[number];
export type OptionMap<T extends readonly string[]> = Record<Ids<T>, OptionInfo>;

/** Converte um mapa em lista ordenada para componentes de seleção. */
export const toOptions = <K extends string>(map: Record<K, OptionInfo>) =>
  (Object.keys(map) as K[]).map((value) => ({ value, ...map[value] }));

export const STEP_INFO: OptionMap<typeof E.CREATION_STEP_IDS> = {
  campanha: { label: 'Campanha', description: 'Modo, época e estilo da campanha.' },
  identidade: { label: 'Identidade', description: 'Nome, nacionalidade e idiomas.' },
  aparencia: { label: 'Aparência', description: 'Traços físicos e retrato.' },
  origem: { label: 'Origem familiar', description: 'Ascendência, família e condição econômica.' },
  personalidade: { label: 'Personalidade', description: 'Traços, valores e medos.' },
  talentos: { label: 'Talentos e afinidades', description: 'Dons inatos e predisposições.' },
  potencial: { label: 'Potencial e atributos', description: 'Teto de desenvolvimento, atributos e conhecimento.' },
  contexto: { label: 'Contexto inicial', description: 'Datas, escola, cenário e objetivos.' },
  regras: { label: 'Regras avançadas', description: 'Regras detalhadas e preferências narrativas.' },
  revisao: { label: 'Revisão', description: 'Ficha completa e confirmação.' },
};

export const MODE_INFO: OptionMap<typeof E.CAMPAIGN_MODE_IDS> = {
  canonical: { label: 'Canônico', description: 'Prioriza a fidelidade ao universo: talentos raros são raros e a história segue suas causas originais até você interferir.' },
  alternate: { label: 'História alternativa', description: 'Suas ações poderão alterar acontecimentos históricos, produzindo novas consequências.' },
  sandbox: { label: 'Sandbox', description: 'Prioriza liberdade: talentos personalizados, origens incomuns e atributos fora dos limites comuns. Ainda há regras.' },
  hardcore: { label: 'Hardcore', description: 'Mortalidade ativa, recursos limitados, ferimentos persistentes e consequências irreversíveis.' },
  custom: { label: 'Personalizado', description: 'Você configura cada regra individualmente.' },
};

export const PROGRESSION_INFO: OptionMap<typeof E.PROGRESSION_IDS> = {
  'very-slow': { label: 'Muito lenta' }, slow: { label: 'Lenta' }, normal: { label: 'Normal' }, fast: { label: 'Rápida' }, custom: { label: 'Personalizada' },
};
export const DIFFICULTY_INFO: OptionMap<typeof E.DIFFICULTY_IDS> = {
  narrative: { label: 'Narrativa', description: 'Foco na história; falhas raramente são graves.' },
  easy: { label: 'Fácil' }, normal: { label: 'Normal' }, hard: { label: 'Difícil' },
  hardcore: { label: 'Hardcore', description: 'Pouca tolerância a erros.' }, custom: { label: 'Personalizada' },
};
export const CANON_FIDELITY_INFO: OptionMap<typeof E.CANON_FIDELITY_IDS> = {
  strict: { label: 'Rigorosa' }, balanced: { label: 'Equilibrada' }, flexible: { label: 'Flexível' }, sandbox: { label: 'Sandbox' },
};
export const HISTORY_CHANGE_INFO: OptionMap<typeof E.HISTORY_CHANGE_IDS> = {
  allowed: { label: 'Permitidas' },
  restricted: { label: 'Restritas' },
  'strongly-restricted': { label: 'Fortemente restritas', description: 'Mesmo assim, o mundo nunca força acontecimentos que se tornaram impossíveis.' },
};
export const MORTALITY_INFO: OptionMap<typeof E.MORTALITY_IDS> = {
  normal: { label: 'Normal' }, reduced: { label: 'Reduzida' }, hardcore: { label: 'Hardcore', description: 'A morte do protagonista é possível e permanente.' }, custom: { label: 'Personalizada' },
};
export const AGING_INFO: OptionMap<typeof E.AGING_IDS> = {
  natural: { label: 'Natural' }, custom: { label: 'Personalizado' }, disabled: { label: 'Desativado (somente sandbox)' },
};
export const ECONOMY_INFO: OptionMap<typeof E.ECONOMY_IDS> = {
  simplified: { label: 'Simplificada' }, balanced: { label: 'Equilibrada' }, realistic: { label: 'Realista' }, custom: { label: 'Personalizada' },
};
export const RELATIONSHIP_DEPTH_INFO: OptionMap<typeof E.RELATIONSHIP_DEPTH_IDS> = {
  simplified: { label: 'Simplificados' }, detailed: { label: 'Detalhados' }, realistic: { label: 'Realistas' },
};
export const NPC_AUTONOMY_INFO: OptionMap<typeof E.NPC_AUTONOMY_IDS> = {
  balanced: { label: 'Equilibrada' }, high: { label: 'Elevada' }, custom: { label: 'Personalizada' },
};
export const EVENT_FREQUENCY_INFO: OptionMap<typeof E.EVENT_FREQUENCY_IDS> = {
  low: { label: 'Baixa' }, normal: { label: 'Normal' }, high: { label: 'Alta' }, custom: { label: 'Personalizada' },
};
export const ORIGINAL_MAGIC_INFO: OptionMap<typeof E.ORIGINAL_MAGIC_IDS> = {
  allowed: { label: 'Permitida' }, restricted: { label: 'Restrita' }, 'free-custom': { label: 'Livre dentro das regras personalizadas' },
};
export const META_KNOWLEDGE_INFO: OptionMap<typeof E.META_KNOWLEDGE_IDS> = {
  'player-only': { label: 'Jogador conhece o cânone, personagem não' },
  'character-knows': { label: 'Personagem possui conhecimento prévio da história', description: 'Exige uma origem narrativa registrada. NPCs nunca sabem que o jogador conhece o futuro.' },
  custom: { label: 'Conhecimento personalizado' },
};
export const SPOILER_INFO: OptionMap<typeof E.SPOILER_IDS> = {
  'hide-unknown': { label: 'Ocultar informações desconhecidas' }, 'public-only': { label: 'Exibir apenas informações públicas' }, full: { label: 'Enciclopédia completa liberada' },
};
export const SAVING_INFO: OptionMap<typeof E.SAVING_IDS> = {
  normal: { label: 'Normal' }, checkpoints: { label: 'Checkpoints' }, permanent: { label: 'Consequências permanentes' }, custom: { label: 'Personalizado' },
};
export const NARRATIVE_FREEDOM_INFO: OptionMap<typeof E.NARRATIVE_FREEDOM_IDS> = {
  guided: { label: 'Guiada', description: 'O mestre sugere caminhos com mais frequência.' },
  balanced: { label: 'Equilibrada' },
  free: { label: 'Livre', description: 'Prioriza ações livres; o mundo reage sem conduzir.' },
};
export const TALENT_SELECTION_INFO: OptionMap<typeof E.TALENT_SELECTION_IDS> = {
  balanced: { label: 'Equilibrada', description: 'Orçamento de pontos; talentos raros custam mais.' },
  free: { label: 'Livre', description: 'Qualquer quantidade de talentos compatíveis com as regras.' },
  random: { label: 'Aleatória', description: 'Sorteia talentos conforme a raridade e as regras.' },
};

export const NARRATIVE_DETAIL_INFO: OptionMap<typeof E.NARRATIVE_DETAIL_IDS> = {
  summary: { label: 'Resumido' }, balanced: { label: 'Equilibrado' }, detailed: { label: 'Detalhado' }, cinematic: { label: 'Cinematográfico' },
};
export const NARRATIVE_STYLE_INFO: OptionMap<typeof E.NARRATIVE_STYLE_IDS> = {
  adventure: { label: 'Aventura' }, everyday: { label: 'Cotidiano' }, academic: { label: 'Acadêmico' }, mystery: { label: 'Mistério' },
  drama: { label: 'Drama' }, 'dark-fantasy': { label: 'Fantasia sombria' }, balanced: { label: 'Equilibrado' }, custom: { label: 'Personalizado' },
};
export const DIALOGUE_INFO: OptionMap<typeof E.DIALOGUE_IDS> = {
  few: { label: 'Poucos' }, moderate: { label: 'Moderados' }, frequent: { label: 'Frequentes' }, detailed: { label: 'Detalhados' },
};
export const PACING_INFO: OptionMap<typeof E.PACING_IDS> = {
  scene: { label: 'Cena por cena' }, daily: { label: 'Dia a dia' }, chapters: { label: 'Capítulos' }, 'long-periods': { label: 'Períodos maiores' }, adaptive: { label: 'Adaptável' },
};
export const CHOICE_AMOUNT_INFO: OptionMap<typeof E.CHOICE_AMOUNT_IDS> = {
  few: { label: 'Poucas opções sugeridas' }, moderate: { label: 'Quantidade moderada' }, many: { label: 'Muitas opções sugeridas' }, 'free-first': { label: 'Ações livres prioritárias' },
};
export const PERSPECTIVE_INFO: OptionMap<typeof E.PERSPECTIVE_IDS> = {
  first: { label: 'Primeira pessoa' }, second: { label: 'Segunda pessoa' }, third: { label: 'Terceira pessoa' },
};

export const GENDER_INFO: OptionMap<typeof E.GENDER_IDS> = {
  female: { label: 'Feminino' }, male: { label: 'Masculino' }, 'non-binary': { label: 'Não binário' }, other: { label: 'Outro' }, unspecified: { label: 'Prefiro não definir' },
};
export const PRONOUN_INFO: OptionMap<typeof E.PRONOUN_IDS> = {
  ela: { label: 'ela/dela' }, ele: { label: 'ele/dele' }, elu: { label: 'elu/delu' }, custom: { label: 'Personalizados' }, unspecified: { label: 'Não definidos' },
};
export const EYE_COLOR_INFO: OptionMap<typeof E.EYE_COLOR_IDS> = {
  brown: { label: 'Castanhos' }, 'dark-brown': { label: 'Castanho-escuros' }, hazel: { label: 'Mel' }, green: { label: 'Verdes' }, blue: { label: 'Azuis' },
  grey: { label: 'Cinzentos' }, amber: { label: 'Âmbar' }, black: { label: 'Negros' }, violet: { label: 'Violeta (fantástico)' }, red: { label: 'Vermelhos (fantástico)' },
  silver: { label: 'Prateados (fantástico)' }, gold: { label: 'Dourados (fantástico)' },
};
export const EYE_SHAPE_INFO: OptionMap<typeof E.EYE_SHAPE_IDS> = {
  almond: { label: 'Amendoados' }, round: { label: 'Redondos' }, hooded: { label: 'Encapuzados' }, monolid: { label: 'Monopálpebra' },
  upturned: { label: 'Puxados para cima' }, downturned: { label: 'Caídos' }, 'deep-set': { label: 'Fundos' },
};
export const HAIR_COLOR_INFO: OptionMap<typeof E.HAIR_COLOR_IDS> = {
  black: { label: 'Negros' }, 'dark-brown': { label: 'Castanho-escuros' }, brown: { label: 'Castanhos' }, 'light-brown': { label: 'Castanho-claros' },
  red: { label: 'Ruivos' }, auburn: { label: 'Acobreados' }, blonde: { label: 'Loiros' }, platinum: { label: 'Platinados' }, grey: { label: 'Grisalhos' },
  white: { label: 'Brancos' }, silver: { label: 'Prateados naturais (fantástico)' }, blue: { label: 'Azuis (fantástico)' }, pink: { label: 'Rosa (fantástico)' },
  green: { label: 'Verdes (fantástico)' }, violet: { label: 'Violeta (fantástico)' },
};
export const HAIR_LENGTH_INFO: OptionMap<typeof E.HAIR_LENGTH_IDS> = {
  bald: { label: 'Raspado' }, 'very-short': { label: 'Muito curto' }, short: { label: 'Curto' }, medium: { label: 'Médio' }, long: { label: 'Longo' }, 'very-long': { label: 'Muito longo' },
};
export const HAIR_STYLE_INFO: OptionMap<typeof E.HAIR_STYLE_IDS> = {
  loose: { label: 'Solto' }, tied: { label: 'Preso' }, braided: { label: 'Trançado' }, 'curly-volume': { label: 'Volumoso' }, cropped: { label: 'Aparado' },
  locs: { label: 'Dreads' }, bun: { label: 'Coque' }, fringe: { label: 'Com franja' }, messy: { label: 'Despenteado' },
};
export const HAIR_TEXTURE_INFO: OptionMap<typeof E.HAIR_TEXTURE_IDS> = {
  straight: { label: 'Liso' }, wavy: { label: 'Ondulado' }, curly: { label: 'Cacheado' }, coily: { label: 'Crespo' },
};
export const SKIN_TONE_INFO: OptionMap<typeof E.SKIN_TONE_IDS> = {
  'very-pale': { label: 'Muito pálida' }, pale: { label: 'Pálida' }, fair: { label: 'Clara' }, 'light-brown': { label: 'Morena clara' }, olive: { label: 'Oliva' },
  tan: { label: 'Bronzeada' }, brown: { label: 'Morena' }, 'dark-brown': { label: 'Marrom-escura' }, deep: { label: 'Retinta' },
};
export const FACE_SHAPE_INFO: OptionMap<typeof E.FACE_SHAPE_IDS> = {
  oval: { label: 'Oval' }, round: { label: 'Redondo' }, square: { label: 'Quadrado' }, heart: { label: 'Coração' }, long: { label: 'Alongado' }, diamond: { label: 'Diamante' },
};
export const BUILD_INFO: OptionMap<typeof E.BUILD_IDS> = {
  slender: { label: 'Esguia' }, lean: { label: 'Magra' }, average: { label: 'Média' }, athletic: { label: 'Atlética' }, stocky: { label: 'Robusta' }, heavy: { label: 'Corpulenta' },
};

export const ANCESTRY_INFO: OptionMap<typeof E.ANCESTRY_IDS> = {
  'muggle-born': { label: 'Nascido trouxa', description: 'Pais sem magia conhecida. Pouco conhecimento inicial da sociedade bruxa e familiaridade com o mundo trouxa. Nenhuma penalidade ao potencial mágico.' },
  'half-blood': { label: 'Mestiço', description: 'Ascendência bruxa e trouxa. As circunstâncias dependem do histórico da família.' },
  'pure-blood': { label: 'Sangue puro', description: 'Ascendência bruxa conhecida: familiaridade cultural, tradições e contatos. Nenhum bônus de poder mágico.' },
  unknown: { label: 'Origem desconhecida', description: 'O personagem não conhece a própria ascendência; ela poderá ser descoberta na campanha.' },
  custom: { label: 'Origem personalizada', description: 'Descreva circunstâncias próprias.' },
};
export const FAMILY_CONDITION_INFO: OptionMap<typeof E.FAMILY_CONDITION_IDS> = {
  orphan: { label: 'Órfão' }, adopted: { label: 'Adotado' }, 'raised-by-relatives': { label: 'Criado por parentes' }, 'raised-by-muggles': { label: 'Criado por trouxas' },
  'raised-by-wizards': { label: 'Criado por bruxos' }, 'divided-family': { label: 'Família dividida' }, 'unknown-family': { label: 'Família desconhecida' },
  'traditional-family': { label: 'Família tradicional' }, 'multicultural-family': { label: 'Família multicultural' },
};
export const FAMILY_CLIMATE_INFO: OptionMap<typeof E.FAMILY_CLIMATE_IDS> = {
  united: { label: 'Unida' }, affectionate: { label: 'Afetuosa' }, reserved: { label: 'Reservada' }, conflicted: { label: 'Conflituosa' }, distant: { label: 'Distante' },
  strict: { label: 'Rigorosa' }, protective: { label: 'Protetora' }, unstable: { label: 'Desestruturada' }, custom: { label: 'Personalizada' },
};
export const FAMILY_SETUP_INFO: OptionMap<typeof E.FAMILY_SETUP_IDS> = {
  generated: { label: 'Gerada automaticamente', description: 'A família é sorteada a partir da semente, respeitando origem e condições.' },
  partial: { label: 'Parcialmente personalizada', description: 'Gere a família e edite os membros que quiser.' },
  custom: { label: 'Totalmente personalizada', description: 'Adicione cada familiar manualmente.' },
};
export const KINSHIP_INFO: OptionMap<typeof E.KINSHIP_IDS> = {
  father: { label: 'Pai' }, mother: { label: 'Mãe' }, 'adoptive-father': { label: 'Pai adotivo' }, 'adoptive-mother': { label: 'Mãe adotiva' },
  brother: { label: 'Irmão' }, sister: { label: 'Irmã' }, sibling: { label: 'Irmane' }, grandfather: { label: 'Avô' }, grandmother: { label: 'Avó' },
  uncle: { label: 'Tio' }, aunt: { label: 'Tia' }, guardian: { label: 'Responsável' }, other: { label: 'Outro familiar' },
};
export const MAGICAL_STATUS_INFO: OptionMap<typeof E.MAGICAL_STATUS_IDS> = {
  muggle: { label: 'Trouxa' }, 'witch-wizard': { label: 'Bruxo(a)' }, squib: { label: 'Aborto' }, unknown: { label: 'Desconhecida' }, other: { label: 'Outra' },
};
export const LIFE_STATUS_INFO: OptionMap<typeof E.LIFE_STATUS_IDS> = {
  alive: { label: 'Vivo(a)' }, deceased: { label: 'Falecido(a)' }, missing: { label: 'Desaparecido(a)' }, unknown: { label: 'Desconhecido' },
};
export const BOND_INFO: OptionMap<typeof E.BOND_IDS> = {
  'very-close': { label: 'Muito próxima' }, close: { label: 'Próxima' }, neutral: { label: 'Neutra' }, distant: { label: 'Distante' },
  tense: { label: 'Tensa' }, hostile: { label: 'Hostil' }, unknown: { label: 'Desconhecida' },
};
export const SOCIOECONOMIC_INFO: OptionMap<typeof E.SOCIOECONOMIC_IDS> = {
  destitute: { label: 'Miserável' }, poor: { label: 'Pobre' }, humble: { label: 'Humilde' }, middle: { label: 'Classe média' }, comfortable: { label: 'Confortável' },
  rich: { label: 'Rica' }, 'very-rich': { label: 'Muito rica' }, aristocratic: { label: 'Aristocrática' }, custom: { label: 'Personalizada' },
};

export const TRAIT_INFO: OptionMap<typeof E.TRAIT_IDS> = {
  curiosity: { label: 'Curiosidade' }, ambition: { label: 'Ambição' }, courage: { label: 'Coragem' }, prudence: { label: 'Prudência' },
  empathy: { label: 'Empatia' }, discipline: { label: 'Disciplina' }, creativity: { label: 'Criatividade' }, sociability: { label: 'Sociabilidade' },
  competitiveness: { label: 'Competitividade' }, patience: { label: 'Paciência' }, loyalty: { label: 'Lealdade' }, independence: { label: 'Independência' },
  honesty: { label: 'Honestidade' }, selfControl: { label: 'Autocontrole' }, persistence: { label: 'Persistência' }, humility: { label: 'Humildade' },
};
export const VALUE_INFO: OptionMap<typeof E.VALUE_IDS> = {
  family: { label: 'Família' }, knowledge: { label: 'Conhecimento' }, freedom: { label: 'Liberdade' }, justice: { label: 'Justiça' }, power: { label: 'Poder' },
  loyalty: { label: 'Lealdade' }, friendship: { label: 'Amizade' }, independence: { label: 'Independência' }, wealth: { label: 'Riqueza' },
  recognition: { label: 'Reconhecimento' }, discovery: { label: 'Descoberta' }, protection: { label: 'Proteção' }, tradition: { label: 'Tradição' }, equality: { label: 'Igualdade' },
};
export const FEAR_INFO: OptionMap<typeof E.FEAR_IDS> = {
  'losing-loved-ones': { label: 'Perder pessoas importantes' }, failure: { label: 'Fracassar' }, rejection: { label: 'Ser rejeitado' },
  'losing-freedom': { label: 'Perder a liberdade' }, 'being-forgotten': { label: 'Ser esquecido' }, death: { label: 'Morrer' },
  incapacity: { label: 'Tornar-se incapaz' }, 'none-declared': { label: 'Não possuir medo declarado' },
};
export const MOTIVATION_INFO: OptionMap<typeof E.MOTIVATION_IDS> = {
  'learn-magic': { label: 'Aprender tudo sobre magia' }, duelist: { label: 'Tornar-se um grande duelista' }, 'build-family': { label: 'Construir uma família' },
  'overcome-poverty': { label: 'Superar dificuldades financeiras' }, 'protect-people': { label: 'Proteger pessoas' }, 'create-inventions': { label: 'Criar invenções' },
  'explore-world': { label: 'Explorar o mundo' }, 'become-famous': { label: 'Tornar-se famoso' }, 'forbidden-knowledge': { label: 'Buscar conhecimento proibido' },
  'discover-origin': { label: 'Descobrir a própria origem' }, 'quiet-life': { label: 'Viver tranquilamente' },
  'story-reveals': { label: 'Minha história revelará minhas ambições' },
};

export const RARITY_INFO: OptionMap<typeof E.RARITY_IDS> = {
  common: { label: 'Comum' }, uncommon: { label: 'Incomum' }, rare: { label: 'Rara' }, 'very-rare': { label: 'Muito rara' }, legendary: { label: 'Lendária' },
};
export const TALENT_CATEGORY_INFO: OptionMap<typeof E.TALENT_CATEGORY_IDS> = {
  'canon-innate': { label: 'Talento canônico inato' }, predisposition: { label: 'Predisposição natural' },
  custom: { label: 'Talento personalizado' }, 'rare-trait': { label: 'Característica mágica rara' },
};
export const SOURCE_CLASS_INFO: OptionMap<typeof E.SOURCE_CLASS_IDS> = {
  canon: { label: 'Cânone' }, 'official-supplement': { label: 'Oficial complementar' }, original: { label: 'Original do jogo' },
};
export const MANIFESTATION_INFO: OptionMap<typeof E.MANIFESTATION_IDS> = {
  latent: { label: 'Latente' }, emerging: { label: 'Em manifestação' }, manifested: { label: 'Manifestado' },
};
export const POTENTIAL_INFO: OptionMap<typeof E.POTENTIAL_IDS> = {
  limited: { label: 'Limitado', description: 'Possui limites de desenvolvimento definidos pelas regras da campanha.' },
  common: { label: 'Comum', description: 'Perfil ordinário de desenvolvimento.' },
  elevated: { label: 'Elevado', description: 'Maior capacidade de desenvolvimento a longo prazo.' },
  exceptional: { label: 'Excepcional', description: 'Possibilidades de desenvolvimento extraordinárias.' },
  unlimited: { label: 'Ilimitado', description: 'Seu personagem não possui um teto absoluto de desenvolvimento. Isso não aumenta automaticamente sua velocidade de aprendizado nem suas capacidades iniciais.' },
  custom: { label: 'Personalizado', description: 'Defina um teto próprio (ou nenhum) e anotações.' },
};
export const AFFINITY_AREA_INFO: OptionMap<typeof E.AFFINITY_AREA_IDS> = {
  charms: { label: 'Feitiços' }, transfiguration: { label: 'Transfiguração' }, potions: { label: 'Poções' }, herbology: { label: 'Herbologia' },
  defense: { label: 'Defesa mágica' }, 'mind-magic': { label: 'Magia mental' }, 'ancient-magic': { label: 'Magia antiga' }, alchemy: { label: 'Alquimia' },
  runes: { label: 'Runas' }, arithmancy: { label: 'Aritmancia' }, flying: { label: 'Voo' }, creatures: { label: 'Criaturas' }, healing: { label: 'Cura' },
  artificery: { label: 'Artificiaria' }, nonverbal: { label: 'Magia não verbal' }, wandless: { label: 'Magia sem varinha' },
};
export const AFFINITY_LEVEL_LABEL: Record<string, string> = {
  '-2': 'Grande dificuldade', '-1': 'Dificuldade', '0': 'Neutra', '1': 'Facilidade', '2': 'Grande facilidade',
};
export const ATTRIBUTE_INFO: OptionMap<typeof E.ATTRIBUTE_IDS> = {
  magicalPower: { label: 'Poder mágico' }, magicalReserve: { label: 'Reserva mágica' }, magicalControl: { label: 'Controle mágico' },
  intelligence: { label: 'Inteligência' }, wisdom: { label: 'Sabedoria' }, perception: { label: 'Percepção' }, agility: { label: 'Agilidade' },
  constitution: { label: 'Constituição' }, willpower: { label: 'Vontade' }, charisma: { label: 'Carisma' }, magicalAffinity: { label: 'Afinidade mágica' }, luck: { label: 'Sorte' },
};
export const ATTRIBUTE_METHOD_INFO: OptionMap<typeof E.ATTRIBUTE_METHOD_IDS> = {
  absolute: { label: 'Início absoluto', description: 'Todos os doze atributos começam em 1 (total 12). Nenhum domínio é concedido.' },
  balanced: { label: 'Início equilibrado', description: 'Valores provisórios adequados à idade escolhida (documentados em GAME_RULES.md).' },
  'point-buy': { label: 'Distribuição de pontos', description: 'Você distribui um orçamento de pontos entre os atributos.' },
  random: { label: 'Aleatório', description: 'Sorteados dentro dos limites da campanha, usando a semente.' },
  custom: { label: 'Personalizado', description: 'Você define cada valor dentro dos limites das regras.' },
};
export const KNOWLEDGE_LEVEL_INFO: OptionMap<typeof E.KNOWLEDGE_LEVEL_IDS> = {
  none: { label: 'Nenhum conhecimento mágico' }, 'basic-society': { label: 'Conhecimento básico sobre a sociedade bruxa' },
  family: { label: 'Conhecimento familiar' }, 'home-education': { label: 'Educação mágica doméstica' }, 'prior-school': { label: 'Educação escolar anterior' },
  professional: { label: 'Formação profissional' }, custom: { label: 'Conhecimento personalizado' },
};
export const SCHOOL_INFO: OptionMap<typeof E.SCHOOL_IDS> = {
  hogwarts: { label: 'Hogwarts', description: 'Primeira escola com conteúdo completo (etapa 10).' },
  castelobruxo: { label: 'Castelobruxo', description: 'Expansão futura: ainda sem conteúdo jogável.' },
  beauxbatons: { label: 'Beauxbatons', description: 'Expansão futura: ainda sem conteúdo jogável.' },
  durmstrang: { label: 'Durmstrang', description: 'Expansão futura: ainda sem conteúdo jogável.' },
  ilvermorny: { label: 'Ilvermorny', description: 'Expansão futura: ainda sem conteúdo jogável.' },
  mahoutokoro: { label: 'Mahoutokoro', description: 'Expansão futura: ainda sem conteúdo jogável.' },
  uagadou: { label: 'Uagadou', description: 'Expansão futura: ainda sem conteúdo jogável.' },
  koldovstoretz: { label: 'Koldovstoretz', description: 'Expansão futura: ainda sem conteúdo jogável.' },
  'home-education': { label: 'Educação doméstica' }, custom: { label: 'Instituição personalizada' }, none: { label: 'Nenhuma instituição' },
};
export const HOUSE_PREFERENCE_INFO: OptionMap<typeof E.HOUSE_PREFERENCE_IDS> = {
  'sorting-hat': { label: 'Deixar o Chapéu Seletor decidir' }, gryffindor: { label: 'Preferência por Grifinória' }, slytherin: { label: 'Preferência por Sonserina' },
  ravenclaw: { label: 'Preferência por Corvinal' }, hufflepuff: { label: 'Preferência por Lufa-Lufa' },
  'direct-choice': { label: 'Escolha direta (somente sandbox/personalizado)' }, 'no-preference': { label: 'Sem preferência' },
};
export const SCENARIO_INFO: OptionMap<typeof E.SCENARIO_IDS> = {
  'home-before-magic': { label: 'Em casa, antes de descobrir a magia' }, 'receiving-letter': { label: 'Recebendo a carta da escola' },
  'preparing-supplies': { label: 'Preparando-se para comprar materiais' }, 'diagon-alley': { label: 'Visitando o Beco Diagonal' },
  'hogwarts-express': { label: 'Embarcando no Expresso de Hogwarts' }, 'arriving-castle': { label: 'Chegando ao castelo' },
  'later-school-year': { label: 'Durante um ano escolar posterior' }, 'after-graduation': { label: 'Após a formatura' },
  'starting-profession': { label: 'Iniciando uma profissão' }, 'family-residence': { label: 'Em uma residência familiar' }, custom: { label: 'Localização personalizada' },
};
export const WAND_STATUS_INFO: OptionMap<typeof E.WAND_STATUS_IDS> = {
  none: { label: 'Ainda não possui' }, 'during-story': { label: 'Será escolhida durante a história' }, previous: { label: 'Possui uma varinha anterior' }, custom: { label: 'Configuração personalizada' },
};
export const PATRONUS_STATUS_INFO: OptionMap<typeof E.PATRONUS_STATUS_IDS> = {
  unknown: { label: 'Forma desconhecida' }, preferred: { label: 'Forma preferida' }, custom: { label: 'Forma personalizada' },
};
export const ANIMAGUS_STATUS_INFO: OptionMap<typeof E.ANIMAGUS_STATUS_IDS> = {
  'no-interest': { label: 'Sem interesse inicial' }, 'wants-to-learn': { label: 'Interesse em aprender' }, 'desired-form': { label: 'Forma desejada' },
  'previous-history': { label: 'Histórico anterior (quando compatível)' },
};
export const COMPANION_STATUS_INFO: OptionMap<typeof E.COMPANION_STATUS_IDS> = {
  none: { label: 'Nenhum companheiro' }, 'wants-owl': { label: 'Interesse em adquirir uma coruja' }, 'wants-cat': { label: 'Interesse em adquirir um gato' },
  'wants-toad': { label: 'Interesse em adquirir um sapo' }, existing: { label: 'Companheiro já existente' }, custom: { label: 'Preferência personalizada' },
};
export const LOCK_INFO: OptionMap<typeof E.GENERATOR_LOCK_IDS> = {
  name: { label: 'Nome' }, nationality: { label: 'Nacionalidade' }, appearance: { label: 'Aparência' }, family: { label: 'Família e origem' },
  personality: { label: 'Personalidade' }, talents: { label: 'Talentos' }, potential: { label: 'Potencial' }, affinities: { label: 'Afinidades' },
  attributes: { label: 'Atributos' }, motivations: { label: 'Ambições' }, context: { label: 'Contexto inicial' },
};

/** Etapa em que cada regra passa a ter efeito real (exibido como "ainda não aplicada"). */
export const RULE_APPLIES_AT: Record<string, number> = {
  progression: 3, difficulty: 6, canonFidelity: 7, historyChanges: 8, mortality: 19, aging: 19, economy: 16, relationships: 9,
  npcAutonomy: 9, eventFrequency: 8, originalMagic: 15, customTalents: 2, metaKnowledge: 6, spoilers: 7, saving: 5,
  narrativeFreedom: 6, persistentInjuries: 12, limitedResources: 16, narrative: 6,
};
