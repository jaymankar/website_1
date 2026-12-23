import React from 'react';
import { RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error): void {
    // Error captured cleanly by fallback UI; saved diary configuration remains untouched.
  }

  private handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center bg-[#f7efe2] px-5 py-16">
          <div className="diary-card stitched-inset max-w-md w-full p-8 text-center space-y-4">
            <p className="font-label text-terracotta">a small pause</p>
            <h1 className="font-display-tight text-2xl text-ink">
              Something slipped on this page
            </h1>
            <p className="font-hand text-2xl text-ink-soft leading-snug">
              Your saved diary notes and settings are still safe. Tap below to gently reopen this page.
            </p>
            <button type="button" onClick={this.handleReload} className="cloth-btn mx-auto">
              <RotateCcw className="w-4 h-4" />
              <span>Reopen diary</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
