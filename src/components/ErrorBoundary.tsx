import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('LearnSpace ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendly = `Database operation (${parsed.operationType || 'request'}) could not complete: ${parsed.error}`;
        }
      } catch {
        // Keep original message
      }

      const isThai = typeof document !== 'undefined' && document.documentElement.lang === 'th';

      return (
        <div className="min-h-screen bg-[#F5F8F6] dark:bg-[#111413] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#1A1E1C] border border-[#DFE8E3] dark:border-[#2B312E] rounded-2xl p-8">
            <div className="flex items-center gap-3 text-[#B91C1C] dark:text-[#FCA5A5] mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="text-lg font-semibold">
                {isThai ? 'แจ้งเตือนจากพื้นที่เรียน' : 'Workspace Notice'}
              </h2>
            </div>
            <p className="text-sm text-[#4B5B53] dark:text-[#A3B2AA] leading-relaxed mb-6 break-words">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              {isThai ? 'โหลด LearnSpace ใหม่' : 'Reload LearnSpace'}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
