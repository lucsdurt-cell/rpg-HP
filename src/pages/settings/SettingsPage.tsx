import { MenuLayout } from '@/components/layout/MenuLayout';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SettingsPanel } from './SettingsPanel';

/** Configurações acessadas pelo menu principal. */
export function SettingsPage() {
  return (
    <MenuLayout eyebrow="Sistema" title="Configurações">
      <SettingsPanel />
    </MenuLayout>
  );
}

/** Configurações dentro do painel de jogo. */
export function InGameSettingsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <SectionHeader as="h1" eyebrow="Sistema" title="Configurações" className="mb-6" />
      <SettingsPanel />
    </div>
  );
}
