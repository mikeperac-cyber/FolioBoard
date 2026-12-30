import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  variant?: 'app' | 'element';
  resetKey?: string | number;
  fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
        ? error
        : 'Unexpected render error';
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo) {
    console.error('[ErrorBoundary] Caught render error:', error, errorInfo);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      this.props.resetKey !== prevProps.resetKey
    ) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.fallback !== undefined) {
      return this.props.fallback;
    }

    if (this.props.variant === 'element') {
      return (
        <div
          role="alert"
          className="w-full h-full min-h-[48px] rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 p-3 flex flex-col items-center justify-center gap-1.5 text-center select-none"
        >
          <span className="text-xs font-semibold">Element failed to render</span>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={this.handleReset}
            className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/20 hover:bg-amber-500/30 transition"
          >
            Retry
          </button>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className="min-h-screen w-full flex items-center justify-center bg-zinc-950 text-zinc-100 p-6"
      >
        <div className="max-w-md w-full rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl space-y-4">
          <div className="space-y-1">
            <h1 className="text-base font-bold text-white">
              Something went wrong on the board
            </h1>
            <p className="text-xs text-zinc-400">
              A rendering error was isolated so your session stays protected.
            </p>
          </div>
          {this.state.errorMessage && (
            <pre className="text-[11px] text-amber-300 bg-zinc-950/80 border border-zinc-800 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-words">
              {this.state.errorMessage}
            </pre>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition"
            >
              Reload Page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
