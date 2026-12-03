import { useMemo } from 'react';
import { AutomationPanel } from '@/components/time/AutomationPanel';
import { TimeProfilePanel, type TimeProfilePatch } from '@/components/time/TimeProfilePanel';
import { Panel } from '@/components/ui/Panel';
import type { TimeSim } from '@/engine/time/advance';
import { automationView } from '@/engine/time/presentation/advanceView';
import { profileView } from '@/engine/time/presentation/profileView';
import { useTimeActions } from '@/hooks/useTimeActions';
import type { AutomationSettings } from '@/services/validation/timeSchemas';

/** Aba "Automação": automação das rotinas, padrões de avanço e perfil temporal do personagem. */
export function AutomationSection({ sim }: { sim: TimeSim }) {
  const { run, pending } = useTimeActions();
  const automation = useMemo(() => automationView(sim), [sim]);
  const profile = useMemo(() => profileView({ time: sim.time, tc: sim.tc }), [sim]);

  const saveAutomation = (settings: AutomationSettings) =>
    void run('automation', (operationId) => ({ type: 'set-automation', operationId, automation: settings }), 'Automação salva.');

  const saveProfile = (patch: TimeProfilePatch) =>
    void run('profile', (operationId) => ({ type: 'set-profile', operationId, characterId: profile.characterId, patch }), 'Perfil temporal salvo. O plano do dia foi recalculado.');

  return (
    <div className="flex flex-col gap-5">
      <Panel title="Automação das rotinas e dos avanços">
        <AutomationPanel view={automation} onSave={saveAutomation} busy={pending === 'automation'} />
      </Panel>
      <Panel title="Perfil temporal do personagem">
        <TimeProfilePanel profile={profile} onSave={saveProfile} busy={pending === 'profile'} />
      </Panel>
    </div>
  );
}
