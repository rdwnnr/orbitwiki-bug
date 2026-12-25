import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {hasError: true, message: error.message || 'Terjadi kesalahan.'};
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-dvh w-full flex-col items-center justify-center gap-3 bg-[#090d18] p-6 text-center text-slate-100">
          <h1 className="font-pixel text-base text-amber-400">Terjadi Gangguan</h1>
          <p className="max-w-md text-xs text-slate-300">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950"
          >
            Muat Ulang
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
