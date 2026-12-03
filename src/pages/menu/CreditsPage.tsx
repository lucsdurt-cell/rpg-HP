import { APP_NAME, APP_VERSION, stageLabel } from '@/app/meta';
import { MenuLayout } from '@/components/layout/MenuLayout';
import { OrnamentDivider } from '@/components/decor/OrnamentDivider';

const LIBS = [
  ['React, React DOM', 'MIT'],
  ['React Router', 'MIT'],
  ['Zustand', 'MIT'],
  ['Zod', 'MIT'],
  ['Tailwind CSS', 'MIT'],
  ['Vite, Vitest', 'MIT'],
  ['Lucide (ícones)', 'ISC'],
  ['Fontsource (empacotamento das fontes)', 'MIT'],
] as const;

const FONTS = ['Cinzel', 'Cormorant Garamond', 'Lora', 'Inter'];

export function CreditsPage() {
  return (
    <MenuLayout eyebrow="Créditos" title={APP_NAME} description={`Versão ${APP_VERSION} · ${stageLabel()}`}>
      <div className="space-y-6 text-[0.95rem] leading-relaxed">
        <section aria-labelledby="credits-project">
          <h2 id="credits-project" className="font-display text-lg text-accent-strong">O projeto</h2>
          <p className="mt-2 text-ink-muted">
            RPG narrativo de navegador e simulador de vida bruxa, desenvolvido como projeto de fã para uso pessoal, sem qualquer
            finalidade comercial.
          </p>
        </section>
        <section aria-labelledby="credits-rights">
          <h2 id="credits-rights" className="font-display text-lg text-accent-strong">Direitos e aviso legal</h2>
          <p className="mt-2 text-ink-muted">
            Harry Potter, Wizarding World e todos os nomes, personagens e elementos relacionados são marcas e propriedade de seus
            respectivos titulares (J.K. Rowling e Warner Bros. Entertainment Inc.). Este projeto não é afiliado, endossado ou
            patrocinado por eles. Nenhuma imagem oficial dos filmes é utilizada: ilustrações e ornamentos são composições originais em
            SVG e CSS.
          </p>
        </section>
        <OrnamentDivider />
        <section aria-labelledby="credits-fonts">
          <h2 id="credits-fonts" className="font-display text-lg text-accent-strong">Tipografia</h2>
          <p className="mt-2 text-ink-muted">
            {FONTS.join(', ')} — todas sob a SIL Open Font License 1.1, servidas localmente (sem dependência de serviços externos).
          </p>
        </section>
        <section aria-labelledby="credits-libs">
          <h2 id="credits-libs" className="font-display text-lg text-accent-strong">Bibliotecas de código aberto</h2>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {LIBS.map(([name, license]) => (
              <li key={name} className="flex justify-between gap-3 border-b border-line/60 py-1">
                <span className="text-ink">{name}</span>
                <span className="text-ink-muted">{license}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </MenuLayout>
  );
}
