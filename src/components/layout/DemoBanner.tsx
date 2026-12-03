import { FlaskConical } from 'lucide-react';

/** Aviso permanente do modo demonstração. */
export function DemoBanner() {
  return (
    <div role="note" className="mb-6 flex items-start gap-3 rounded-ww border border-arcane/60 bg-arcane/10 px-4 py-3 text-sm text-ink">
      <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0 text-arcane" />
      <p>
        <strong className="font-semibold">Modo demonstração.</strong> Personagem, capítulo e valores são ilustrativos. Nenhuma campanha é
        criada e nada é salvo. A resolução real de escolhas chega na etapa 6.
      </p>
    </div>
  );
}
