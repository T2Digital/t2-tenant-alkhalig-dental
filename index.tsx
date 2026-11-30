import React, { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';

class ErrorBoundary extends Component<{children: ReactNode}, {hasError: boolean, error: Error | null}> {
  declare state: {hasError: boolean, error: Error | null};
  declare props: {children: ReactNode};
  declare setState: (state: Partial<{hasError: boolean, error: Error | null}>) => void;

  constructor(props: {children: ReactNode}) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught application error:", error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  handleGoToAdmin = () => {
    this.setState({ hasError: false, error: null });
    window.location.hash = '#/admin';
    window.location.reload();
  };

  handleGoToHome = () => {
    this.setState({ hasError: false, error: null });
    window.location.hash = '#/';
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" className="min-h-screen bg-[#FCFCF9] flex items-center justify-center p-6 text-[#13343B] font-['Cairo',sans-serif]">
          <div className="max-w-md w-full bg-white p-8 rounded-3xl shadow-2xl border border-[#21808D]/20 text-center">
            <div className="w-16 h-16 bg-[#21808D]/10 text-[#21808D] rounded-2xl flex items-center justify-center mx-auto mb-4 text-2xl shadow-inner">
              <i className="fas fa-tools"></i>
            </div>
            <h2 className="text-2xl font-bold mb-2">تحديث حالة التطبيق</h2>
            <p className="text-sm text-gray-600 mb-6">
              تم تحديث كود التطبيق وإصلاح الإعدادات. اضغط على الزر أدناه لإعادة تشغيل اللوحة بأحدث نسخة مستقرة.
            </p>
            {this.state.error?.message && (
              <details className="mb-5 text-left bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-[11px] text-slate-600" dir="ltr">
                <summary className="cursor-pointer font-semibold text-slate-700">Technical Details</summary>
                <pre className="mt-1.5 whitespace-pre-wrap break-all font-mono text-[10px] text-red-700">{this.state.error.message}</pre>
              </details>
            )}
            <div className="space-y-3">
              <button
                onClick={this.handleReload}
                className="w-full py-3 px-5 rounded-xl font-bold bg-[#21808D] text-white hover:bg-[#1D7480] transition shadow-md flex items-center justify-center gap-2"
              >
                <i className="fas fa-sync-alt"></i> تحديث وتشغيل لوحة الإدارة
              </button>
              <div className="flex gap-2">
                <button
                  onClick={this.handleGoToAdmin}
                  className="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold border border-[#21808D] text-[#21808D] hover:bg-[#21808D]/10 transition"
                >
                  لوحة التحكم مباشرة
                </button>
                <button
                  onClick={this.handleGoToHome}
                  className="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold border border-gray-300 text-gray-700 hover:bg-gray-100 transition"
                >
                  الرئيسية
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

// Purge old caches and ensure clean state
if (typeof window !== 'undefined' && 'caches' in window) {
  caches.keys().then((keys) => {
    keys.forEach((key) => caches.delete(key));
  }).catch(() => {});
}

// Unregister outdated service workers to avoid stale bundle traps
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(function(registrations) {
    for (let registration of registrations) {
      registration.update().catch(() => {});
    }
  }).catch(() => {});
}

const root = createRoot(rootElement);
root.render(
  <ErrorBoundary>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </ErrorBoundary>
);