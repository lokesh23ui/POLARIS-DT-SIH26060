import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Droplets,
  Flame,
  Gauge,
  Package,
  Thermometer,
  Wind,
  Zap
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { SimBanner } from '../components/SimBanner';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../services/api';
import type { EnergyRecord, EnvironmentalRecord, StationOverview } from '../types';

export const CommandCentrePage: React.FC = () => {
  const { stations, alerts, selectedStation, lastSyncAt } = useApp();
  const [energySeries, setEnergySeries] = useState<EnergyRecord[]>([]);
  const [envSeries, setEnvSeries] = useState<EnvironmentalRecord[]>([]);

  useEffect(() => {
    const loadTrends = async () => {
      const qs = selectedStation !== 'ALL' ? `?station=${selectedStation}&limit=20` : '?limit=30';
      try {
        const [eRes, envRes] = await Promise.all([
          apiFetch<EnergyRecord[]>(`/api/telemetry/energy${qs}`),
          apiFetch<EnvironmentalRecord[]>(`/api/telemetry/environment${qs}`)
        ]);
        setEnergySeries(eRes);
        setEnvSeries(envRes);
      } catch {
        // handled gracefully via offline cache
      }
    };
    void loadTrends();
  }, [selectedStation, stations]);

  const visibleStations: StationOverview[] = useMemo(
    () => (selectedStation === 'ALL' ? stations : stations.filter((s) => s.code === selectedStation)),
    [stations, selectedStation]
  );

  const visibleAlerts = useMemo(
    () =>
      alerts.filter(
        (a) => a.status !== 'RESOLVED' && (selectedStation === 'ALL' || a.station?.code === selectedStation)
      ),
    [alerts, selectedStation]
  );

  const aggregates = useMemo(() => {
    if (!visibleStations.length) {
      return {
        infraHealth: 0,
        assetHealth: 0,
        powerGen: 0,
        powerLoad: 0,
        avgFuel: 0,
        avgIndoorTemp: 0,
        avgOutdoorTemp: 0,
        avgHumidity: 0,
        maxWind: 0,
        invWarnings: 0
      };
    }
    const count = visibleStations.length;
    return {
      infraHealth: Number(
        (visibleStations.reduce((s, st) => s + st.avgInfraHealth, 0) / count).toFixed(1)
      ),
      assetHealth: Number(
        (visibleStations.reduce((s, st) => s + st.avgAssetHealth, 0) / count).toFixed(1)
      ),
      powerGen: Number(
        visibleStations.reduce((s, st) => s + (st.latestEnergy?.powerGenKw ?? 0), 0).toFixed(1)
      ),
      powerLoad: Number(
        visibleStations.reduce((s, st) => s + (st.latestEnergy?.powerLoadKw ?? 0), 0).toFixed(1)
      ),
      avgFuel: Number(
        (visibleStations.reduce((s, st) => s + (st.latestEnergy?.fuelLevelPct ?? 0), 0) / count).toFixed(1)
      ),
      avgIndoorTemp: Number(
        (visibleStations.reduce((s, st) => s + (st.latestEnv?.indoorTempC ?? 0), 0) / count).toFixed(1)
      ),
      avgOutdoorTemp: Number(
        (visibleStations.reduce((s, st) => s + (st.latestEnv?.outdoorTempC ?? 0), 0) / count).toFixed(1)
      ),
      avgHumidity: Number(
        (visibleStations.reduce((s, st) => s + (st.latestEnv?.humidityPct ?? 0), 0) / count).toFixed(1)
      ),
      maxWind: Number(
        Math.max(...visibleStations.map((st) => st.latestEnv?.windSpeedMs ?? 0)).toFixed(1)
      ),
      invWarnings: visibleStations.reduce((s, st) => s + st.inventoryWarningCount, 0)
    };
  }, [visibleStations]);

  const comparisonData = useMemo(
    () =>
      stations.map((s) => ({
        name: s.code,
        'Power Gen (kW)': s.latestEnergy?.powerGenKw ?? 0,
        'Load (kW)': s.latestEnergy?.powerLoadKw ?? 0,
        'Fuel (%)': s.latestEnergy?.fuelLevelPct ?? 0,
        'Infra Health (%)': s.avgInfraHealth
      })),
    [stations]
  );

  const energyChartData = useMemo(
    () =>
      energySeries.map((r) => ({
        time: new Date(r.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        station: r.station?.code,
        gen: r.powerGenKw,
        load: r.powerLoadKw
      })),
    [energySeries]
  );

  const envChartData = useMemo(
    () =>
      envSeries.map((r) => ({
        time: new Date(r.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        indoor: r.indoorTempC,
        outdoor: r.outdoorTempC,
        wind: r.windSpeedMs
      })),
    [envSeries]
  );

  const alertCounts = useMemo(
    () => ({
      critical: visibleAlerts.filter((a) => a.severity === 'CRITICAL').length,
      warning: visibleAlerts.filter((a) => a.severity === 'WARNING').length,
      info: visibleAlerts.filter((a) => a.severity === 'INFO').length
    }),
    [visibleAlerts]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-polar-ice">Command Centre</h2>
          <p className="text-xs text-polar-frost">
            Remote Antarctic Infrastructure Overview — Maitri &amp; Bharati Stations
          </p>
        </div>
        <SimBanner />
      </div>

      {/* Station Status Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {visibleStations.map((st) => (
          <div key={st.id} className="polar-panel p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-polar-ice">{st.name}</h3>
                  <StatusBadge status={st.status} />
                  <StatusBadge status={st.connectivity} />
                </div>
                <p className="text-xs text-polar-frost mt-0.5">
                  {st.location} • {st.coordinates} • Est. {st.establishedYear}
                </p>
              </div>
              <Link
                to={`/digital-twin?station=${st.code}`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-polar-arctic/15 hover:bg-polar-arctic/25 border border-polar-arctic/40 text-xs font-medium text-polar-cyan shrink-0"
              >
                <span>Open 3D Twin</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="polar-card p-2.5">
                <div className="text-polar-frost">Power Gen / Load</div>
                <div className="mono-num text-sm font-semibold text-polar-ice mt-0.5">
                  {st.latestEnergy?.powerGenKw.toFixed(1) ?? '--'} / {st.latestEnergy?.powerLoadKw.toFixed(1) ?? '--'} kW
                </div>
              </div>
              <div className="polar-card p-2.5">
                <div className="text-polar-frost">Fuel Reserve</div>
                <div className="mono-num text-sm font-semibold text-amber-300 mt-0.5">
                  {st.latestEnergy?.fuelLevelPct.toFixed(1) ?? '--'}%
                </div>
              </div>
              <div className="polar-card p-2.5">
                <div className="text-polar-frost">In / Out Temp</div>
                <div className="mono-num text-sm font-semibold text-polar-cyan mt-0.5">
                  {st.latestEnv?.indoorTempC.toFixed(1) ?? '--'}° / {st.latestEnv?.outdoorTempC.toFixed(1) ?? '--'}°C
                </div>
              </div>
              <div className="polar-card p-2.5">
                <div className="text-polar-frost">Infra Health</div>
                <div className="mono-num text-sm font-semibold text-emerald-300 mt-0.5">
                  {st.avgInfraHealth}%
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Live KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="polar-panel p-3.5">
          <div className="flex items-center justify-between text-xs text-polar-frost">
            <span>Infra Health</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mono-num text-xl font-bold text-polar-ice mt-1">{aggregates.infraHealth}%</div>
          <div className="text-[11px] text-polar-frost">Assets: {aggregates.assetHealth}%</div>
        </div>

        <div className="polar-panel p-3.5">
          <div className="flex items-center justify-between text-xs text-polar-frost">
            <span>Power Gen / Load</span>
            <Zap className="w-4 h-4 text-polar-cyan" />
          </div>
          <div className="mono-num text-xl font-bold text-polar-ice mt-1">{aggregates.powerGen} kW</div>
          <div className="text-[11px] text-polar-frost">Load: {aggregates.powerLoad} kW</div>
        </div>

        <div className="polar-panel p-3.5">
          <div className="flex items-center justify-between text-xs text-polar-frost">
            <span>Fuel Availability</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mono-num text-xl font-bold text-polar-ice mt-1">{aggregates.avgFuel}%</div>
          <div className="text-[11px] text-polar-frost">Simulated tank avg</div>
        </div>

        <div className="polar-panel p-3.5">
          <div className="flex items-center justify-between text-xs text-polar-frost">
            <span>Thermal / Humidity</span>
            <Thermometer className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mono-num text-xl font-bold text-polar-ice mt-1">{aggregates.avgIndoorTemp}°C</div>
          <div className="text-[11px] text-polar-frost">
            Out: {aggregates.avgOutdoorTemp}°C • RH: {aggregates.avgHumidity}%
          </div>
        </div>

        <div className="polar-panel p-3.5">
          <div className="flex items-center justify-between text-xs text-polar-frost">
            <span>Peak Wind Speed</span>
            <Wind className="w-4 h-4 text-teal-400" />
          </div>
          <div className="mono-num text-xl font-bold text-polar-ice mt-1">{aggregates.maxWind} m/s</div>
          <div className="text-[11px] text-polar-frost">
            Sync: {lastSyncAt ? new Date(lastSyncAt).toLocaleTimeString() : '--'}
          </div>
        </div>

        <div className="polar-panel p-3.5">
          <div className="flex items-center justify-between text-xs text-polar-frost">
            <span>Alerts &amp; Inventory</span>
            <AlertTriangle className="w-4 h-4 text-red-400" />
          </div>
          <div className="mono-num text-xl font-bold text-polar-ice mt-1">{visibleAlerts.length} Active</div>
          <div className="text-[11px] text-amber-300">{aggregates.invWarnings} inventory warnings</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="polar-panel p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-polar-ice">Energy Generation vs Load (Simulated)</h3>
            <Gauge className="w-4 h-4 text-polar-cyan" />
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={energyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3354" />
                <XAxis dataKey="time" stroke="#94b8db" fontSize={10} />
                <YAxis stroke="#94b8db" fontSize={10} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0b1426', borderColor: '#1f3354', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area type="monotone" dataKey="gen" name="Gen (kW)" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.2} />
                <Area type="monotone" dataKey="load" name="Load (kW)" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="polar-panel p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-polar-ice">Environmental &amp; Wind Trends (Simulated)</h3>
            <Droplets className="w-4 h-4 text-polar-arctic" />
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={envChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3354" />
                <XAxis dataKey="time" stroke="#94b8db" fontSize={10} />
                <YAxis stroke="#94b8db" fontSize={10} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0b1426', borderColor: '#1f3354', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area type="monotone" dataKey="indoor" name="Indoor (°C)" stroke="#10b981" fill="#10b981" fillOpacity={0.15} />
                <Area type="monotone" dataKey="outdoor" name="Outdoor (°C)" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.15} />
                <Area type="monotone" dataKey="wind" name="Wind (m/s)" stroke="#a78bfa" fill="#a78bfa" fillOpacity={0.1} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="polar-panel p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-polar-ice">Maitri vs Bharati Comparison</h3>
            <Package className="w-4 h-4 text-polar-teal" />
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3354" />
                <XAxis dataKey="name" stroke="#94b8db" fontSize={11} />
                <YAxis stroke="#94b8db" fontSize={10} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0b1426', borderColor: '#1f3354', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Power Gen (kW)" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Load (kW)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Fuel (%)" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Infra Health (%)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Panels: Alert Severity Summary & Recent Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="polar-panel p-4 space-y-3">
          <h3 className="text-sm font-semibold text-polar-ice">Alert Severity Summary</h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="polar-card p-3 border-red-500/30">
              <div className="text-xs text-red-300">CRITICAL</div>
              <div className="mono-num text-2xl font-bold text-red-300 mt-1">{alertCounts.critical}</div>
            </div>
            <div className="polar-card p-3 border-amber-500/30">
              <div className="text-xs text-amber-300">WARNING</div>
              <div className="mono-num text-2xl font-bold text-amber-300 mt-1">{alertCounts.warning}</div>
            </div>
            <div className="polar-card p-3 border-sky-500/30">
              <div className="text-xs text-sky-300">INFO</div>
              <div className="mono-num text-2xl font-bold text-sky-300 mt-1">{alertCounts.info}</div>
            </div>
          </div>

          <h4 className="text-xs font-semibold text-polar-frost pt-2">Critical Infrastructure Status</h4>
          <div className="space-y-2 text-xs">
            {visibleStations.map((st) => (
              <div key={st.id} className="polar-card p-2.5 flex items-center justify-between">
                <div>
                  <div className="font-medium text-polar-ice">{st.code} Power &amp; Water</div>
                  <div className="text-polar-frost">
                    Gen: {st.latestEnergy?.generatorStatus ?? '--'} • Water: {st.latestEnv?.waterPressureBar ?? '--'} bar
                  </div>
                </div>
                <StatusBadge status={st.latestEnergy?.generatorStatus ?? 'UNKNOWN'} />
              </div>
            ))}
          </div>
        </div>

        <div className="polar-panel p-4 lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-polar-ice">Active Operational Alerts &amp; Recent Events</h3>
            <Link to="/alerts" className="text-xs text-polar-cyan hover:underline">
              Manage all alerts
            </Link>
          </div>
          {visibleAlerts.length === 0 ? (
            <div className="polar-card p-6 text-center text-xs text-polar-frost">
              No active alerts across selected stations. All monitored demo parameters are within configured rules.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {visibleAlerts.slice(0, 8).map((alert) => (
                <div
                  key={alert.id}
                  className="polar-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={alert.severity} />
                      <span className="font-semibold text-polar-ice">{alert.title}</span>
                    </div>
                    <p className="text-polar-frost mt-1">{alert.description}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <StatusBadge status={alert.status} />
                    <div className="mono-num text-[11px] text-polar-frost mt-1">
                      {new Date(alert.createdAt).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
