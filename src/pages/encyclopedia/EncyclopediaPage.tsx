import { MenuLayout } from '@/components/layout/MenuLayout';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EncyclopediaView } from './EncyclopediaView';

export function EncyclopediaPage() {
  return (
    <MenuLayout eyebrow="Banco de conhecimento" title="Enciclopédia" width="lg">
      <EncyclopediaView />
    </MenuLayout>
  );
}

export function InGameEncyclopediaPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <SectionHeader as="h1" eyebrow="Mundo" title="Enciclopédia" className="mb-6" />
      <EncyclopediaView inGame />
    </div>
  );
}
