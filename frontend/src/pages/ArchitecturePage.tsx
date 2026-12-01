import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowDown, Cpu, Database, Globe, Layers, Radio, Server, Shield } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../services/api';

interface ArchMetrics {
  mqtt: {
    enabled: boolean;
    brokerStatus: string;
    port: number;
    messagesPublished: number;
    messagesReceived: number;
    lastTopic: string | null;
    lastPayloadAt: string | null;
  };
  databaseCounts: {
    sensors: number;
    sensorReadings: number;
    alerts: number;
    syncEvents: number;
  };
}

const PIPELINE_LAYERS = [
  {
    title: '1. Station Sensor Layer (Simulated IoT)',
    desc: 'Temperature, humidity, barometric pressure, anemometer, generator power, fuel tank level, and water pump transducers.',
    icon: Cpu
  },
  {
    title: '2. Local Edge Gateway',
    desc: 'Normalizes raw readings into JSON sensor payloads, stamps UTC timestamps, and detects local disconnections.',
    icon: Radio
  },
  {
    title: '3. Local Data Buffer (Store-and-Forward)',
    desc: 'IndexedDB & edge SyncEvent ring buffer preserve records during satellite dropouts with unique event IDs.',
    icon: Database
  },
  {
    title: '4. MQTT / Secure Sync Channel',
    desc: 'Embedded Aedes MQTT broker & MQTT.js QoS 1 topics (polaris/stations/{code}/telemetry & commands).',
    icon: Globe
  },
  {
    title: '5. Backend API & WebSocket Engine',
    desc: 'Node.js + Express + TypeScript REST API with Zod validation, JWT RBAC, and Socket.IO real-time push.',
    icon: Server
  },
  {
    title: '6. Relational Database (PostgreSQL / SQLite)',
    desc: 'Prisma ORM managing 17 normalized entities with foreign-key constraints, migrations, and audit trails.',
    icon: Database
  },
  {
    title: '7. Analytics & Alert Intelligence Engine',
    desc: 'Deterministic threshold and asset-health rules generating actionable alerts without fabricated anomalies.',
    icon: Shield
  },
  {
    title: '8. Digital Twin Platform (Three.js + 2D)',
    desc: 'Interactive Maitri & Bharati 3D spatial models with WebGL fallback, building health overlays, and asset drawers.',
    icon: Layers
  },
  {
    title: '9. Remote Operations Dashboard (PWA)',
    desc: 'Offline-capable React + Tailwind interface for NCPOR / MoES mission control and station engineers.',
    icon: Globe
  }
];

export const ArchitecturePage: React.FC = () => {
  const { stations } = useApp();
  const [metrics, setMetrics] = useState<ArchMetrics | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletMap = useRef<L.Map | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch<ArchMetrics>('/api/analytics/architecture');
        setMetrics(res);
      } catch {
        // offline
      }
    };
    void load();
  }, [stations]);

  useEffect(() => {
    if (!mapRef.current || leafletMap.current) return;

    const map = L.map(mapRef.current, {
      center: [-69.8, 44.0],
      zoom: 3,
      attributionControl: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 12
    }).addTo(map);

    const maitriMarker = L.circleMarker([-70.7644, 11.7342], {
      radius: 9,
      color: '#22d3ee',
      fillColor: '#38bdf8',
      fillOpacity: 0.8
    }).addTo(map);
    maitriMarker.bindPopup(
      '<strong>Maitri Research Station</strong><br/>Schirmacher Oasis<br/>70°45\'52" S, 11°44\'03" E<br/>Est. 1989'
    );

    const bharatiMarker = L.circleMarker([-69.4069, 76.1953], {
      radius: 9,
      color: '#10b981',
      fillColor: '#14b8a6',
      fillOpacity: 0.8
    }).addTo(map);
    bharatiMarker.bindPopup(
      '<strong>Bharati Research Station</strong><br/>Larsemann Hills, Prydz Bay<br/>69°24\'25" S, 76°11\'43" E<br/>Est. 2012'
    );

    L.polyline(
      [
        [-70.7644, 11.7342],
        [-69.4069, 76.1953]
      ],
      { color: '#38bdf8', weight: 2, dashArray: '6 6' }
    ).addTo(map);

    leafletMap.current = map;
    return () => {
      map.remove();
      leafletMap.current = null;
    };
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-polar-ice">System Architecture &amp; Geospatial Context</h2>
        <p className="text-xs text-polar-frost">
          End-to-End Telemetry Data Pipeline, Live MQTT/Database Metrics &amp; Antarctic Station Map
        </p>
      </div>

      {/* Live MQTT & DB Metrics */}
      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="polar-panel p-3.5">
            <div className="text-polar-frost">MQTT Broker Status</div>
            <div className="mt-1 flex items-center gap-2">
              <StatusBadge status={metrics.mqtt.brokerStatus} />
              <span className="mono-num text-polar-ice">Port {metrics.mqtt.port}</span>
            </div>
          </div>
          <div className="polar-panel p-3.5">
            <div className="text-polar-frost">MQTT Pub / Recv</div>
            <div className="mono-num text-lg font-bold text-polar-cyan mt-1">
              {metrics.mqtt.messagesPublished} / {metrics.mqtt.messagesReceived}
            </div>
          </div>
          <div className="polar-panel p-3.5">
            <div className="text-polar-frost">Stored Sensor Readings</div>
            <div className="mono-num text-lg font-bold text-polar-ice mt-1">
              {metrics.databaseCounts.sensorReadings}
            </div>
          </div>
          <div className="polar-panel p-3.5">
            <div className="text-polar-frost">Sync Events Logged</div>
            <div className="mono-num text-lg font-bold text-emerald-300 mt-1">
              {metrics.databaseCounts.syncEvents}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* 9-Stage Data Flow */}
        <div className="polar-panel p-4 space-y-2">
          <h3 className="text-sm font-semibold text-polar-ice mb-2">
            9-Layer End-to-End Operational Data Flow
          </h3>
          {PIPELINE_LAYERS.map((layer, idx) => {
            const Icon = layer.icon;
            return (
              <React.Fragment key={layer.title}>
                <div className="polar-card p-3 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-polar-arctic/15 border border-polar-arctic/30 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-polar-cyan" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-polar-ice">{layer.title}</div>
                    <div className="text-[11px] text-polar-frost mt-0.5">{layer.desc}</div>
                  </div>
                </div>
                {idx < PIPELINE_LAYERS.length - 1 && (
                  <div className="flex justify-center">
                    <ArrowDown className="w-3.5 h-3.5 text-polar-cyan/70" />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Leaflet Geospatial View + Station Facts */}
        <div className="space-y-4">
          <div className="polar-panel p-4 space-y-3">
            <h3 className="text-sm font-semibold text-polar-ice">
              Antarctic Stations Geospatial Plot (Leaflet)
            </h3>
            <div
              ref={mapRef}
              className="w-full h-72 rounded-lg border border-polar-border bg-polar-bg z-0"
            />
            <p className="text-[11px] text-polar-frost">
              Maitri (70°45&apos;52&quot; S, 11°44&apos;03&quot; E) &amp; Bharati (69°24&apos;25&quot; S, 76°11&apos;43&quot; E) separated by ~3,000 km along East Antarctica.
            </p>
          </div>

          <div className="polar-panel p-4 space-y-2.5 text-xs">
            <h3 className="text-sm font-semibold text-polar-ice">Official Public NCPOR Station Context</h3>
            {stations.map((st) => (
              <div key={st.id} className="polar-card p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-polar-ice">{st.name}</span>
                  <span className="font-mono text-polar-cyan">{st.coordinates}</span>
                </div>
                <p className="text-polar-frost">{st.description}</p>
                <div className="text-[11px] text-polar-cyan/90">
                  Winter Capacity: ~{st.capacityWinter} • Summer Capacity: ~{st.capacitySummer} • Elevation: ~{st.elevationM} m
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
