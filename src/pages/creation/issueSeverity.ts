import { AlertOctagon, AlertTriangle, Hourglass, Sparkles } from 'lucide-react';
import type { IssueSeverity } from '@/engine/creation/issues';

export const SEVERITY_INFO: Record<IssueSeverity, { label: string; icon: typeof AlertOctagon; cls: string }> = {
  error: { label: 'Erro impeditivo', icon: AlertOctagon, cls: 'border-danger/60 text-danger' },
  warning: { label: 'Aviso', icon: AlertTriangle, cls: 'border-warning/60 text-warning' },
  unusual: { label: 'Escolha incomum permitida', icon: Sparkles, cls: 'border-mystic/60 text-mystic' },
  future: { label: 'Funcionalidade futura', icon: Hourglass, cls: 'border-line text-ink-muted' },
};
