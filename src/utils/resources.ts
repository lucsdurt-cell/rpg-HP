import type { ResourceView } from '@/types/view';
import { percent } from './format';

/** Descrição textual do estado (não depender só de cor). */
export function resourceStateLabel(resource: ResourceView): string {
  const pct = percent(resource.current, resource.max);
  const effective = resource.invert ? 100 - pct : pct;
  if (effective >= 75) return resource.invert ? 'baixa' : 'boa';
  if (effective >= 40) return 'moderada';
  if (effective >= 15) return resource.invert ? 'alta' : 'baixa';
  return 'crítica';
}
