import { MenuLayout } from '@/components/layout/MenuLayout';
import { ImportFlow } from '../saves/ImportFlow';

export function ImportPage() {
  return (
    <MenuLayout eyebrow="Importar campanha" title="Importar arquivo de campanha">
      <ImportFlow />
    </MenuLayout>
  );
}
