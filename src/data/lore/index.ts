/**
 * Biblioteca canônica (etapa 7): todos os módulos de lore num só lugar. É grande; entra no app
 * só por `import()` (nunca no menu principal), via `engine/lore/library.ts`.
 *
 * Fonte principal: os sete livros (nível 1). Nenhum trecho das obras é copiado: os registros são
 * resumos originais; os nomes seguem a tradução brasileira e foram conferidos no texto.
 */
import { ADULT_CHARACTERS } from './characters/adults';
import { OTHER_CHARACTERS } from './characters/others';
import { STAFF_CHARACTERS } from './characters/staff';
import { STUDENT_CHARACTERS } from './characters/students';
import { LORE_LIBRARY_VERSION } from './build';
import { ARTIFACTS, BROOMS, CREATURES, CREATURE_INDIVIDUALS, CULTURE } from './world/beings';
import { EVENTS } from './world/events';
import { FAMILIES } from './world/families';
import { INSTITUTIONS } from './world/institutions';
import { LOCATIONS } from './world/locations';
import { DISCIPLINES, POTIONS, SPELLS, SUBSTANCES } from './world/magic';
import type { CharacterDefinition, FamilyDefinition, LoreEntity, LoreModule } from '@/types/lore';

export const CHARACTERS: CharacterDefinition[] = [...STUDENT_CHARACTERS, ...STAFF_CHARACTERS, ...ADULT_CHARACTERS, ...OTHER_CHARACTERS];

/** Membros das famílias derivados dos personagens (fonte única: `social.familyId`). */
function withMembers(families: FamilyDefinition[]): FamilyDefinition[] {
  return families.map((f) => ({ ...f, members: [...new Set([...f.members, ...CHARACTERS.filter((c) => c.social.familyId === f.id).map((c) => c.id)])] }));
}

export const LORE_MODULES: LoreModule[] = [
  { id: 'characters', version: LORE_LIBRARY_VERSION, entities: CHARACTERS, relations: [] },
  { id: 'world', version: LORE_LIBRARY_VERSION, entities: [...LOCATIONS, ...INSTITUTIONS, ...withMembers(FAMILIES), ...EVENTS], relations: [] },
  { id: 'magic', version: LORE_LIBRARY_VERSION, entities: [...DISCIPLINES, ...SPELLS, ...POTIONS, ...SUBSTANCES, ...CREATURES, ...CREATURE_INDIVIDUALS, ...ARTIFACTS, ...BROOMS, ...CULTURE], relations: [] },
];

export const LORE_ENTITIES: LoreEntity[] = LORE_MODULES.flatMap((m) => m.entities);
