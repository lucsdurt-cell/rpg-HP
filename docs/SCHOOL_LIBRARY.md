# Biblioteca (etapa 10)

Código: `engine/school/library.ts`; acervo em `data/school/library.ts` (30 obras, títulos da tradução
brasileira ou obras de design marcadas como tal).

- **Pesquisa** (`library-search`): até 8 resultados por título, disciplina e tema.
- **Empréstimo** (`borrow-book`/`return-book`): até 4 livros por 14 dias.
- **Seção Reservada:** obras reservadas só aparecem pelo título depois de uma **autorização assinada**
  (`request-permission` com um professor). Antes, a pesquisa só diz que há obras reservadas sobre o tema.
  Ler sem autorização é infração (regulamento `restricted-section`).
- **Ler não ensina sozinho:** o livro entra num plano de estudo e melhora a qualidade do material
  (adequada/boa/excelente) do treino da etapa 3.

Nenhum texto dos livros reais está no acervo: as descrições são resumos originais.
