import { useState } from 'react';
import { BookMarked, CheckCircle2, Compass, Hourglass, Plus, ScrollText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { demoChoiceAcknowledgement, demoSubmitCustomAction, DEMO_RESOLUTION_NOTICE } from '@/data/demo/demoActions';
import { useGameOutlet } from '@/components/layout/GameOutletContext';
import { DemoBanner } from '@/components/layout/DemoBanner';
import { ChoiceList } from '@/components/narrative/ChoiceList';
import { CustomActionInput } from '@/components/narrative/CustomActionInput';
import { NarrativeChapter } from '@/components/narrative/NarrativeChapter';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { EmptyState } from '@/components/feedback/EmptyState';
import type { NarrativeChoice } from '@/types/domain';

/** Painel narrativo central ("História"). */
export function StoryPage() {
  const { view } = useGameOutlet();
  const [ack, setAck] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!view.chapter) {
    return (
      <div className="mx-auto max-w-[var(--ww-reading-max)]">
        <EmptyState
          icon={<BookMarked />}
          title="Nenhuma campanha ativa"
          description="Não há capítulos para exibir. Crie uma campanha ou carregue uma campanha salva."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/nova-campanha" className={buttonClasses('primary')}>
                <Plus aria-hidden className="size-4" /> Nova campanha
              </Link>
              <Link to="/demo" className={buttonClasses('secondary')}>
                <Compass aria-hidden className="size-4" /> Explorar demonstração
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  if (!view.isDemo) {
    // Campanha real: apenas a apresentação inicial. Escolhas e ação livre: etapa 6.
    return (
      <NarrativeChapter
        chapter={view.chapter}
        footer={
          <section aria-labelledby="next-title" className="flex flex-col items-center gap-3 text-center">
            <h2 id="next-title" className="font-display text-sm uppercase tracking-[0.24em] text-accent">
              Próximos passos
            </h2>
            <p className="flex max-w-prose items-start gap-2 text-sm text-ink-muted">
              <Hourglass aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>
                Sua campanha foi criada e salva neste navegador. O mestre de RPG, os capítulos jogáveis, as escolhas e as ações
                personalizadas serão implementados na etapa 6. Nenhuma ação é simulada aqui.
              </span>
            </p>
            <Link to="ficha" className={buttonClasses('secondary')}>
              <ScrollText aria-hidden className="size-4" /> Ver ficha de personagem
            </Link>
          </section>
        }
      />
    );
  }

  // Demonstração: confirmações locais, sem consequências.
  const onChoose = (choice: NarrativeChoice, label: string) => {
    setSelectedId(choice.id);
    setAck(demoChoiceAcknowledgement(label, choice.title));
  };

  const onCustomAction = async (text: string) => {
    const message = await demoSubmitCustomAction(text);
    setSelectedId(null);
    setAck(message);
  };

  return (
    <NarrativeChapter
      chapter={view.chapter}
      banner={view.isDemo ? <DemoBanner /> : undefined}
      footer={
        <section aria-labelledby="choices-title" className="flex flex-col gap-5">
          <h2 id="choices-title" className="text-center font-display text-sm uppercase tracking-[0.24em] text-accent">
            O que você faz?
          </h2>
          <ChoiceList choices={view.chapter.choices} onChoose={onChoose} selectedId={selectedId} />
          <div aria-live="polite" role="status">
            {ack && (
              <p className="flex items-start gap-2 rounded-ww border border-restore/60 bg-restore/10 px-3 py-2 text-sm text-ink">
                <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-restore" />
                <span>{ack}</span>
              </p>
            )}
          </div>
          {view.chapter.allowCustomAction && (
            <CustomActionInput onSubmit={onCustomAction} helpText={`Demonstração: o envio apenas confirma o funcionamento do componente. ${DEMO_RESOLUTION_NOTICE}`} />
          )}
        </section>
      }
    />
  );
}
