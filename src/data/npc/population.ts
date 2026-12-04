/**
 * População procedural (etapa 9, §117–§120). Pessoas genéricas do mundo que não estão na biblioteca
 * de lore: colegas de casa, funcionários, moradores. Nomes ORIGINAIS e combinados de listas amplas;
 * nada é apresentado como canônico. Só quem ganha relevância vira NPC individual; o resto existe
 * como coorte agregada (contagens por casa e ano), sem inventar histórias.
 */
export const GIVEN_NAMES = [
  'Ada', 'Alfie', 'Amara', 'Arthur', 'Bea', 'Benedict', 'Cassia', 'Cedric', 'Clara', 'Dara', 'Edmund', 'Elsie', 'Ewan', 'Faith', 'Felix', 'Freya', 'Gideon',
  'Greta', 'Hamish', 'Hazel', 'Idris', 'Imogen', 'Isaac', 'Ivy', 'Jasper', 'Juno', 'Kit', 'Leah', 'Leon', 'Lottie', 'Maeve', 'Malik', 'Mira', 'Niamh', 'Noor',
  'Orla', 'Owen', 'Philippa', 'Quentin', 'Rhea', 'Rory', 'Sage', 'Silas', 'Talia', 'Tobias', 'Una', 'Vera', 'Wren', 'Yara', 'Zachary', 'Rowan', 'Morgan', 'Robin',
] as const;
export const FAMILY_NAMES = [
  'Ashdown', 'Bramble', 'Carrow-Hythe', 'Dunmore', 'Elwood', 'Fairweather', 'Galloway', 'Hollins', 'Ingram', 'Jessop', 'Kettering', 'Lindqvist', 'Marsh', 'Northcott',
  'Okafor', 'Pembury', 'Quarrie', 'Rookwell', 'Sallow', 'Thistlewood', 'Underhill', 'Vance-Ord', 'Whitlock', 'Yardley', 'Zielinski', 'Abernathy', 'Belmonte', 'Castellanos',
] as const;
export const HOUSES = ['gryffindor', 'hufflepuff', 'ravenclaw', 'slytherin'] as const;
/** Alunos genéricos estimados por casa e ano (Hogwarts tem turmas pequenas). */
export const COHORT_SIZE = 8;
export const GENERATED_INTERESTS = ['studies', 'quidditch', 'books', 'creatures', 'jokes', 'gossip', 'chess', 'plants', 'potions', 'drawing', 'flying', 'food'] as const;
