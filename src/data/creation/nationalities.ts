/** Nacionalidades com idioma e cultura de nomes padrão. Dados puros. */
export interface NationalityDefinition {
  id: string;
  label: string;
  language: string;
  nameCultureId: string;
  /** Escola mais próxima no cânone (somente sugestão). */
  nearbySchool?: string;
}

export const NATIONALITIES: readonly NationalityDefinition[] = [
  { id: 'br', label: 'Brasil', language: 'Português', nameCultureId: 'lusophone', nearbySchool: 'castelobruxo' },
  { id: 'pt', label: 'Portugal', language: 'Português', nameCultureId: 'lusophone' },
  { id: 'gb', label: 'Reino Unido', language: 'Inglês', nameCultureId: 'british', nearbySchool: 'hogwarts' },
  { id: 'ie', label: 'Irlanda', language: 'Inglês', nameCultureId: 'irish', nearbySchool: 'hogwarts' },
  { id: 'fr', label: 'França', language: 'Francês', nameCultureId: 'french', nearbySchool: 'beauxbatons' },
  { id: 'de', label: 'Alemanha', language: 'Alemão', nameCultureId: 'german' },
  { id: 'bg', label: 'Bulgária', language: 'Búlgaro', nameCultureId: 'slavic', nearbySchool: 'durmstrang' },
  { id: 'ru', label: 'Rússia', language: 'Russo', nameCultureId: 'slavic', nearbySchool: 'koldovstoretz' },
  { id: 'us', label: 'Estados Unidos', language: 'Inglês', nameCultureId: 'british', nearbySchool: 'ilvermorny' },
  { id: 'mx', label: 'México', language: 'Espanhol', nameCultureId: 'hispanic' },
  { id: 'ar', label: 'Argentina', language: 'Espanhol', nameCultureId: 'hispanic' },
  { id: 'es', label: 'Espanha', language: 'Espanhol', nameCultureId: 'hispanic' },
  { id: 'it', label: 'Itália', language: 'Italiano', nameCultureId: 'italian' },
  { id: 'jp', label: 'Japão', language: 'Japonês', nameCultureId: 'japanese', nearbySchool: 'mahoutokoro' },
  { id: 'cn', label: 'China', language: 'Mandarim', nameCultureId: 'chinese' },
  { id: 'in', label: 'Índia', language: 'Hindi', nameCultureId: 'indian' },
  { id: 'ng', label: 'Nigéria', language: 'Inglês', nameCultureId: 'nigerian', nearbySchool: 'uagadou' },
  { id: 'eg', label: 'Egito', language: 'Árabe', nameCultureId: 'arabic' },
  { id: 'other', label: 'Outra', language: '', nameCultureId: 'british' },
];

export const findNationality = (id: string) => NATIONALITIES.find((n) => n.id === id);
