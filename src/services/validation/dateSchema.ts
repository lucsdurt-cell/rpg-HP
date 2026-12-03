import { z } from 'zod';
import { isValidGameDate } from '@/engine/creation/dates';

/** Data do mundo do jogo (ano/mês/dia) validada. Arquivo separado para evitar ciclos de importação. */
export const gameDateSchema = z
  .object({
    year: z.number().int().min(1).max(9999),
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
  })
  .refine(isValidGameDate, { message: 'Data inexistente' });
