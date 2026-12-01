import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Box,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Package,
  Radio,
  RefreshCw,
  ShieldCheck,
  Thermometer,
  Wifi,
  WifiOff,
  Wrench,
  X,
  Zap
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { IS_DEMO_MODE } from '../services/api';
import type { StationFilter } from '../types';

const NAV_ITEMS = [
  { to: '/', label: 'Command Centre', icon: LayoutDashboard },
  { to: '/digital-twin', label: '3D Digital Twin', icon: Box },
  { to: '/energy', label: 'Energy Intelligence', icon: Zap },
  { to: '/environment', label: 'Environmental', icon: Thermometer },
  { to: '/assets', label: 'Assets & Maintenance', icon: Wrench },
  { to: '/logistics', label: 'Logistics & Inventory', icon: Package },
  { to: '/alerts', label: 'Alert Intelligence', icon: AlertTriangle, badge: true },
  { to: '/offline-sync', label: 'Offline & Sync', icon: RefreshCw },
  { to: '/simulator', label: 'IoT Simulator', icon: Cpu },
  { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { to: '/architecture', label: 'Architecture & Map', icon: Network },
  { to: '/admin', label: 'Security & Audit', icon: ShieldCheck }
];

export const AppShell: React.FC = () => {
  const {
    user,
    logout,
    selectedStation,
    setSelectedStation,
    connectivityMode,
    browserOnline,
    queuedCount,
    lastSyncAt,
    syncing,
    alerts,
    toast
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);

  const activeAlertsCount = alerts.filter((a) => a.status !== 'RESOLVED').length;

  const effectiveConnectivity = !browserOnline
    ? 'OFFLINE'
    : syncing || connectivityMode === 'RECONNECTING'
    ? 'SYNCING'
    : connectivityMode === 'OFFLINE'
    ? 'OFFLINE'
    : connectivityMode === 'LIMITED' || connectivityMode === 'HIGH_LATENCY'
    ? 'LIMITED CONNECTIVITY'
    : 'ONLINE';

  const connBadgeClass =
    effectiveConnectivity === 'ONLINE'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : effectiveConnectivity === 'SYNCING'
      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
      : effectiveConnectivity === 'LIMITED CONNECTIVITY'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
      : 'bg-red-500/15 text-red-300 border-red-500/40';

  const renderSidebarLinks = () => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-polar-arctic/15 text-polar-ice border border-polar-arctic/40'
                  : 'text-polar-frost hover:bg-polar-elevated/60 hover:text-polar-ice border border-transparent'
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <Icon className="w-4 h-4 shrink-0 text-polar-arctic" />
              <span>{item.label}</span>
            </span>
            {item.badge && activeAlertsCount > 0 && (
              <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-red-500/20 text-red-300 border border-red-500/40">
                {activeAlertsCount}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-polar-bg text-polar-ice">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-polar-surface border-r border-polar-border shrink-0">
        <div className="px-4 py-4 border-b border-polar-border">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-polar-arctic/15 border border-polar-arctic/40 flex items-center justify-center">
              <Radio className="w-5 h-5 text-polar-cyan" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wider text-polar-ice">POLARIS-DT</h1>
              <p className="text-[11px] text-polar-frost">MoES • NCPOR • SIH26060</p>
            </div>
          </div>
        </div>
        {renderSidebarLinks()}
        <div className="p-3 border-t border-polar-border text-[11px] text-polar-frost space-y-1">
          <div className="flex items-center gap-1.5 text-polar-cyan font-medium">
            <Activity className="w-3.5 h-3.5" />
            <span>SIMULATED / DEMO MODE</span>
          </div>
          <p className="leading-tight opacity-80">
            All sensor telemetry and station models are illustrative prototype feeds.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 bg-polar-surface border-r border-polar-border flex flex-col">
            <div className="px-4 py-4 border-b border-polar-border flex items-center justify-between">
              <span className="font-bold text-sm">POLARIS-DT</span>
              <button onClick={() => setMobileOpen(false)} className="text-polar-frost">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarLinks()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Global Status Header */}
        <header className="sticky top-0 z-30 bg-polar-surface/95 backdrop-blur border-b border-polar-border px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-1.5 rounded-lg border border-polar-border text-polar-frost"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Station Selector */}
              <div className="flex items-center bg-polar-bg border border-polar-border rounded-lg p-0.5 text-xs">
                {(['ALL', 'MAITRI', 'BHARATI'] as StationFilter[]).map((st) => (
                  <button
                    key={st}
                    onClick={() => setSelectedStation(st)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      selectedStation === st
                        ? 'bg-polar-arctic/20 text-polar-ice border border-polar-arctic/40'
                        : 'text-polar-frost hover:text-polar-ice'
                    }`}
                  >
                    {st === 'ALL' ? 'All Stations' : st}
                  </button>
                ))}
              </div>

              {/* Persistent Connectivity Indicator */}
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${connBadgeClass}`}>
                {effectiveConnectivity === 'OFFLINE' ? (
                  <WifiOff className="w-3.5 h-3.5" />
                ) : (
                  <Wifi className="w-3.5 h-3.5" />
                )}
                <span>{effectiveConnectivity}</span>
                {queuedCount > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded bg-black/30 text-[10px]">
                    {queuedCount} queued
                  </span>
                )}
              </div>

              <span className="hidden xl:inline-flex items-center px-2 py-1 rounded bg-polar-arctic/10 border border-polar-arctic/30 text-[11px] font-medium text-polar-cyan">
                {IS_DEMO_MODE ? 'DEMO MODE • SIMULATED DATA' : 'SIMULATED / DEMO DATA'}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <div className="hidden md:block text-right text-polar-frost">
                <div className="text-[10px] uppercase tracking-wider opacity-75">Last Sync</div>
                <div className="mono-num text-polar-ice">
                  {lastSyncAt ? new Date(lastSyncAt).toLocaleTimeString() : 'Pending'}
                </div>
              </div>

              <div className="h-6 w-px bg-polar-border hidden md:block" />

              <div className="text-right">
                <div className="font-medium text-polar-ice">{user?.name}</div>
                <div className="text-[11px] text-polar-cyan">{user?.role}</div>
              </div>

              <button
                onClick={logout}
                className="p-2 rounded-lg border border-polar-border hover:border-red-400/50 hover:text-red-300 text-polar-frost transition-colors"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {effectiveConnectivity === 'OFFLINE' && (
          <div className="bg-red-950/70 border-b border-red-500/40 px-4 py-2 text-xs text-red-200 flex items-center justify-between">
            <span>
              <strong>OFFLINE / STORE-AND-FORWARD MODE:</strong> Live cloud telemetry is paused. Displaying last synchronized IndexedDB snapshot; local changes are queued safely.
            </span>
          </div>
        )}

        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg border shadow-xl text-xs font-medium ${
              toast.tone === 'error'
                ? 'bg-red-950 border-red-500/50 text-red-200'
                : toast.tone === 'warn'
                ? 'bg-amber-950 border-amber-500/50 text-amber-200'
                : 'bg-polar-panel border-polar-arctic/50 text-polar-ice'
            }`}
          >
            {toast.message}
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
