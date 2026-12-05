import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { nextRequestId } from '@/services/errors';

interface State {
  error: Error | null;
  requestId: string;
}

/** Top-level error boundary: friendly message + request ID, no raw data logged. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, requestId: '' };

  static getDerivedStateFromError(error: Error): State {
    return { error, requestId: nextRequestId('UI') };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    // NFR-033: log only the error name/message and request ID.
    console.error(`[${this.state.requestId}] ${error.name}: ${error.message}`);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="mx-auto mt-24 max-w-md rounded-2xl border border-border bg-surface p-6 text-center shadow-[var(--shadow-card)]">
        <h1 className="text-lg font-semibold text-ink">This screen hit an error</h1>
        <p className="mt-2 text-sm text-muted">Your demo data is safe. Reload the page or reset the demo from the launcher.</p>
        <p className="mt-2 text-xs text-subtle">Request {this.state.requestId}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button className="h-10 rounded-[10px] bg-accent px-4 text-sm font-medium text-accent-ink" onClick={() => window.location.reload()}>
            Reload
          </button>
          <a className="inline-flex h-10 items-center rounded-[10px] border border-border-strong px-4 text-sm" href="/demo">
            Demo launcher
          </a>
        </div>
      </div>
    );
  }
}

/** Router-level error element: friendly message, never a blank screen. */
export function RouteErrorBoundary() {
  const err = useRouteError();
  const message = isRouteErrorResponse(err) ? `${err.status} ${err.statusText}` : err instanceof Error ? err.message : 'Unexpected error';
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-lg font-semibold text-ink">Something went wrong on this page</h1>
      <p className="mt-2 text-sm text-muted">{message}</p>
      <a href="/demo" className="mt-5 inline-flex h-10 items-center rounded-[10px] bg-accent px-4 text-sm font-medium text-accent-ink">
        Back to demo launcher
      </a>
    </div>
  );
}
