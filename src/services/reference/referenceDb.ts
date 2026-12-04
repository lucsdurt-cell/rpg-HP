/**
 * Banco local dos livros de referência (etapa 7G). Separado dos salvamentos: apagar livros nunca toca
 * em campanhas, e nada daqui entra em exportações, backups ou no repositório.
 */
import Dexie, { type Table } from 'dexie';

export const REFERENCE_SCHEMA_VERSION = 1;

export interface ReferenceBookRow {
  no: number;
  title: string;
  fileName: string;
  chars: number;
  chunks: number;
  chapters: number;
  importedAt: string;
  schemaVersion: number;
}

export interface ReferenceChunkRow {
  /** `${no}:${idx}` */
  id: string;
  no: number;
  idx: number;
  chapter: number;
  text: string;
  terms: string[];
}

export class ReferenceDatabase extends Dexie {
  books!: Table<ReferenceBookRow, number>;
  chunks!: Table<ReferenceChunkRow, string>;

  constructor(name = 'wwrpg-reference') {
    super(name);
    this.version(1).stores({ books: 'no', chunks: 'id, no, *terms' });
  }
}

let db: ReferenceDatabase | null = null;
export function referenceDb(): ReferenceDatabase {
  db ??= new ReferenceDatabase();
  return db;
}
