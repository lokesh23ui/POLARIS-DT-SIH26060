import React, { useEffect, useState } from 'react';
import { BarChart3, Download, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { SimBanner } from '../components/SimBanner';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { API_BASE, IS_DEMO_MODE, apiFetch, getAuthToken } from '../services/api';
import { generateDemoCsv } from '../services/demoEngine';
import type { Alert, Asset, EnergyRecord, EnvironmentalRecord, InventoryItem, SyncEvent, WorkOrder } from '../types';

const REPORT_TYPES = [
  { id: 'daily-operations', label: 'Daily Station Operations' },
  { id: 'energy', label: 'Energy Consumption' },
  { id: 'fuel', label: 'Fuel Consumption' },
  { id: 'environment', label: 'Environmental History' },
  { id: 'assets', label: 'Asset Health' },
  { id: 'maintenance', label: 'Maintenance Status' },
  { id: 'inventory', label: 'Inventory Availability' },
  { id: 'alerts', label: 'Alert History' },
  { id: 'sync', label: 'Connectivity & Sync' }
];

interface ReportPayload {
  reportType: string;
  generatedAt: string;
  dataNotice: string;
  summary: {
    energyRecords: number;
    environmentalRecords: number;
    avgAssetHealth: number;
    openWorkOrders: number;
    lowOrCriticalInventory: number;
    activeAlerts: number;
    syncedEvents: number;
    queuedEvents: number;
  };
  energy: EnergyRecord[];
  environment: EnvironmentalRecord[];
  assets: Asset[];
  workOrders: WorkOrder[];
  inventory: InventoryItem[];
  alerts: Alert[];
  syncEvents: SyncEvent[];
}

export const AnalyticsPage: React.FC = () => {
  const { selectedStation } = useApp();
  const [reportType, setReportType] = useState('daily-operations');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [report, setReport] = useState<ReportPayload | null>(null);

  useEffect(() => {
    const loadReport = async () => {
      const params = new URLSearchParams({
        type: reportType,
        station: selectedStation
      });
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      try {
        const res = await apiFetch<ReportPayload>(`/api/analytics/reports?${params.toString()}`);
        setReport(res);
      } catch {
        // handled
      }
    };
    void loadReport();
  }, [reportType, selectedStation, fromDate, toDate]);

  const downloadCsv = async () => {
    let blob: Blob;
    if (IS_DEMO_MODE) {
      const csvText = generateDemoCsv(reportType, selectedStation);
      blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    } else {
      const token = getAuthToken();
      const res = await fetch(
        `${API_BASE}/api/analytics/export.csv?type=${reportType}&station=${selectedStation}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        }
      );
      blob = await res.blob();
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `polaris-dt-${reportType}-${selectedStation.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-polar-ice">Analytics &amp; Operational Reports</h2>
          <p className="text-xs text-polar-frost">
            Database-Computed Station Summaries, CSV Exports &amp; Printable Expedition Briefings
          </p>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            onClick={downloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-polar-arctic text-slate-950 font-semibold text-xs"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-polar-border text-polar-ice text-xs hover:border-polar-cyan"
          >
            <Printer className="w-4 h-4" />
            <span>Print Summary</span>
          </button>
        </div>
      </div>

      <SimBanner label="REPORT NOTICE — All metrics and CSV exports are calculated directly from stored prototype database records (simulated telemetry)." />

      {/* Report Tabs & Date Filters */}
      <div className="polar-panel p-3.5 space-y-3 no-print">
        <div className="flex flex-wrap gap-1.5">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.id}
              onClick={() => setReportType(rt.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                reportType === rt.id
                  ? 'bg-polar-arctic/20 border-polar-cyan text-polar-ice'
                  : 'bg-polar-surface border-polar-border text-polar-frost'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-polar-frost">From:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2 py-1 rounded bg-polar-bg border border-polar-border text-polar-ice"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-polar-frost">To:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2 py-1 rounded bg-polar-bg border border-polar-border text-polar-ice"
            />
          </div>
        </div>
      </div>

      {/* Summary KPIs */}
      {report && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="polar-panel p-3">
              <div className="text-polar-frost">Avg Asset Health</div>
              <div className="mono-num text-xl font-bold text-emerald-300 mt-1">{report.summary.avgAssetHealth}%</div>
            </div>
            <div className="polar-panel p-3">
              <div className="text-polar-frost">Open Work Orders</div>
              <div className="mono-num text-xl font-bold text-polar-cyan mt-1">{report.summary.openWorkOrders}</div>
            </div>
            <div className="polar-panel p-3">
              <div className="text-polar-frost">Active Alerts</div>
              <div className="mono-num text-xl font-bold text-amber-300 mt-1">{report.summary.activeAlerts}</div>
            </div>
            <div className="polar-panel p-3">
              <div className="text-polar-frost">Synced / Queued Events</div>
              <div className="mono-num text-xl font-bold text-polar-ice mt-1">
                {report.summary.syncedEvents} / {report.summary.queuedEvents}
              </div>
            </div>
          </div>

          {/* Dynamic Report Visualization */}
          <div className="polar-panel p-4">
            <h3 className="text-sm font-semibold text-polar-ice mb-3 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-polar-cyan" />
              <span>{REPORT_TYPES.find((r) => r.id === reportType)?.label} Chart</span>
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                {reportType === 'assets' || reportType === 'maintenance' ? (
                  <BarChart data={report.assets}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f3354" />
                    <XAxis dataKey="assetCode" stroke="#94b8db" fontSize={10} />
                    <YAxis stroke="#94b8db" fontSize={10} domain={[0, 100]} />
                    <Tooltip contentStyle={{ backgroundColor: '#0b1426', borderColor: '#1f3354', fontSize: '12px' }} />
                    <Bar dataKey="healthScore" name="Health %" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                  </BarChart>
                ) : reportType === 'environment' ? (
                  <LineChart
                    data={report.environment.map((e) => ({
                      time: new Date(e.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                      indoor: e.indoorTempC,
                      outdoor: e.outdoorTempC,
                      wind: e.windSpeedMs
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f3354" />
                    <XAxis dataKey="time" stroke="#94b8db" fontSize={10} />
                    <YAxis stroke="#94b8db" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0b1426', borderColor: '#1f3354', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line type="monotone" dataKey="indoor" name="Indoor (°C)" stroke="#10b981" dot={false} />
                    <Line type="monotone" dataKey="outdoor" name="Outdoor (°C)" stroke="#38bdf8" dot={false} />
                    <Line type="monotone" dataKey="wind" name="Wind (m/s)" stroke="#a78bfa" dot={false} />
                  </LineChart>
                ) : (
                  <LineChart
                    data={report.energy.map((e) => ({
                      time: new Date(e.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                      gen: e.powerGenKw,
                      load: e.powerLoadKw,
                      fuel: e.fuelLevelPct
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f3354" />
                    <XAxis dataKey="time" stroke="#94b8db" fontSize={10} />
                    <YAxis stroke="#94b8db" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0b1426', borderColor: '#1f3354', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line type="monotone" dataKey="gen" name="Power Gen (kW)" stroke="#22d3ee" dot={false} />
                    <Line type="monotone" dataKey="load" name="Load (kW)" stroke="#f59e0b" dot={false} />
                    <Line type="monotone" dataKey="fuel" name="Fuel (%)" stroke="#10b981" dot={false} />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tabular Summary */}
          <div className="polar-panel p-4 overflow-x-auto">
            <h3 className="text-sm font-semibold text-polar-ice mb-2">Report Details</h3>
            {reportType === 'inventory' ? (
              <table className="w-full text-xs text-left">
                <thead className="text-polar-frost border-b border-polar-border">
                  <tr>
                    <th className="py-2 pr-3">SKU</th>
                    <th className="py-2 pr-3">Station</th>
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3">Qty</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-polar-border/50">
                  {report.inventory.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2 pr-3 font-mono text-polar-cyan">{i.sku}</td>
                      <td className="py-2 pr-3">{i.station?.code}</td>
                      <td className="py-2 pr-3">{i.name}</td>
                      <td className="py-2 pr-3 mono-num">{i.quantity} {i.unit}</td>
                      <td className="py-2"><StatusBadge status={i.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : reportType === 'alerts' ? (
              <table className="w-full text-xs text-left">
                <thead className="text-polar-frost border-b border-polar-border">
                  <tr>
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Station</th>
                    <th className="py-2 pr-3">Title</th>
                    <th className="py-2 pr-3">Severity</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-polar-border/50">
                  {report.alerts.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 pr-3 font-mono text-polar-cyan">{a.alertCode}</td>
                      <td className="py-2 pr-3">{a.station?.code}</td>
                      <td className="py-2 pr-3">{a.title}</td>
                      <td className="py-2 pr-3"><StatusBadge status={a.severity} /></td>
                      <td className="py-2"><StatusBadge status={a.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="text-polar-frost border-b border-polar-border">
                  <tr>
                    <th className="py-2 pr-3">Asset</th>
                    <th className="py-2 pr-3">Station</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Health</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-polar-border/50">
                  {report.assets.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 pr-3 font-mono text-polar-cyan">{a.assetCode}</td>
                      <td className="py-2 pr-3">{a.station?.code}</td>
                      <td className="py-2 pr-3">{a.category}</td>
                      <td className="py-2 pr-3 mono-num">{a.healthScore}%</td>
                      <td className="py-2"><StatusBadge status={a.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
};
