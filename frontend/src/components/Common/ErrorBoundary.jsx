import { Component } from "react";

/**
 * Catches render-time errors anywhere below it so a single broken component
 * shows a recoverable message instead of a blank white page.
 *
 * Must be a class component — React has no hook equivalent for
 * componentDidCatch.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, errorInfo) {
    // Replace with a real reporting call (Sentry et al.) when one exists.
    console.error("Unhandled UI error:", error, errorInfo?.componentStack);
  }

  handleReset = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    const { children } = this.props;

    if (!error) return children;

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-6 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-rabbit-red">
          Something went wrong
        </p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-gray-900">
          This page hit an unexpected error
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-gray-500">
          Your cart and saved items are untouched. Try again, or head back to
          the storefront.
        </p>

        {import.meta.env?.DEV && (
          <pre className="mt-6 max-w-xl overflow-x-auto rounded-xl border border-gray-200 bg-white p-4 text-left text-xs text-rabbit-red">
            {String(error?.message || error)}
          </pre>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={this.handleReset}
            className="rounded-full bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-gray-800"
          >
            Try Again
          </button>
          <a
            href="/"
            className="rounded-full border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-900 transition hover:border-black"
          >
            Back to Home
          </a>
        </div>
      </div>
    );
  }
}
