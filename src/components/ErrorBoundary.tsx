import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
  firestorePath: string | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: null,
      firestorePath: null,
    };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw = error instanceof Error ? error.message : String(error);
    let parsedMessage = raw;
    let parsedPath: string | null = null;
    try {
      const obj = JSON.parse(raw) as { error?: string; path?: string | null };
      if (obj && typeof obj.error === 'string') {
        parsedMessage = obj.error;
        parsedPath = obj.path ?? null;
      }
    } catch {
      // Plain error string
    }
    return {
      hasError: true,
      errorMessage: parsedMessage || 'An unexpected error occurred.',
      firestorePath: parsedPath,
    };
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07080B] p-6 text-[#F8FAFC]">
        <div className="phoenix-surface w-full max-w-md space-y-4 rounded-3xl p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F87171]/40 bg-[#F87171]/10 text-[#F87171]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#F8FAFC]">Cloud Session Interrupted</h1>
          <p className="text-xs leading-relaxed text-[#94A3B8]">{this.state.errorMessage}</p>
          {this.state.firestorePath && (
            <p className="font-mono-tabular rounded-xl border border-white/[0.08] bg-[#07080B] px-3 py-2 text-[11px] text-[#D6B98C]">
              Path: {this.state.firestorePath}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 text-xs font-bold text-[#050608] transition hover:brightness-110"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reload App</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void signOut(auth).finally(() => window.location.reload());
              }}
              className="min-h-[42px] rounded-xl border border-white/15 bg-[#0D0F14] px-4 text-xs font-semibold text-[#CBD5E1] hover:text-white"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }
}
