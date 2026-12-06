import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  History,
  LayoutDashboard,
  Menu,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'detect', label: 'Transaction Detection', icon: Activity },
  { id: 'history', label: 'Transaction History', icon: History },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'about', label: 'About Model', icon: BookOpen },
];

export default function Layout({
  activePage,
  onNavigate,
  health,
  healthLoading,
  onRefreshAll,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeItem = NAV_ITEMS.find((item) => item.id === activePage) || NAV_ITEMS[0];

  const apiOnline = Boolean(health?.model_loaded);
  const dbOnline = Boolean(health?.database_connected);

  const handleSelect = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#081024] border-r border-slate-800/80">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">SentinelPay ML</p>
            <p className="text-[11px] text-slate-400">Fraud Risk Console</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation items */}
      <nav className="flex-1 space-y-1.5 px-3 py-5">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Navigation
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activePage;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 ${
                isActive
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/30 shadow-sm'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom system info */}
      <div className="m-3 rounded-xl border border-slate-800 bg-[#0b1630] p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">ML Model</span>
          <span className={apiOnline ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
            {healthLoading ? 'Checking...' : apiOnline ? 'Ready' : 'Offline'}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Supabase DB</span>
          <span className={dbOnline ? 'text-emerald-400 font-medium' : 'text-slate-400 font-medium'}>
            {healthLoading ? 'Checking...' : dbOnline ? 'Connected' : 'Disconnected'}
          </span>
        </div>
        <div className="pt-2 border-t border-slate-800/90 text-[11px] leading-relaxed text-slate-400">
          Educational demo powered by Random Forest trained on ULB anonymized PCA features.
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#060d1f] text-slate-100 flex">
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-full h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#071024]/90 backdrop-blur-md">
          <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 h-16">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-lg p-2 text-slate-300 hover:bg-slate-800"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-base sm:text-lg font-semibold text-white">
                  {activeItem.label}
                </h1>
                <p className="hidden sm:block text-xs text-slate-400">
                  Credit Card Fraud Detection Using Machine Learning
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              <span className="hidden md:inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-[11px] font-medium text-blue-300">
                Educational Demo
              </span>

              <div className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-[#0b1630] px-3 py-1.5 text-xs">
                <span
                  className={`h-2 w-2 rounded-full ${
                    apiOnline && dbOnline
                      ? 'bg-emerald-400'
                      : apiOnline
                        ? 'bg-amber-400'
                        : 'bg-rose-400'
                  }`}
                />
                <span className="text-slate-300">
                  {healthLoading
                    ? 'Connecting...'
                    : apiOnline && dbOnline
                      ? 'API & DB Live'
                      : apiOnline
                        ? 'API Online'
                        : 'Backend Unreachable'}
                </span>
              </div>

              <button
                type="button"
                onClick={onRefreshAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700/70 transition-colors"
                title="Refresh backend data"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
