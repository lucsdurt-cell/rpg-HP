/** Rótulos de apresentação da narrativa (etapa 6). Somente texto; nenhuma regra. */
import type { Approach, InputMode, SceneKind } from '@/services/validation/narrativeSchemas';

export const APPROACH_LABEL: Record<Approach, string> = {
  direct: 'Direto', investigate: 'Investigar', talk: 'Conversar', negotiate: 'Negociar', observe: 'Observar', help: 'Ajudar',
  deceive: 'Enganar', provoke: 'Provocar', avoid: 'Evitar', flee: 'Fugir', joke: 'Humor', experiment: 'Experimentar',
  challenge: 'Desafiar', wait: 'Esperar', ignore: 'Ignorar', 'change-subject': 'Mudar de assunto', impulsive: 'Impulsivo',
  nothing: 'Não fazer nada', study: 'Estudar', rest: 'Descansar', leave: 'Sair', absurd: 'Absurdo',
};

export const SCENE_KIND_LABEL: Record<SceneKind, string> = {
  conversation: 'Conversa', class: 'Aula', study: 'Estudo', training: 'Treino', exploration: 'Exploração', investigation: 'Investigação',
  rest: 'Descanso', meal: 'Refeição', travel: 'Viagem', shopping: 'Compras', social: 'Social', meeting: 'Encontro', research: 'Pesquisa',
  discovery: 'Descoberta', conflict: 'Conflito', emergency: 'Emergência', comedy: 'Comédia', mystery: 'Mistério', drama: 'Drama',
  everyday: 'Cotidiano', 'important-decision': 'Decisão importante', 'time-transition': 'Passagem de tempo',
};

export const INPUT_MODE_INFO: Record<InputMode, { label: string; help: string; placeholder: string }> = {
  auto: { label: 'Automático', help: 'O mestre identifica se é ação, fala ou pedido.', placeholder: 'Descreva o que seu personagem faz, diz ou tenta…' },
  action: { label: 'Ação', help: 'O que o personagem faz no mundo.', placeholder: 'Ex.: Observo a sala e depois pergunto onde fica a biblioteca.' },
  dialogue: { label: 'Fala', help: 'Exatamente o que o personagem diz (preservado literalmente).', placeholder: 'Ex.: “Posso me sentar aqui?”' },
  master: { label: 'Pedido ao mestre', help: 'Instruções fora do mundo: preferências, resumo, explicação. Não passa o tempo.', placeholder: 'Ex.: explique o último resultado; mais diálogos; resuma o capítulo.' },
};
