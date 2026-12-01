import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, FlaskConical, Lock, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { IS_DEMO_MODE } from '../services/api';

export function getRoleHomeRoute(role: string): string {
  if (role === 'Station Engineer') return '/assets';
  if (role === 'Logistics Manager') return '/logistics';
  return '/';
}

export const LoginPage: React.FC = () => {
  const { login, user } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      navigate(getRoleHomeRoute(user.role), { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      setSuccessMsg(`Authenticated as ${loggedIn.name} (${loggedIn.role}). Opening console...`);
      navigate(getRoleHomeRoute(loggedIn.role), { replace: true });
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
              Polar Operations, Logistics, Asset &amp; Research Infrastructure System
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

        {IS_DEMO_MODE && (
          <div
            role="status"
            className="p-3 rounded-lg bg-polar-arctic/10 border border-polar-arctic/35 text-xs text-polar-ice/90 flex items-start gap-2.5"
          >
            <FlaskConical className="w-4 h-4 text-polar-cyan shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-semibold text-polar-cyan">Frontend Demo Mode Active (Self-Contained)</div>
              <p className="text-polar-frost leading-relaxed">
                Running with browser-persisted demo accounts, RBAC enforcement, and simulated station telemetry — no external backend server required.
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
              autoComplete="username"
              className="w-full px-3 py-2 rounded-lg bg-polar-bg border border-polar-border text-sm text-polar-ice focus:outline-none focus:border-polar-arctic"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-polar-frost mb-1.5">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter authorized password"
                autoComplete="current-password"
                className="w-full pl-3 pr-10 py-2 rounded-lg bg-polar-bg border border-polar-border text-sm text-polar-ice focus:outline-none focus:border-polar-arctic"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-polar-frost hover:text-polar-ice p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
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
          Authorized RBAC roles: Administrator, Operations Manager, Station Engineer, Logistics Manager, Viewer. Refer to DEMO_LOGIN_CREDENTIALS.md for demo accounts.
        </div>
      </div>
    </div>
  );
};
