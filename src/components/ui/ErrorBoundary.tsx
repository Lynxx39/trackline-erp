import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Module render error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="glass-panel rounded-2xl border-rose-500/30 p-6">
          <h2 className="text-sm font-semibold text-rose-600 dark:text-rose-400">
            Terjadi kendala saat menampilkan modul
          </h2>
          <p className="mt-1 text-xs text-ink-2">{this.state.error.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="mt-4 h-9 rounded-lg bg-accent px-4 text-xs font-medium text-white hover:bg-accent-hover"
          >
            Muat Ulang Modul
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
