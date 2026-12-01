import React, { useEffect, useMemo, useState } from 'react';
import { BatteryCharging, Flame, Gauge, Power, ShieldAlert, Zap } from 'lucide-react';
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
import { apiFetch } from '../services/api';
import type { EnergyRecord, StationCode } from '../types';

export const EnergyPage: React.FC = () => {
  const { stations, alerts, selectedStation, hasPermission, showToast, refreshCoreData } = useApp();
  const [records, setRecords] = useState<EnergyRecord[]>([]);
  const [pendingCmd, setPendingCmd] = useState<{
    stationCode: StationCode;
    command: 'GENERATOR_START' | 'GENERATOR_STOP' | 'LOAD_SHED_NONCRITICAL';
    label: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = async () => {
      const qs = selectedStation !== 'ALL' ? `?station=${selectedStation}&limit=30` : '?limit=40';
      try {
        const res = await apiFetch<EnergyRecord[]>(`/api/telemetry/energy${qs}`);
        setRecords(res);
      } catch {
        // offline fallback handled
      }
    };
    void load();
  }, [selectedStation, stations]);

  const visibleStations = useMemo(
    () => (selectedStation === 'ALL' ? stations : stations.filter((s) => s.code === selectedStation)),
    [stations, selectedStation]
  );

  const energyAlerts = useMemo(
    () =>
      alerts.filter(
        (a) =>
          a.status !== 'RESOLVED' &&
          ['CRITICAL_POWER_FAILURE', 'LOW_FUEL', 'ABNORMAL_POWER_CONSUMPTION'].includes(a.type) &&
          (selectedStation === 'ALL' || a.station?.code === selectedStation)
      ),
    [alerts, selectedStation]
  );

  const chartSeries = useMemo(
    () =>
      records.map((r) => ({
        time: new Date(r.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        gen: r.powerGenKw,
        load: r.powerLoadKw,
        fuel: r.fuelLevelPct,
        flow: r.fuelFlowLph
      })),
    [records]
  );

  const comparison = useMemo(
    () =>
      stations.map((s) => ({
        station: s.code,
        'Gen (kW)': s.latestEnergy?.powerGenKw ?? 0,
        'Load (kW)': s.latestEnergy?.powerLoadKw ?? 0,
        'Efficiency (%)': s.latestEnergy?.efficiencyPct ?? 0,
        'Battery SOC (%)': s.latestEnergy?.batterySocPct ?? 0
      })),
    [stations]
  );

  const executeCommand = async () => {
    if (!pendingCmd) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/telemetry/commands', {
        method: 'POST',
        offlineStation: pendingCmd.stationCode,
        offlineEntityType: 'REMOTE_COMMAND',
        body: JSON.stringify({
          stationCode: pendingCmd.stationCode,
          command: pendingCmd.command,
          confirmed: true
        })
      });
      showToast(res.message, 'info');
      await refreshCoreData();
    } catch (err) {
      showToast((err as Error).message, 'warn');
    } finally {
      setBusy(false);
      setPendingCmd(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-polar-ice">Energy Intelligence</h2>
          <p className="text-xs text-polar-frost">
            Power Generation, Microgrid Distribution, Fuel Burn &amp; Battery Storage (Simulated Telemetry)
          </p>
        </div>
        <SimBanner label="SIMULATED ENERGY TELEMETRY — Generator, voltage, fuel burn, and load figures are configurable demo feeds, not actual Maitri/Bharati meters." />
      </div>

      {/* Station Generator & Electrical Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {visibleStations.map((st) => {
          const e = st.latestEnergy;
          const isRunning = e?.generatorStatus === 'RUNNING';
          return (
            <div key={st.id} className="polar-panel p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-polar-ice">{st.name}</h3>
                    <StatusBadge status={e?.generatorStatus ?? 'UNKNOWN'} />
                  </div>
                  <p className="text-xs text-polar-frost">
                    Simulated primary power &amp; ESS telemetry
                  </p>
                </div>

                {hasPermission('send_commands') && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        setPendingCmd({
                          stationCode: st.code,
                          command: isRunning ? 'GENERATOR_STOP' : 'GENERATOR_START',
                          label: isRunning
                            ? `Stop Simulated Generator at ${st.code}`
                            : `Start Simulated Generator at ${st.code}`
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 ${
                        isRunning
                          ? 'bg-red-500/15 border-red-500/40 text-red-300 hover:bg-red-500/25'
                          : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{isRunning ? 'Sim Stop Gen' : 'Sim Start Gen'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="polar-card p-3">
                  <div className="flex items-center justify-between text-polar-frost">
                    <span>Generation</span>
                    <Zap className="w-3.5 h-3.5 text-polar-cyan" />
                  </div>
                  <div className="mono-num text-lg font-bold text-polar-ice mt-1">
                    {e?.powerGenKw.toFixed(1) ?? '--'} kW
                  </div>
                  <div className="text-[11px] text-polar-frost">Load: {e?.powerLoadKw.toFixed(1) ?? '--'} kW</div>
                </div>

                <div className="polar-card p-3">
                  <div className="flex items-center justify-between text-polar-frost">
                    <span>Fuel Reserve</span>
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <div className="mono-num text-lg font-bold text-amber-300 mt-1">
                    {e?.fuelLevelPct.toFixed(1) ?? '--'}%
                  </div>
                  <div className="text-[11px] text-polar-frost">Burn: {e?.fuelFlowLph.toFixed(1) ?? '--'} L/h</div>
                </div>

                <div className="polar-card p-3">
                  <div className="flex items-center justify-between text-polar-frost">
                    <span>Battery ESS</span>
                    <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="mono-num text-lg font-bold text-emerald-300 mt-1">
                    {e?.batterySocPct.toFixed(1) ?? '--'}%
                  </div>
                  <div className="text-[11px] text-polar-frost">Eff: {e?.efficiencyPct.toFixed(1) ?? '--'}%</div>
                </div>

                <div className="polar-card p-3">
                  <div className="flex items-center justify-between text-polar-frost">
                    <span>Bus V / A</span>
                    <Gauge className="w-3.5 h-3.5 text-sky-400" />
                  </div>
                  <div className="mono-num text-lg font-bold text-polar-ice mt-1">
                    {e?.voltageV.toFixed(0) ?? '--'} V
                  </div>
                  <div className="text-[11px] text-polar-frost">{e?.currentA.toFixed(1) ?? '--'} A (3-ph)</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="polar-panel p-4">
          <h3 className="text-sm font-semibold text-polar-ice mb-3">
            Historical Power &amp; Fuel Consumption Analytics (Simulated)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3354" />
                <XAxis dataKey="time" stroke="#94b8db" fontSize={10} />
                <YAxis stroke="#94b8db" fontSize={10} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1426', borderColor: '#1f3354', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line type="monotone" dataKey="gen" name="Power Gen (kW)" stroke="#22d3ee" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="load" name="Power Load (kW)" stroke="#f59e0b" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="flow" name="Fuel Flow (L/h)" stroke="#10b981" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="polar-panel p-4">
          <h3 className="text-sm font-semibold text-polar-ice mb-3">
            Station-Wise Energy Comparison (Maitri vs Bharati)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3354" />
                <XAxis dataKey="station" stroke="#94b8db" fontSize={11} />
                <YAxis stroke="#94b8db" fontSize={10} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1426', borderColor: '#1f3354', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Gen (kW)" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Load (kW)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Efficiency (%)" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Battery SOC (%)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Energy & Fuel Alerts */}
      <div className="polar-panel p-4 space-y-3">
        <h3 className="text-sm font-semibold text-polar-ice">
          Energy, Fuel &amp; Abnormal Consumption Alerts ({energyAlerts.length})
        </h3>
        {energyAlerts.length === 0 ? (
          <div className="polar-card p-4 text-xs text-polar-frost">
            No active energy or fuel anomalies. Use the IoT Sensor Simulator to inject a Generator Failure, Power Load Spike, or Fuel Shortage scenario.
          </div>
        ) : (
          <div className="space-y-2">
            {energyAlerts.map((a) => (
              <div key={a.id} className="polar-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={a.severity} />
                    <span className="font-semibold text-polar-ice">{a.title}</span>
                  </div>
                  <p className="text-polar-frost mt-1">{a.description}</p>
                  <p className="text-polar-cyan mt-1">Action: {a.recommendedAction}</p>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Simulated Remote Command Confirmation Modal */}
      {pendingCmd && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="polar-panel max-w-md w-full p-5 space-y-4">
            <div className="flex items-center gap-2 text-amber-300">
              <ShieldAlert className="w-5 h-5" />
              <h3 className="font-bold text-sm">Confirm Simulated Operational Command</h3>
            </div>
            <p className="text-xs text-polar-frost">
              You are about to dispatch <strong className="text-polar-ice">{pendingCmd.label}</strong> via MQTT command channel. This is a simulated control action for prototype demonstration and will be recorded in the audit log.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPendingCmd(null)}
                className="px-3 py-1.5 rounded-lg border border-polar-border text-xs text-polar-frost"
              >
                Cancel
              </button>
              <button
                onClick={executeCommand}
                disabled={busy}
                className="px-3 py-1.5 rounded-lg bg-polar-arctic text-slate-950 font-semibold text-xs"
              >
                {busy ? 'Dispatching...' : 'Confirm Simulated Command'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
