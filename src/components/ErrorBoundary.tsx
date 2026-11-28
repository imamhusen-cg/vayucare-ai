import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('VayuCare Uncaught Error Boundary:', error, errorInfo);
  }

  public handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div
          role="alert"
          aria-live="assertive"
          className="surface-card max-w-lg mx-auto my-8 text-center space-y-4"
        >
          <div className="flex flex-col items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-ink-400" aria-hidden="true" />
            <h2 className="text-body font-semibold text-ink-100">Something went wrong</h2>
            <p className="text-caption text-ink-400 max-w-sm">
              An unexpected error occurred while rendering atmospheric telemetry.
            </p>
          </div>
          {this.state.error?.message && (
            <p className="text-caption text-ink-400 bg-ink-850 px-3 py-2 rounded-lg border border-ink-700 break-words">
              {this.state.error.message}
            </p>
          )}
          <button
            type="button"
            onClick={this.handleReset}
            className="btn-primary text-body gap-2 mx-auto"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
