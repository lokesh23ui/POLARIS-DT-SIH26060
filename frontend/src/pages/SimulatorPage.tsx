import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  Cpu,
  Droplets,
  Flame,
  Play,
  RotateCcw,
  Sliders,
  Square,
  StepForward,
  Thermometer,
  WifiOff,
  Zap
} from 'lucide-react';
import { SimBanner } from '../components/SimBanner';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../services/api';
import type { Sensor, StationCode } from '../types';

const FAULT_SCENARIOS = [
  { id: 'GENERATOR_FAILURE', label: 'Generator Failure', icon: Zap, tone: 'red' },
  { id: 'POWER_LOAD_SPIKE', label: 'Sudden Load Spike', icon: AlertOctagon, tone: 'amber' },
  { id: 'FUEL_SHORTAGE', label: 'Fuel Shortage (<15%)', icon: Flame, tone: 'amber' },
  { id: 'TEMP_EXCURSION', label: 'Temperature Excursion', icon: Thermometer, tone: 'red' },
  { id: 'WATER_PUMP_FAILURE', label: 'Water Pump Failure', icon: Droplets, tone: 'red' },
  { id: 'SENSOR_DISCONNECT', label: 'Sensor Disconnection', icon: Cpu, tone: 'amber' },
  { id: 'NETWORK_INTERRUPTION', label: 'Network Interruption', icon: WifiOff, tone: 'red' }
] as const;

export const SimulatorPage: React.FC = () => {
  const { simulatorState, hasPermission, showToast, refreshCoreData } = useApp();
  const [stationCode, setStationCode] = useState<StationCode>('MAITRI');
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [overrideDraft, setOverrideDraft] = useState<Record<string, string>>({});

  const loadSensors = async () => {
    try {
      const res = await apiFetch<Sensor[]>(`/api/telemetry/sensors?station=${stationCode}`);
      setSensors(res);
    } catch {
      // handled
    }
  };

  useEffect(() => {
    void loadSensors();
  }, [stationCode, simulatorState?.tickCount]);

  const sendControl = async (action: 'START' | 'STOP' | 'STEP', speedMultiplier?: 1 | 2 | 5) => {
    try {
      await apiFetch('/api/simulator/control', {
        method: 'POST',
        body: JSON.stringify({ action, speedMultiplier })
      });
      await refreshCoreData();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const injectFault = async (fault: string) => {
    try {
      await apiFetch('/api/simulator/inject-fault', {
        method: 'POST',
        body: JSON.stringify({ stationCode, fault })
      });
      showToast(
        fault === 'RESET_NOMINAL'
          ? `${stationCode} restored to nominal simulated baseline.`
          : `Injected simulated incident: ${fault} at ${stationCode}`,
        fault === 'RESET_NOMINAL' ? 'info' : 'warn'
      );
      await refreshCoreData();
      await loadSensors();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const applyOverride = async (sensorCode: string, clear = false) => {
    const raw = overrideDraft[sensorCode];
    const value = clear ? null : Number(raw);
    if (!clear && Number.isNaN(value)) return;
    try {
      await apiFetch('/api/simulator/override', {
        method: 'POST',
        body: JSON.stringify({ stationCode, sensorCode, value })
      });
      showToast(
        clear ? `Cleared override for ${sensorCode}` : `Set ${sensorCode} override = ${value}`,
        'info'
      );
      await refreshCoreData();
      await loadSensors();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const profile = simulatorState?.profiles?.[stationCode];
  const canRun = hasPermission('run_simulator');

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-polar-ice">IoT Sensor Simulator &amp; Incident Lab</h2>
          <p className="text-xs text-polar-frost">
            Configure Simulation Speed, Inject Controlled Operational Faults &amp; Override Telemetry Streams
          </p>
        </div>
        <SimBanner label="SIMULATOR ENGINE — Every generated reading is stamped isSimulated=true and published over MQTT + WebSockets." />
      </div>

      {/* Engine Controls */}
      <div className="polar-panel p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={simulatorState?.running ? 'RUNNING' : 'OFFLINE'} />
          <span className="text-polar-frost">
            Ticks: <strong className="mono-num text-polar-ice">{simulatorState?.tickCount ?? 0}</strong>
          </span>
          <span className="text-polar-frost">
            Speed: <strong className="mono-num text-polar-cyan">{simulatorState?.speedMultiplier ?? 1}x</strong>
          </span>
        </div>

        {canRun && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => sendControl(simulatorState?.running ? 'STOP' : 'START')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
                simulatorState?.running
                  ? 'bg-red-500/20 border border-red-500/40 text-red-300'
                  : 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
              }`}
            >
              {simulatorState?.running ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{simulatorState?.running ? 'Stop Simulator' : 'Start Simulator'}</span>
            </button>

            <button
              onClick={() => sendControl('STEP')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-polar-border text-polar-ice hover:border-polar-cyan"
            >
              <StepForward className="w-3.5 h-3.5" />
              <span>Single Tick</span>
            </button>

            <div className="flex bg-polar-surface border border-polar-border rounded-lg p-0.5">
              {([1, 2, 5] as const).map((sp) => (
                <button
                  key={sp}
                  onClick={() => sendControl(simulatorState?.running ? 'START' : 'STOP', sp)}
                  className={`px-2.5 py-1 rounded ${
                    simulatorState?.speedMultiplier === sp
                      ? 'bg-polar-arctic/20 text-polar-cyan font-bold'
                      : 'text-polar-frost'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Station Profile & Fault Injection */}
      <div className="polar-panel p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex bg-polar-surface border border-polar-border rounded-lg p-0.5 text-xs">
            {(['MAITRI', 'BHARATI'] as StationCode[]).map((code) => (
              <button
                key={code}
                onClick={() => setStationCode(code)}
                className={`px-3 py-1.5 rounded-md font-medium ${
                  stationCode === code
                    ? 'bg-polar-arctic/20 text-polar-ice border border-polar-arctic/40'
                    : 'text-polar-frost'
                }`}
              >
                {code} Station Profile
              </button>
            ))}
          </div>

          {canRun && (
            <button
              onClick={() => injectFault('RESET_NOMINAL')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset {stationCode} to Nominal</span>
            </button>
          )}
        </div>

        <div className="text-xs text-polar-frost">
          Active Injected Faults:{' '}
          {profile?.activeFaults.length ? (
            <span className="text-red-300 font-semibold">{profile.activeFaults.join(', ')}</span>
          ) : (
            <span className="text-emerald-300">None (Nominal bounded variation)</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {FAULT_SCENARIOS.map((f) => {
            const Icon = f.icon;
            const active = profile?.activeFaults.includes(f.id);
            return (
              <button
                key={f.id}
                disabled={!canRun}
                onClick={() => injectFault(f.id)}
                className={`p-3 rounded-lg border text-left text-xs flex items-center gap-2.5 transition-colors disabled:opacity-50 ${
                  active
                    ? 'bg-red-500/20 border-red-400 text-red-100'
                    : 'bg-polar-surface border-polar-border text-polar-ice hover:border-amber-400/60'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${f.tone === 'red' ? 'text-red-400' : 'text-amber-400'}`} />
                <div>
                  <div className="font-semibold">{f.label}</div>
                  <div className="text-[10px] text-polar-frost">{active ? 'Active Fault' : 'Click to Inject'}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Individual Sensor Controls */}
      <div className="polar-panel p-4 space-y-3">
        <h3 className="text-sm font-semibold text-polar-ice flex items-center gap-2">
          <Sliders className="w-4 h-4 text-polar-cyan" />
          <span>Individual Sensor Overrides ({stationCode} — Simulated Values)</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {sensors.map((s) => {
            const hasOverride = profile?.overrides?.[s.sensorCode] !== undefined;
            return (
              <div key={s.id} className="polar-card p-3 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-polar-ice">{s.name}</div>
                    <div className="font-mono text-[11px] text-polar-cyan">{s.sensorCode}</div>
                  </div>
                  <div className="text-right">
                    <div className="mono-num font-bold text-sm text-polar-ice">
                      {s.isOnline ? `${s.lastValue} ${s.unit}` : 'OFFLINE'}
                    </div>
                    {hasOverride && <span className="text-[10px] text-amber-300">Manual Override</span>}
                  </div>
                </div>

                {canRun && (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.5"
                      placeholder={String(s.lastValue)}
                      value={overrideDraft[s.sensorCode] ?? ''}
                      onChange={(e) => setOverrideDraft({ ...overrideDraft, [s.sensorCode]: e.target.value })}
                      className="flex-1 px-2 py-1 rounded bg-polar-bg border border-polar-border text-polar-ice"
                    />
                    <button
                      onClick={() => applyOverride(s.sensorCode, false)}
                      className="px-2.5 py-1 rounded bg-polar-arctic/20 border border-polar-arctic/40 text-polar-cyan"
                    >
                      Set
                    </button>
                    {hasOverride && (
                      <button
                        onClick={() => applyOverride(s.sensorCode, true)}
                        className="px-2 py-1 rounded border border-polar-border text-polar-frost"
                      >
                        Auto
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
