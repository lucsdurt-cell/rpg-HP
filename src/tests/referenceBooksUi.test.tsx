import 'fake-indexeddb/auto';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from './utils';
import { deleteAllReferenceBooks } from '@/services/reference/actions';

describe('Configurações — livros de referência (etapa 7G)', () => {
  it('importa um arquivo .txt pelo navegador e lista o livro', async () => {
    await deleteAllReferenceBooks();
    const user = userEvent.setup();
    renderApp('/configuracoes');
    expect(await screen.findByText('Nenhum livro importado.')).toBeInTheDocument();
    const lines = ['HARRY POTTER E A CÂMARA SECRETA'];
    for (let c = 1; c <= 8; c++) {
      lines.push(`CAPÍTULO ${c}`);
      for (let p = 0; p < 50; p++) lines.push(`Texto sintético de teste ${c}.${p}, sem nenhum trecho das obras, só para medir o tamanho dos trechos e contar capítulos direito, com frases de enchimento.`);
    }
    const file = new File([lines.join('\n')], 'livro2.txt', { type: 'text/plain' });
    await user.upload(screen.getByLabelText('Arquivos .txt'), file);
    expect(await screen.findByText(/Harry Potter e a Câmara Secreta: importado/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remover todos os livros' })).toBeInTheDocument();
    await deleteAllReferenceBooks();
  });
});
