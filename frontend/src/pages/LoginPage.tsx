import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BACKEND_AVAILABLE } from '../services/api';

export const LoginPage: React.FC = () => {
  const { login } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-polar-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md polar-panel p-6 md:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-polar-arctic/15 border border-polar-arctic/40 flex items-center justify-center p-1.5">
            <img src="/icon.svg" alt="POLARIS-DT" className="w-full h-full" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-wide text-polar-ice">POLARIS-DT</h1>
            <p className="text-xs text-polar-frost">
              Polar Operations, Logistics, Asset & Research Infrastructure System
            </p>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-polar-surface border border-polar-border text-xs text-polar-frost space-y-1">
          <div className="text-polar-cyan font-semibold">SIH26060 • MoES / NCPOR Prototype</div>
          <p>
            One Connected Intelligence Platform for India&apos;s Antarctic Research Stations (Maitri &amp; Bharati).
            All telemetry feeds use simulated demonstration data.
          </p>
        </div>

        {!BACKEND_AVAILABLE && (
          <div
            role="status"
            className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold">Backend Service Unavailable (Static Hosting Mode)</div>
              <p className="text-amber-100/85 leading-relaxed">
                This Netlify site currently serves the static PWA frontend only (`VITE_API_URL` is not configured).
                Authentication, PostgreSQL/SQLite persistence, WebSockets, MQTT telemetry, and simulator APIs require the separate Node.js backend service.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-polar-frost mb-1.5">Operator Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@ncpor-polaris.in"
              className="w-full px-3 py-2 rounded-lg bg-polar-bg border border-polar-border text-sm text-polar-ice focus:outline-none focus:border-polar-arctic"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-polar-frost mb-1.5">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter authorized password"
              className="w-full px-3 py-2 rounded-lg bg-polar-bg border border-polar-border text-sm text-polar-ice focus:outline-none focus:border-polar-arctic"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-polar-arctic hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Lock className="w-4 h-4" />
            <span>{submitting ? 'Authenticating...' : 'Access Operations Console'}</span>
          </button>
        </form>

        <div className="text-[11px] text-polar-frost/80 border-t border-polar-border pt-4">
          Authorized RBAC roles: Administrator, Operations Manager, Station Engineer, Logistics Manager, Viewer. Refer to deployment setup documentation for seeded test accounts.
        </div>
      </div>
    </div>
  );
};
