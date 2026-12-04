/** Resultado do último comando escolar (texto do motor). */
export function SchoolMessage({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="status" className="rounded-ww border border-line bg-bg-secondary p-3 text-sm text-ink">
      {text}
    </p>
  );
}
