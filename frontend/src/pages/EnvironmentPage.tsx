import React, { useEffect, useMemo, useState } from 'react';
import { CloudSnow, Compass, Droplets, Gauge, Sliders, Thermometer, Wind } from 'lucide-react';
import {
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
import type { EnvironmentalRecord, Sensor } from '../types';

export const EnvironmentPage: React.FC = () => {
  const { stations, alerts, selectedStation, hasPermission, showToast, refreshCoreData } = useApp();
  const [envRecords, setEnvRecords] = useState<EnvironmentalRecord[]>([]);
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [editingSensor, setEditingSensor] = useState<Sensor | null>(null);
  const [thresholds, setThresholds] = useState({ minThreshold: 0, maxThreshold: 0, warningLow: 0, warningHigh: 0 });

  const loadData = async () => {
    const qs = selectedStation !== 'ALL' ? `?station=${selectedStation}` : '';
    try {
      const [envRes, senRes] = await Promise.all([
        apiFetch<EnvironmentalRecord[]>(`/api/telemetry/environment${qs}${qs ? '&' : '?'}limit=30`),
        apiFetch<Sensor[]>(`/api/telemetry/sensors${qs}`)
      ]);
      setEnvRecords(envRes);
      setSensors(senRes);
    } catch {
      // handled offline
    }
  };

  useEffect(() => {
    void loadData();
  }, [selectedStation, stations]);

  const visibleStations = useMemo(
    () => (selectedStation === 'ALL' ? stations : stations.filter((s) => s.code === selectedStation)),
    [stations, selectedStation]
  );

  const envAlerts = useMemo(
    () =>
      alerts.filter(
        (a) =>
          ['TEMPERATURE_EXCURSION', 'WATER_PUMP_MALFUNCTION', 'SENSOR_MALFUNCTION', 'EQUIPMENT_FAULT'].includes(a.type) &&
          (selectedStation === 'ALL' || a.station?.code === selectedStation)
      ),
    [alerts, selectedStation]
  );

  const chartData = useMemo(
    () =>
      envRecords.map((r) => ({
        time: new Date(r.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        indoor: r.indoorTempC,
        outdoor: r.outdoorTempC,
        humidity: r.humidityPct,
        wind: r.windSpeedMs,
        pressure: r.pressureHpa
      })),
    [envRecords]
  );

  const openThresholdEditor = (s: Sensor) => {
    setEditingSensor(s);
    setThresholds({
      minThreshold: s.minThreshold,
      maxThreshold: s.maxThreshold,
      warningLow: s.warningLow,
      warningHigh: s.warningHigh
    });
  };

  const saveThresholds = async () => {
    if (!editingSensor) return;
    try {
      await apiFetch(`/api/telemetry/sensors/${editingSensor.id}/thresholds`, {
        method: 'PATCH',
        body: JSON.stringify(thresholds)
      });
      showToast(`Updated demo thresholds for ${editingSensor.sensorCode}`, 'info');
      setEditingSensor(null);
      await loadData();
      await refreshCoreData();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-polar-ice">Environmental &amp; Water Monitoring</h2>
          <p className="text-xs text-polar-frost">
            Indoor/Outdoor Climate, Barometric Pressure, Wind Vectors &amp; Water Intake Systems
          </p>
        </div>
        <SimBanner />
      </div>

      {/* Real-Time Sensor Cards per Station */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {visibleStations.map((st) => {
          const ev = st.latestEnv;
          return (
            <div key={st.id} className="polar-panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-polar-ice">{st.name}</h3>
                  <p className="text-xs text-polar-frost">Water source: {st.waterSource}</p>
                </div>
                <StatusBadge status={st.status} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="polar-card p-2.5">
                  <div className="flex items-center justify-between text-polar-frost">
                    <span>Indoor Temp</span>
                    <Thermometer className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="mono-num text-base font-bold mt-1">{ev?.indoorTempC.toFixed(1) ?? '--'}°C</div>
                </div>
                <div className="polar-card p-2.5">
                  <div className="flex items-center justify-between text-polar-frost">
                    <span>Outdoor Temp</span>
                    <CloudSnow className="w-3.5 h-3.5 text-sky-400" />
                  </div>
                  <div className="mono-num text-base font-bold mt-1">{ev?.outdoorTempC.toFixed(1) ?? '--'}°C</div>
                </div>
                <div className="polar-card p-2.5">
                  <div className="flex items-center justify-between text-polar-frost">
                    <span>Humidity / Press</span>
                    <Gauge className="w-3.5 h-3.5 text-polar-cyan" />
                  </div>
                  <div className="mono-num text-base font-bold mt-1">
                    {ev?.humidityPct.toFixed(0) ?? '--'}% / {ev?.pressureHpa.toFixed(0) ?? '--'} hPa
                  </div>
                </div>
                <div className="polar-card p-2.5">
                  <div className="flex items-center justify-between text-polar-frost">
                    <span>Wind / Dir</span>
                    <Wind className="w-3.5 h-3.5 text-indigo-300" />
                  </div>
                  <div className="mono-num text-base font-bold mt-1">
                    {ev?.windSpeedMs.toFixed(1) ?? '--'} m/s • {ev?.windDirDeg ?? '--'}°
                  </div>
                </div>
              </div>

              <div className="polar-card p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-teal-400" />
                  <span className="font-medium text-polar-ice">Water System Parameters (Simulated):</span>
                </div>
                <div className="flex items-center gap-4 mono-num text-polar-frost">
                  <span>Temp: <strong className="text-polar-ice">{ev?.waterTempC.toFixed(1) ?? '--'}°C</strong></span>
                  <span>pH: <strong className="text-polar-ice">{ev?.waterPh.toFixed(2) ?? '--'}</strong></span>
                  <span>Pressure: <strong className="text-polar-cyan">{ev?.waterPressureBar.toFixed(2) ?? '--'} bar</strong></span>
                  <span>Snowfall: <strong className="text-polar-ice">{ev?.snowfallMm.toFixed(1) ?? '0.0'} mm</strong></span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Historical Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="polar-panel p-4">
          <h3 className="text-sm font-semibold text-polar-ice mb-3">
            Temperature &amp; Humidity Trend Analysis (Simulated)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3354" />
                <XAxis dataKey="time" stroke="#94b8db" fontSize={10} />
                <YAxis stroke="#94b8db" fontSize={10} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1426', borderColor: '#1f3354', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line type="monotone" dataKey="indoor" name="Indoor (°C)" stroke="#10b981" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="outdoor" name="Outdoor (°C)" stroke="#38bdf8" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="humidity" name="Humidity (%)" stroke="#f59e0b" dot={false} strokeWidth={1.8} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="polar-panel p-4">
          <h3 className="text-sm font-semibold text-polar-ice mb-3">
            Wind Speed &amp; Atmospheric Pressure (Simulated)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3354" />
                <XAxis dataKey="time" stroke="#94b8db" fontSize={10} />
                <YAxis yAxisId="left" stroke="#94b8db" fontSize={10} />
                <YAxis yAxisId="right" orientation="right" stroke="#94b8db" fontSize={10} domain={[930, 1030]} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1426', borderColor: '#1f3354', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line yAxisId="left" type="monotone" dataKey="wind" name="Wind (m/s)" stroke="#22d3ee" dot={false} strokeWidth={2} />
                <Line yAxisId="right" type="monotone" dataKey="pressure" name="Pressure (hPa)" stroke="#a78bfa" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Configurable Demo Sensor Thresholds */}
      <div className="polar-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-polar-ice flex items-center gap-2">
            <Compass className="w-4 h-4 text-polar-cyan" />
            <span>Sensor Registry &amp; Configurable Demo Thresholds</span>
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-polar-frost border-b border-polar-border">
              <tr>
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-3">Station</th>
                <th className="py-2 pr-3">Sensor</th>
                <th className="py-2 pr-3">Last Reading</th>
                <th className="py-2 pr-3">Warning Band</th>
                <th className="py-2 pr-3">Critical Band</th>
                <th className="py-2 pr-3">State</th>
                <th className="py-2 text-right">Config</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-polar-border/50">
              {sensors.map((s) => (
                <tr key={s.id} className="hover:bg-polar-elevated/30">
                  <td className="py-2 pr-3 font-mono text-polar-cyan">{s.sensorCode}</td>
                  <td className="py-2 pr-3">{s.station?.code}</td>
                  <td className="py-2 pr-3">{s.name}</td>
                  <td className="py-2 pr-3 mono-num font-semibold">
                    {s.isOnline ? `${s.lastValue} ${s.unit}` : 'OFFLINE'}
                  </td>
                  <td className="py-2 pr-3 mono-num text-amber-300">
                    {s.warningLow} to {s.warningHigh} {s.unit}
                  </td>
                  <td className="py-2 pr-3 mono-num text-red-300">
                    {s.minThreshold} to {s.maxThreshold} {s.unit}
                  </td>
                  <td className="py-2 pr-3">
                    <StatusBadge status={s.isOnline ? 'ONLINE' : 'OFFLINE'} />
                  </td>
                  <td className="py-2 text-right">
                    {hasPermission('configure_thresholds') && (
                      <button
                        onClick={() => openThresholdEditor(s)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-polar-border hover:border-polar-cyan text-polar-frost hover:text-polar-ice"
                      >
                        <Sliders className="w-3 h-3" />
                        <span>Thresholds</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Environmental Alerts Table */}
      <div className="polar-panel p-4 space-y-3">
        <h3 className="text-sm font-semibold text-polar-ice">Environmental &amp; Sensor Alerts</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-polar-frost border-b border-polar-border">
              <tr>
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 pr-3">Station</th>
                <th className="py-2 pr-3">Sensor / Event</th>
                <th className="py-2 pr-3">Reading</th>
                <th className="py-2 pr-3">Threshold</th>
                <th className="py-2 pr-3">Severity</th>
                <th className="py-2">Recommended Response</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-polar-border/50">
              {envAlerts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-4 text-center text-polar-frost">
                    No environmental or water sensor alerts recorded.
                  </td>
                </tr>
              ) : (
                envAlerts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3 mono-num">{new Date(a.createdAt).toLocaleString()}</td>
                    <td className="py-2 pr-3">{a.station?.code}</td>
                    <td className="py-2 pr-3 font-medium text-polar-ice">{a.title}</td>
                    <td className="py-2 pr-3 mono-num text-amber-300">{a.currentValue}</td>
                    <td className="py-2 pr-3 mono-num">{a.thresholdValue}</td>
                    <td className="py-2 pr-3"><StatusBadge status={a.severity} /></td>
                    <td className="py-2 text-polar-frost">{a.recommendedAction}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Threshold Config Modal */}
      {editingSensor && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="polar-panel max-w-md w-full p-5 space-y-4">
            <h3 className="font-bold text-sm text-polar-ice">
              Configure Demo Thresholds — {editingSensor.sensorCode} ({editingSensor.unit})
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-polar-frost block mb-1">Critical Min</label>
                <input
                  type="number"
                  step="0.1"
                  value={thresholds.minThreshold}
                  onChange={(e) => setThresholds({ ...thresholds, minThreshold: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                />
              </div>
              <div>
                <label className="text-polar-frost block mb-1">Critical Max</label>
                <input
                  type="number"
                  step="0.1"
                  value={thresholds.maxThreshold}
                  onChange={(e) => setThresholds({ ...thresholds, maxThreshold: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                />
              </div>
              <div>
                <label className="text-polar-frost block mb-1">Warning Low</label>
                <input
                  type="number"
                  step="0.1"
                  value={thresholds.warningLow}
                  onChange={(e) => setThresholds({ ...thresholds, warningLow: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                />
              </div>
              <div>
                <label className="text-polar-frost block mb-1">Warning High</label>
                <input
                  type="number"
                  step="0.1"
                  value={thresholds.warningHigh}
                  onChange={(e) => setThresholds({ ...thresholds, warningHigh: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setEditingSensor(null)}
                className="px-3 py-1.5 rounded-lg border border-polar-border text-xs text-polar-frost"
              >
                Cancel
              </button>
              <button
                onClick={saveThresholds}
                className="px-3 py-1.5 rounded-lg bg-polar-arctic text-slate-950 font-semibold text-xs"
              >
                Save Thresholds
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
