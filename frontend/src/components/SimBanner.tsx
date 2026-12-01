import React from 'react';
import { FlaskConical } from 'lucide-react';

interface Props {
  label?: string;
}

export const SimBanner: React.FC<Props> = ({
  label = 'SIMULATED / DEMO TELEMETRY — Illustrative prototype data for Maitri & Bharati until authorized NCPOR integrations are connected.'
}) => {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-polar-arctic/10 border border-polar-arctic/30 text-xs text-polar-ice/90">
      <FlaskConical className="w-3.5 h-3.5 text-polar-cyan shrink-0" />
      <span>{label}</span>
    </div>
  );
};
