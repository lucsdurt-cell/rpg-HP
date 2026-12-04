import { FlaskConical, Gauge, HardDrive, Music, RotateCcw, Scale, BellRing } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { READING_LINE_IDS, READING_LINE_LABEL, READING_WIDTH_IDS, READING_WIDTH_LABEL, THEMES, THEME_LABEL, type Preferences } from '@/services/validation/preferencesSchema';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUiStore } from '@/stores/uiStore';
import { AiProviderSection } from './AiProviderSection';
import { NarrativePrefsSection } from './NarrativePrefsSection';
import { ReferenceBooksSection } from './ReferenceBooksSection';

const FUTURE = [
  { icon: <Gauge />, title: 'Dificuldade', stage: 2 },
  { icon: <Scale />, title: 'Regras da campanha', stage: 2 },
  { icon: <HardDrive />, title: 'Salvamento', stage: 5 },
  { icon: <BellRing />, title: 'Notificações de acontecimentos', stage: 8 },
  { icon: <Music />, title: 'Áudio', stage: 20 },
];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="mb-4 font-display text-sm uppercase tracking-[0.18em] text-accent">{title}</h2>
      <div className="flex flex-col gap-5">{children}</div>
    </Card>
  );
}

/** Configurações visuais reais (persistidas localmente) + áreas futuras sinalizadas. */
export function SettingsPanel() {
  const prefs = useSettingsStore((s) => s.preferences);
  const setPreference = useSettingsStore((s) => s.setPreference);
  const resetPreferences = useSettingsStore((s) => s.resetPreferences);
  const lastSaveOk = useSettingsStore((s) => s.lastSaveOk);
  const resetPanels = useUiStore((s) => s.resetPanelsFromPreferences);
  const notify = useUiStore((s) => s.notify);
  const [confirmReset, setConfirmReset] = useState(false);

  const set = <K extends keyof Preferences>(key: K) => (value: Preferences[K]) => setPreference(key, value);

  return (
    <div className="flex flex-col gap-4">
      {!lastSaveOk && (
        <p role="alert" className="rounded-ww border border-danger/60 bg-danger/10 px-3 py-2 text-sm">
          O navegador não permitiu gravar as preferências. Elas valem apenas até recarregar a página.
        </p>
      )}
      <p className="text-sm text-ink-muted">As alterações são aplicadas imediatamente e salvas neste navegador.</p>

      <Group title="Aparência">
        <Select
          label="Tema visual"
          value={prefs.theme}
          onChange={set('theme')}
          options={THEMES.map((t) => ({ value: t, label: THEME_LABEL[t] }))}
          description="Temas são apenas visuais e nunca alteram regras do jogo."
        />
        <Select
          label="Contraste"
          value={prefs.contrast}
          onChange={set('contrast')}
          options={[
            { value: 'normal', label: 'Normal' },
            { value: 'high', label: 'Alto contraste' },
          ]}
        />
        <Select
          label="Densidade visual"
          value={prefs.density}
          onChange={set('density')}
          options={[
            { value: 'comfortable', label: 'Confortável' },
            { value: 'compact', label: 'Compacta' },
          ]}
        />
      </Group>

      <Group title="Leitura e tamanho">
        <Select
          label="Tamanho do texto narrativo"
          value={prefs.narrativeSize}
          onChange={set('narrativeSize')}
          options={[
            { value: 'small', label: 'Pequeno' },
            { value: 'medium', label: 'Médio (padrão)' },
            { value: 'large', label: 'Grande' },
            { value: 'xlarge', label: 'Muito grande' },
          ]}
        />
        <Select
          label="Espaçamento entre linhas da história"
          value={prefs.readingLineHeight}
          onChange={set('readingLineHeight')}
          options={READING_LINE_IDS.map((v) => ({ value: v, label: READING_LINE_LABEL[v] }))}
        />
        <Select
          label="Largura da coluna de leitura"
          value={prefs.readingWidth}
          onChange={set('readingWidth')}
          options={READING_WIDTH_IDS.map((v) => ({ value: v, label: READING_WIDTH_LABEL[v] }))}
        />
        <Switch
          label="Modo leitura esconde informações mecânicas secundárias"
          checked={prefs.readingHideMechanics}
          onChange={set('readingHideMechanics')}
          description="No modo leitura, a página da história mostra só o texto, as escolhas e atalhos para ficha, calendário e diário."
        />
        <Select
          label="Tamanho geral da interface"
          value={prefs.uiScale}
          onChange={set('uiScale')}
          options={[
            { value: '90', label: '90%' },
            { value: '100', label: '100% (padrão)' },
            { value: '110', label: '110%' },
            { value: '125', label: '125%' },
          ]}
        />
      </Group>

      <Group title="Movimento">
        <Switch
          label="Modo econômico"
          checked={prefs.economyMode}
          onChange={set('economyMode')}
          description="Para aparelhos modestos: remove o cenário ilustrado, desfoques, texturas e animações. Nenhuma função é perdida."
        />
        <Switch
          label="Animações"
          checked={prefs.animations}
          onChange={set('animations')}
          description="Transições suaves de painéis, cartões e velas do cenário."
        />
        <Select
          label="Movimento reduzido"
          value={prefs.motion}
          onChange={set('motion')}
          options={[
            { value: 'system', label: 'Seguir o sistema operacional' },
            { value: 'reduced', label: 'Sempre reduzir' },
            { value: 'full', label: 'Nunca reduzir' },
          ]}
        />
      </Group>

      <Group title="Painéis laterais">
        <Checkbox
          label="Painel de navegação expandido ao iniciar"
          checked={prefs.leftPanelDefaultOpen}
          onChange={(v) => {
            setPreference('leftPanelDefaultOpen', v);
            resetPanels();
          }}
          description="Em telas menores o menu continua acessível pelo botão de navegação."
        />
        <Checkbox
          label="Painel contextual aberto ao iniciar"
          checked={prefs.rightPanelDefaultOpen}
          onChange={(v) => {
            setPreference('rightPanelDefaultOpen', v);
            resetPanels();
          }}
          description="Aplica-se a telas largas; em telas menores o painel abre por botão."
        />
      </Group>

      <Group title="Idioma">
        <Select
          label="Idioma"
          value={prefs.language}
          onChange={set('language')}
          options={[{ value: 'pt-BR', label: 'Português brasileiro' }]}
          description="Outros idiomas não estão previstos no momento."
        />
      </Group>

      <NarrativePrefsSection />
      <AiProviderSection />
      <ReferenceBooksSection />

      <Card>
        <h2 className="mb-1 font-display text-sm uppercase tracking-[0.18em] text-accent">Em breve</h2>
        <p className="mb-3 text-sm text-ink-muted">Áreas reservadas. Ainda não possuem opções funcionais.</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {FUTURE.map((f) => (
            <li key={f.title} className="flex items-center gap-3 rounded-ww border border-dashed border-line px-3 py-2 text-ink-muted">
              <span aria-hidden className="[&>svg]:size-4">{f.icon}</span>
              <span className="flex-1 text-sm">
                {f.title}
                <span className="ww-sr-only"> (indisponível)</span>
              </span>
              <Badge>Etapa {f.stage}</Badge>
            </li>
          ))}
        </ul>
      </Card>

      <Group title="Ferramentas de desenvolvimento">
        <p className="text-sm text-ink-muted">
          Laboratório isolado do motor de atributos: prévias de treino, simulações longas e comparações usando somente
          personagens fictícios de teste. Nada no laboratório altera campanhas.
        </p>
        <Link to="/laboratorio" className={buttonClasses('secondary', 'md')}>
          <FlaskConical aria-hidden className="size-4" /> Abrir laboratório (teste)
        </Link>
      </Group>

      <div className="flex justify-end">
        <Button variant="danger" leftIcon={<RotateCcw aria-hidden className="size-4" />} onClick={() => setConfirmReset(true)}>
          Restaurar padrões
        </Button>
      </div>
      <ConfirmDialog
        open={confirmReset}
        title="Restaurar configurações padrão?"
        description="Todas as preferências visuais voltarão aos valores originais."
        confirmLabel="Restaurar"
        tone="danger"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetPreferences();
          resetPanels();
          setConfirmReset(false);
          notify({ title: 'Configurações restauradas', tone: 'success' });
        }}
      />
    </div>
  );
}
