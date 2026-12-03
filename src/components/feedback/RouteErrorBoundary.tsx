import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import { buttonClasses } from '../ui/buttonStyles';
import { ErrorState } from './ErrorState';

export function RouteErrorBoundary() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} — ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Erro inesperado.';
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl items-center p-6">
      <ErrorState
        className="w-full"
        title="Esta página não pôde ser exibida"
        message={message}
        action={
          <Link to="/" className={buttonClasses('primary')}>
            Voltar ao menu principal
          </Link>
        }
      />
    </main>
  );
}
