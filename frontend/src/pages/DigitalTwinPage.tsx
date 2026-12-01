import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Box, Info, Layers, ShieldAlert, Wrench } from 'lucide-react';
import { SimBanner } from '../components/SimBanner';
import { Station2DSchematic } from '../components/Station2DSchematic';
import { Station3DScene } from '../components/Station3DScene';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../services/api';
import type { Building, EnergyRecord, EnvironmentalRecord, StationCode, StationOverview } from '../types';

interface TwinResponse {
  station: StationOverview;
  buildings: Building[];
  latestEnv: EnvironmentalRecord | null;
  latestEnergy: EnergyRecord | null;
}

function isWebGLSupported(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

export const DigitalTwinPage: React.FC = () => {
  const { selectedStation, stations } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStation = (searchParams.get('station')?.toUpperCase() as StationCode) || (selectedStation === 'BHARATI' ? 'BHARATI' : 'MAITRI');

  const [stationCode, setStationCode] = useState<StationCode>(initialStation);
  const [twinData, setTwinData] = useState<TwinResponse | null>(null);
  const [selectedBuilding, setSelectedBuilding] = useState<Building | null>(null);
  const [viewMode, setViewMode] = useState<'3D' | '2D'>(() => (isWebGLSupported() ? '3D' : '2D'));

  useEffect(() => {
    if (selectedStation === 'MAITRI' || selectedStation === 'BHARATI') {
      setStationCode(selectedStation);
    }
  }, [selectedStation]);

  useEffect(() => {
    const loadTwin = async () => {
      try {
        const res = await apiFetch<TwinResponse>(`/api/stations/${stationCode}/twin`);
        setTwinData(res);
        setSelectedBuilding((prev) => {
          if (!prev) return res.buildings[0] ?? null;
          return res.buildings.find((b) => b.id === prev.id) ?? res.buildings[0] ?? null;
        });
      } catch (err) {
        console.warn('[DigitalTwin] Failed to load twin:', (err as Error).message);
      }
    };
    void loadTwin();
  }, [stationCode, stations]);

  const handleStationSwitch = (code: StationCode) => {
    setStationCode(code);
    setSelectedBuilding(null);
    setSearchParams({ station: code });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-polar-ice">Interactive 3D Digital Twin</h2>
          <p className="text-xs text-polar-frost">
            Illustrative spatial infrastructure twin for Maitri &amp; Bharati Research Stations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-polar-surface border border-polar-border rounded-lg p-0.5 text-xs">
            {(['MAITRI', 'BHARATI'] as StationCode[]).map((code) => (
              <button
                key={code}
                onClick={() => handleStationSwitch(code)}
                className={`px-3 py-1.5 rounded-md font-medium ${
                  stationCode === code
                    ? 'bg-polar-arctic/20 text-polar-ice border border-polar-arctic/40'
                    : 'text-polar-frost hover:text-polar-ice'
                }`}
              >
                {code === 'MAITRI' ? 'Maitri (Schirmacher Oasis)' : 'Bharati (Larsemann Hills)'}
              </button>
            ))}
          </div>

          <div className="flex bg-polar-surface border border-polar-border rounded-lg p-0.5 text-xs">
            <button
              onClick={() => setViewMode('3D')}
              className={`px-2.5 py-1.5 rounded-md flex items-center gap-1 ${
                viewMode === '3D' ? 'bg-polar-cyan/20 text-polar-cyan' : 'text-polar-frost'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D Twin</span>
            </button>
            <button
              onClick={() => setViewMode('2D')}
              className={`px-2.5 py-1.5 rounded-md flex items-center gap-1 ${
                viewMode === '2D' ? 'bg-polar-cyan/20 text-polar-cyan' : 'text-polar-frost'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>2D Schematic</span>
            </button>
          </div>
        </div>
      </div>

      <SimBanner label="ILLUSTRATIVE DIGITAL TWIN MODEL: Spatial layouts are illustrative prototype models based on public NCPOR station infrastructure categories — not official engineering blueprints." />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* 3D / 2D Canvas */}
        <div className="xl:col-span-2 space-y-3">
          {twinData &&
            (viewMode === '3D' ? (
              <Station3DScene
                stationCode={stationCode}
                buildings={twinData.buildings}
                selectedBuildingId={selectedBuilding?.id ?? null}
                onSelectBuilding={setSelectedBuilding}
                windSpeedMs={twinData.latestEnv?.windSpeedMs ?? 12}
              />
            ) : (
              <Station2DSchematic
                stationCode={stationCode}
                buildings={twinData.buildings}
                selectedBuildingId={selectedBuilding?.id ?? null}
                onSelectBuilding={setSelectedBuilding}
              />
            ))}

          {/* Quick Building Selector Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {twinData?.buildings.map((b) => (
              <button
                key={b.id}
                onClick={() => setSelectedBuilding(b)}
                className={`p-2.5 rounded-lg border text-left text-xs transition-colors ${
                  selectedBuilding?.id === b.id
                    ? 'bg-polar-arctic/15 border-polar-cyan text-polar-ice'
                    : 'bg-polar-surface border-polar-border text-polar-frost hover:border-polar-arctic/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold truncate text-polar-ice">{b.code}</span>
                  <StatusBadge status={b.status} />
                </div>
                <div className="truncate mt-1">{b.category}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Building / Asset Inspector Drawer */}
        <div className="polar-panel p-4 space-y-4 max-h-[640px] overflow-y-auto">
          {!selectedBuilding ? (
            <div className="text-xs text-polar-frost py-12 text-center">
              Click any building or infrastructure module in the Digital Twin to inspect its telemetry, health score, maintenance logs, and active alerts.
            </div>
          ) : (
            <>
              <div className="border-b border-polar-border pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-polar-cyan font-mono">{selectedBuilding.code}</div>
                    <h3 className="text-base font-bold text-polar-ice">{selectedBuilding.name}</h3>
                    <p className="text-xs text-polar-frost">
                      {stationCode} • {selectedBuilding.category} ({selectedBuilding.zone})
                    </p>
                  </div>
                  <StatusBadge status={selectedBuilding.status} />
                </div>
                <p className="text-xs text-polar-frost mt-2">{selectedBuilding.description}</p>
              </div>

              {/* Health Score */}
              <div className="polar-card p-3 flex items-center justify-between">
                <div>
                  <div className="text-xs text-polar-frost">Asset Health Score (Demo Rule)</div>
                  <div className="text-[10px] text-polar-frost/75">
                    Derived from active alerts &amp; sensor thresholds
                  </div>
                </div>
                <div className="mono-num text-2xl font-bold text-emerald-300">
                  {selectedBuilding.healthScore}%
                </div>
              </div>

              {/* Linked Sensors */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-polar-ice flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-polar-cyan" />
                  <span>Linked Sensor Readings (Simulated)</span>
                </h4>
                {selectedBuilding.sensors.length === 0 ? (
                  <p className="text-xs text-polar-frost">No direct sensors mounted on this zone.</p>
                ) : (
                  selectedBuilding.sensors.map((s) => (
                    <div key={s.id} className="polar-card p-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-medium text-polar-ice">{s.name}</div>
                        <div className="text-[11px] text-polar-frost">{s.sensorCode}</div>
                      </div>
                      <div className="text-right">
                        <div className="mono-num font-bold text-polar-cyan">
                          {s.isOnline ? `${s.lastValue} ${s.unit}` : 'OFFLINE'}
                        </div>
                        <div className="text-[10px] text-polar-frost">
                          Band: {s.minThreshold}–{s.maxThreshold} {s.unit}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Active Alerts */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-polar-ice flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  <span>Active Alerts ({selectedBuilding.alerts.length})</span>
                </h4>
                {selectedBuilding.alerts.length === 0 ? (
                  <p className="text-xs text-emerald-300/80">No active alerts on this infrastructure zone.</p>
                ) : (
                  selectedBuilding.alerts.map((al) => (
                    <div key={al.id} className="polar-card p-2.5 border-red-500/30 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <StatusBadge status={al.severity} />
                        <span className="text-[11px] text-polar-frost">{al.currentValue}</span>
                      </div>
                      <div className="font-medium text-polar-ice">{al.title}</div>
                      <div className="text-[11px] text-polar-frost">{al.recommendedAction}</div>
                    </div>
                  ))
                )}
              </div>

              {/* Equipment & Maintenance History */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-polar-ice flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-polar-arctic" />
                  <span>Equipment &amp; Maintenance History</span>
                </h4>
                {selectedBuilding.assets.map((ast) => (
                  <div key={ast.id} className="polar-card p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-polar-ice">{ast.name}</span>
                      <StatusBadge status={ast.status} />
                    </div>
                    <div className="text-[11px] text-polar-frost">
                      {ast.assetCode} • Tech: {ast.assignedTechnician || 'Unassigned'}
                    </div>
                    {ast.maintenanceRecs && ast.maintenanceRecs.length > 0 && (
                      <div className="text-[11px] text-polar-cyan/90 pt-1 border-t border-polar-border/60">
                        Last log: {ast.maintenanceRecs[0].summary}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="p-2.5 rounded-lg bg-polar-surface border border-polar-border text-[11px] text-polar-frost flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-polar-amber shrink-0 mt-0.5" />
                <span>
                  Illustrative Digital Twin model. Coordinates, dimensions, and live telemetry are simulated for SIH26060 demonstration.
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
