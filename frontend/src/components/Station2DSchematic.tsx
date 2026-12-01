import React from 'react';
import type { Building, StationCode } from '../types';

interface Props {
  stationCode: StationCode;
  buildings: Building[];
  selectedBuildingId: string | null;
  onSelectBuilding: (b: Building) => void;
}

export const Station2DSchematic: React.FC<Props> = ({
  stationCode,
  buildings,
  selectedBuildingId,
  onSelectBuilding
}) => {
  return (
    <div className="w-full h-[500px] rounded-xl border border-polar-border bg-[#040914] p-4 flex flex-col">
      <div className="flex items-center justify-between text-xs text-polar-frost mb-2">
        <span>2D Illustrative Site Schematic ({stationCode}) — Fallback &amp; Engineering Plan View</span>
        <span>Click any zone to open telemetry inspector</span>
      </div>
      <svg viewBox="-14 -12 28 26" className="w-full flex-1 bg-polar-bg/70 rounded-lg border border-polar-border">
        {/* Grid */}
        <defs>
          <pattern id="polar-grid" width="2" height="2" patternUnits="userSpaceOnUse">
            <path d="M 2 0 L 0 0 0 2" fill="none" stroke="#13233d" strokeWidth="0.06" />
          </pattern>
        </defs>
        <rect x="-14" y="-12" width="28" height="26" fill="url(#polar-grid)" />

        {/* Water body */}
        <rect x="-13" y="8.5" width="26" height="5" fill="#0369a1" fillOpacity="0.35" rx="0.4" />
        <text x="0" y="11.2" textAnchor="middle" fill="#7dd3fc" fontSize="0.7">
          {stationCode === 'MAITRI' ? 'Lake Priyadarshini (Freshwater Intake)' : 'Prydz Bay Seawater Intake'}
        </text>

        {buildings.map((b) => {
          const isSelected = b.id === selectedBuildingId;
          const fill =
            b.status === 'CRITICAL'
              ? '#ef4444'
              : b.status === 'WARNING'
              ? '#f59e0b'
              : b.color || '#38bdf8';

          return (
            <g
              key={b.id}
              className="cursor-pointer"
              onClick={() => onSelectBuilding(b)}
            >
              <rect
                x={b.posX - b.width / 2}
                y={b.posZ - b.depth / 2}
                width={b.width}
                height={b.depth}
                rx="0.25"
                fill={fill}
                fillOpacity={isSelected ? 0.55 : 0.28}
                stroke={isSelected ? '#22d3ee' : fill}
                strokeWidth={isSelected ? 0.22 : 0.1}
              />
              <text
                x={b.posX}
                y={b.posZ + 0.15}
                textAnchor="middle"
                fill="#e6f2ff"
                fontSize="0.52"
                fontWeight={isSelected ? '700' : '500'}
              >
                {b.code}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
