import { Component, ReactNode } from 'react';
import { isApiError } from '../../api/ApiError';
import { notifyError } from '../../utils/notification';

interface Props {
  children: ReactNode;
  /** Se puede reemplazar la pantalla por defecto con un mensaje propio del módulo. */
  fallback?: ReactNode;
}

interface State {
  error: Error | null;
}

const describe = (error: Error): string =>
  isApiError(error) ? error.message : 'Ocurrió un error inesperado.';

/**
 * Evita que un fallo de render deje la aplicación en blanco: muestra una pantalla de recuperación,
 * publica la notificación y permite reintentar reseteando el estado del árbol.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    notifyError(describe(error));
  }

  private readonly reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;

    if (error) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
          <h1 className="text-xl font-semibold text-slate-900">Algo salió mal</h1>
          <p className="max-w-md text-sm text-slate-600">{describe(error)}</p>
          <button
            type="button"
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
            onClick={this.reset}
          >
            Reintentar
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
