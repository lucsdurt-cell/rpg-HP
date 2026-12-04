import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from './utils';
import { LORE_ENTITIES } from '@/data/lore';
import { encyclopediaEntry, encyclopediaRows } from '@/engine/lore/encyclopedia';

describe('Enciclopédia com a lore dos livros (etapa 7F)', () => {
  it('pesquisa e abre um verbete', async () => {
    const user = userEvent.setup();
    renderApp('/enciclopedia');
    await screen.findByText(/verbete\(s\)/, {}, { timeout: 5000 });
    await user.type(screen.getByLabelText('Pesquisar verbetes'), 'hogsmeade');
    const table = screen.getByRole('table', { name: 'Verbetes da enciclopédia' });
    await user.click(within(table).getByRole('button', { name: 'Hogsmeade' }));
    const dialog = await screen.findByRole('dialog', { name: 'Hogsmeade' });
    expect(within(dialog).getByText(/povoado inteiramente bruxo/)).toBeInTheDocument();
  });

  it('nunca lista segredos e esconde o futuro da campanha', () => {
    const all = encyclopediaRows(LORE_ENTITIES).map((r) => r.id);
    expect(all).not.toContain('art.elder-wand');
    expect(all).not.toContain('event.prophecy');
    expect(all).toContain('event.battle-of-hogwarts');
    const in1991 = encyclopediaRows(LORE_ENTITIES, { until: { year: 1991, month: 9, day: 2 } }).map((r) => r.id);
    expect(in1991).toContain('event.potters-killed');
    expect(in1991).not.toContain('event.voldemort-returns');
    expect(in1991).not.toContain('loc.weasleys-wizard-wheezes');
    expect(encyclopediaEntry(LORE_ENTITIES, 'event.prophecy')).toBeNull();
  });
});
