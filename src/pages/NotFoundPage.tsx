import { Link } from 'react-router-dom';
import { MenuLayout } from '@/components/layout/MenuLayout';
import { buttonClasses } from '@/components/ui/buttonStyles';

export function NotFoundPage() {
  return (
    <MenuLayout title="Caminho desconhecido" eyebrow="Erro 404">
      <p className="text-ink-muted">Este corredor não leva a lugar algum. Talvez as escadas tenham mudado de posição.</p>
      <Link to="/" className={`${buttonClasses('primary')} mt-6`}>
        Voltar ao menu principal
      </Link>
    </MenuLayout>
  );
}
