import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("MovieShip render error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-black px-4 text-neutral-100">
          <div className="w-full max-w-md rounded-sm border border-neutral-800 bg-neutral-950 p-6 text-center">
            <div className="mb-3 inline-flex items-center gap-2 text-base font-bold tracking-tight text-white">
              <img
                src="/logo.png"
                alt=""
                aria-hidden="true"
                className="h-7 w-7 shrink-0 object-contain"
              />
              <span>
                Movie<span className="text-yellow-400">Ship</span>
              </span>
            </div>
            <h1 className="text-lg font-semibold text-white">
              Something went wrong
            </h1>
            <p className="mt-2 text-xs text-neutral-400">
              An unexpected error interrupted the page. Try reloading or
              returning to the catalog.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="cursor-pointer rounded-sm bg-yellow-400 px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-yellow-300"
              >
                Reload
              </button>
              <a
                href="/"
                className="rounded-sm border border-neutral-700 bg-black px-4 py-2 text-xs font-semibold text-neutral-200 transition-colors hover:border-yellow-400 hover:text-yellow-400"
              >
                Go Home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
