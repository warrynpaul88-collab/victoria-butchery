import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F4EC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5DCCD] rounded-lg p-8 text-center">
            <h1 className="font-display text-2xl font-bold text-[#171412]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#575049]">
              Victoria Butcheries encountered a temporary display issue. Please reload the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 rounded-md bg-[#6E0F1F] text-white text-sm font-semibold hover:bg-[#540B17] cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
