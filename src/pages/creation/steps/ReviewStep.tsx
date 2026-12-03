import { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CharacterSheetView } from '@/components/character/CharacterSheetView';
import { FormSection } from '@/components/forms/FormSection';
import { Button } from '@/components/ui/Button';
import { buildCampaign } from '@/engine/creation/buildCampaign';
import type { IssueSeverity } from '@/engine/creation/issues';
import { sheetFromDraft } from '@/engine/creation/sheet';
import { hasBlockingErrors, validateDraft } from '@/engine/creation/validation';
import { useCampaignStore } from '@/stores/campaignStore';
import { useCreationStore } from '@/stores/creationStore';
import { IssueList } from '../IssueList';
import { SEVERITY_INFO } from '../issueSeverity';
import { useDraftEditor } from '../useDraftEditor';

const ORDER: IssueSeverity[] = ['error', 'warning', 'unusual', 'future'];

export function ReviewStep() {
  const { draft } = useDraftEditor();
  const navigate = useNavigate();
  const issues = useMemo(() => validateDraft(draft), [draft]);
  const sections = useMemo(() => sheetFromDraft(draft), [draft]);
  const blocked = hasBlockingErrors(issues);
  const [starting, setStarting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const start = async () => {
    setStarting(true);
    setFailure(null);
    const result = buildCampaign(draft);
    if (!result.ok) {
      setFailure(result.issues.filter((i) => i.severity === 'error').map((i) => i.message).join(' '));
      setStarting(false);
      return;
    }
    try {
      await useCampaignStore.getState().start(result.campaign);
      useCreationStore.getState().complete();
      navigate('/campanha', { replace: true });
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Não foi possível salvar a campanha.');
      setStarting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <FormSection title="Ficha completa" description="Confira tudo antes de iniciar. Você pode voltar a qualquer seção.">
        <CharacterSheetView sections={sections} editBase="/nova-campanha" />
      </FormSection>

      <FormSection title="Verificação" description="Erros impeditivos precisam ser corrigidos; os demais itens são informativos.">
        {ORDER.map((sev) => {
          const group = issues.filter((i) => i.severity === sev);
          if (group.length === 0) return null;
          return (
            <div key={sev}>
              <h4 className="mb-2 text-sm font-semibold text-ink">{SEVERITY_INFO[sev].label} ({group.length})</h4>
              <IssueList issues={group} linkSteps={sev !== 'future'} />
            </div>
          );
        })}
        {!issues.some((i) => i.severity === 'error') && <p className="text-sm text-restore">Nenhum erro impeditivo.</p>}
      </FormSection>

      <div className="flex flex-col items-start gap-2 border-t border-line pt-5">
        <Button variant="primary" size="lg" leftIcon={<Play aria-hidden className="size-4" />} disabled={blocked} loading={starting} onClick={() => void start()}>
          Iniciar campanha
        </Button>
        <p className="text-xs text-ink-muted">
          {blocked ? 'Corrija os erros impeditivos para iniciar.' : 'A campanha será salva neste navegador e aberta no painel principal.'}
        </p>
        {failure && <p role="alert" className="text-sm text-danger">{failure}</p>}
      </div>
    </div>
  );
}
