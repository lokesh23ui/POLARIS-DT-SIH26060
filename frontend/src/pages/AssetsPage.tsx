import React, { useEffect, useState } from 'react';
import { Calendar, ClipboardList, Plus, Search, Wrench } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../services/api';
import type { Asset, StationCode, WorkOrder } from '../types';

const ASSET_CATEGORIES = [
  'ALL',
  'Buildings',
  'Generators',
  'Fuel equipment',
  'Pumps',
  'Heating and ventilation',
  'Electrical systems',
  'Laboratory equipment',
  'Communication equipment',
  'Vehicles and field equipment'
];

export const AssetsPage: React.FC = () => {
  const { selectedStation, hasPermission, showToast } = useApp();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);

  const [showWoModal, setShowWoModal] = useState(false);
  const [woForm, setWoForm] = useState({
    stationCode: 'MAITRI' as StationCode,
    assetId: '',
    title: '',
    description: '',
    priority: 'MEDIUM',
    assignedTo: 'Rohan Deshmukh',
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  });

  const [showMaintModal, setShowMaintModal] = useState(false);
  const [maintForm, setMaintForm] = useState({
    type: 'PREVENTIVE',
    summary: '',
    technician: 'Rohan Deshmukh',
    notes: '',
    nextMaintenanceDays: 30
  });

  const loadAssets = async () => {
    const params = new URLSearchParams();
    if (selectedStation !== 'ALL') params.set('station', selectedStation);
    if (category !== 'ALL') params.set('category', category);
    if (search.trim()) params.set('search', search.trim());

    try {
      const [aRes, wRes] = await Promise.all([
        apiFetch<Asset[]>(`/api/assets?${params.toString()}`),
        apiFetch<WorkOrder[]>(`/api/assets/work-orders?station=${selectedStation}`)
      ]);
      setAssets(aRes);
      setWorkOrders(wRes);
      if (aRes.length > 0 && !woForm.assetId) {
        setWoForm((prev) => ({ ...prev, assetId: aRes[0].id }));
      }
      if (selectedAsset) {
        const refreshed = aRes.find((a) => a.id === selectedAsset.id);
        if (refreshed) setSelectedAsset(refreshed);
      }
    } catch {
      // handled offline
    }
  };

  useEffect(() => {
    void loadAssets();
  }, [selectedStation, category, search]);

  const handleCreateWo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/assets/work-orders', {
        method: 'POST',
        offlineStation: woForm.stationCode,
        offlineEntityType: 'WORK_ORDER_DRAFT',
        body: JSON.stringify(woForm)
      });
      showToast('Work order created successfully.', 'info');
      setShowWoModal(false);
      setWoForm((prev) => ({ ...prev, title: '', description: '' }));
      await loadAssets();
    } catch (err) {
      showToast((err as Error).message, 'warn');
      setShowWoModal(false);
    }
  };

  const handleWoStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/api/assets/work-orders/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      showToast(`Work order marked ${status}.`, 'info');
      await loadAssets();
    } catch (err) {
      showToast((err as Error).message, 'warn');
    }
  };

  const handleLogMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset) return;
    try {
      await apiFetch(`/api/assets/${selectedAsset.id}/maintenance`, {
        method: 'POST',
        offlineStation: (selectedAsset.station?.code as StationCode) || 'MAITRI',
        offlineEntityType: 'MAINTENANCE_LOG',
        body: JSON.stringify(maintForm)
      });
      showToast('Maintenance log recorded and schedule updated.', 'info');
      setShowMaintModal(false);
      setMaintForm({ ...maintForm, summary: '', notes: '' });
      await loadAssets();
    } catch (err) {
      showToast((err as Error).message, 'warn');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-polar-ice">Asset &amp; Maintenance Management</h2>
          <p className="text-xs text-polar-frost">
            Station Infrastructure Registry, Preventive Schedules, Work Orders &amp; Inspection History
          </p>
        </div>

        {hasPermission('manage_work_orders') && (
          <button
            onClick={() => setShowWoModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-polar-arctic text-slate-950 font-semibold text-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Create Work Order</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="polar-panel p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-polar-frost absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by asset code, name, or location..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-polar-bg border border-polar-border text-xs text-polar-ice"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 rounded-lg bg-polar-bg border border-polar-border text-xs text-polar-ice"
        >
          {ASSET_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === 'ALL' ? 'All 9 Categories' : c}
            </option>
          ))}
        </select>
      </div>

      {/* Registry + Selected Asset Detail */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 polar-panel p-4 overflow-x-auto">
          <h3 className="text-sm font-semibold text-polar-ice mb-3">
            Asset Registry ({assets.length} items)
          </h3>
          <table className="w-full text-xs text-left">
            <thead className="text-polar-frost border-b border-polar-border">
              <tr>
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Station</th>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Health</th>
                <th className="py-2 pr-3">Next Maint</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-polar-border/50">
              {assets.map((a) => (
                <tr
                  key={a.id}
                  onClick={() => setSelectedAsset(a)}
                  className={`cursor-pointer hover:bg-polar-elevated/40 ${
                    selectedAsset?.id === a.id ? 'bg-polar-arctic/10' : ''
                  }`}
                >
                  <td className="py-2.5 pr-3 font-mono text-polar-cyan">{a.assetCode}</td>
                  <td className="py-2.5 pr-3">{a.station?.code}</td>
                  <td className="py-2.5 pr-3 font-medium text-polar-ice">{a.name}</td>
                  <td className="py-2.5 pr-3 text-polar-frost">{a.category}</td>
                  <td className="py-2.5 pr-3 mono-num">{a.healthScore}%</td>
                  <td className="py-2.5 pr-3 mono-num">
                    {a.nextMaintenance ? new Date(a.nextMaintenance).toLocaleDateString() : '--'}
                  </td>
                  <td className="py-2.5">
                    <StatusBadge status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Asset Detail Drawer */}
        <div className="polar-panel p-4 space-y-4">
          {!selectedAsset ? (
            <div className="text-xs text-polar-frost py-12 text-center">
              Select an asset row to view inspection history, schedule maintenance, or assign a work order.
            </div>
          ) : (
            <>
              <div className="border-b border-polar-border pb-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-polar-cyan">{selectedAsset.assetCode}</span>
                  <StatusBadge status={selectedAsset.status} />
                </div>
                <h3 className="text-base font-bold text-polar-ice mt-1">{selectedAsset.name}</h3>
                <p className="text-xs text-polar-frost">
                  {selectedAsset.station?.name} • {selectedAsset.location}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="polar-card p-2.5">
                  <div className="text-polar-frost">Health Indicator</div>
                  <div className="mono-num text-lg font-bold text-emerald-300">{selectedAsset.healthScore}%</div>
                </div>
                <div className="polar-card p-2.5">
                  <div className="text-polar-frost">Assigned Technician</div>
                  <div className="font-medium text-polar-ice mt-1">{selectedAsset.assignedTechnician || '--'}</div>
                </div>
                <div className="polar-card p-2.5">
                  <div className="text-polar-frost">Last Inspection</div>
                  <div className="mono-num mt-1">
                    {selectedAsset.lastInspection ? new Date(selectedAsset.lastInspection).toLocaleDateString() : '--'}
                  </div>
                </div>
                <div className="polar-card p-2.5">
                  <div className="text-polar-frost">Next Scheduled</div>
                  <div className="mono-num mt-1">
                    {selectedAsset.nextMaintenance ? new Date(selectedAsset.nextMaintenance).toLocaleDateString() : '--'}
                  </div>
                </div>
              </div>

              {hasPermission('manage_work_orders') && (
                <button
                  onClick={() => setShowMaintModal(true)}
                  className="w-full py-2 rounded-lg bg-polar-arctic/15 hover:bg-polar-arctic/25 border border-polar-arctic/40 text-xs font-semibold text-polar-cyan flex items-center justify-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Log Maintenance &amp; Update Schedule</span>
                </button>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-polar-ice flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-polar-cyan" />
                  <span>Maintenance History</span>
                </h4>
                {!selectedAsset.maintenanceRecs || selectedAsset.maintenanceRecs.length === 0 ? (
                  <p className="text-xs text-polar-frost">No maintenance records logged yet.</p>
                ) : (
                  selectedAsset.maintenanceRecs.map((m) => (
                    <div key={m.id} className="polar-card p-2.5 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-polar-cyan">{m.type}</span>
                        <span className="mono-num text-[11px] text-polar-frost">
                          {new Date(m.performedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-polar-ice">{m.summary}</p>
                      <p className="text-[11px] text-polar-frost">By {m.technician}</p>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Work Orders Table */}
      <div className="polar-panel p-4 space-y-3">
        <h3 className="text-sm font-semibold text-polar-ice flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-polar-cyan" />
          <span>Active &amp; Scheduled Work Orders ({workOrders.length})</span>
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-polar-frost border-b border-polar-border">
              <tr>
                <th className="py-2 pr-3">WO Code</th>
                <th className="py-2 pr-3">Station</th>
                <th className="py-2 pr-3">Asset</th>
                <th className="py-2 pr-3">Title</th>
                <th className="py-2 pr-3">Priority</th>
                <th className="py-2 pr-3">Assigned</th>
                <th className="py-2 pr-3">Due</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-polar-border/50">
              {workOrders.map((wo) => (
                <tr key={wo.id}>
                  <td className="py-2 pr-3 font-mono text-polar-cyan">{wo.woCode}</td>
                  <td className="py-2 pr-3">{wo.station?.code}</td>
                  <td className="py-2 pr-3">{wo.asset?.assetCode}</td>
                  <td className="py-2 pr-3 font-medium text-polar-ice">{wo.title}</td>
                  <td className="py-2 pr-3"><StatusBadge status={wo.priority} /></td>
                  <td className="py-2 pr-3">{wo.assignedTo}</td>
                  <td className="py-2 pr-3 mono-num">{new Date(wo.dueDate).toLocaleDateString()}</td>
                  <td className="py-2 pr-3"><StatusBadge status={wo.status} /></td>
                  <td className="py-2 text-right space-x-1">
                    {hasPermission('manage_work_orders') && wo.status !== 'COMPLETED' && (
                      <>
                        {wo.status === 'OPEN' && (
                          <button
                            onClick={() => handleWoStatus(wo.id, 'IN_PROGRESS')}
                            className="px-2 py-1 rounded border border-polar-border hover:border-polar-cyan text-[11px]"
                          >
                            Start
                          </button>
                        )}
                        <button
                          onClick={() => handleWoStatus(wo.id, 'COMPLETED')}
                          className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px]"
                        >
                          Complete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Work Order Modal */}
      {showWoModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleCreateWo} className="polar-panel max-w-md w-full p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-polar-ice">New Maintenance Work Order</h3>
            <div>
              <label className="block text-polar-frost mb-1">Station</label>
              <select
                value={woForm.stationCode}
                onChange={(e) => setWoForm({ ...woForm, stationCode: e.target.value as StationCode })}
                className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
              >
                <option value="MAITRI">MAITRI</option>
                <option value="BHARATI">BHARATI</option>
              </select>
            </div>
            <div>
              <label className="block text-polar-frost mb-1">Target Asset</label>
              <select
                value={woForm.assetId}
                onChange={(e) => setWoForm({ ...woForm, assetId: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
              >
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.assetCode} — {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-polar-frost mb-1">Title</label>
              <input
                required
                value={woForm.title}
                onChange={(e) => setWoForm({ ...woForm, title: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                placeholder="e.g. Inspect Trace Heating Loop"
              />
            </div>
            <div>
              <label className="block text-polar-frost mb-1">Description</label>
              <textarea
                required
                value={woForm.description}
                onChange={(e) => setWoForm({ ...woForm, description: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-polar-frost mb-1">Priority</label>
                <select
                  value={woForm.priority}
                  onChange={(e) => setWoForm({ ...woForm, priority: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
              </div>
              <div>
                <label className="block text-polar-frost mb-1">Due Date</label>
                <input
                  type="date"
                  value={woForm.dueDate}
                  onChange={(e) => setWoForm({ ...woForm, dueDate: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowWoModal(false)}
                className="px-3 py-1.5 rounded border border-polar-border text-polar-frost"
              >
                Cancel
              </button>
              <button type="submit" className="px-3 py-1.5 rounded bg-polar-arctic text-slate-950 font-semibold">
                Create Work Order
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Log Maintenance Modal */}
      {showMaintModal && selectedAsset && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleLogMaintenance} className="polar-panel max-w-md w-full p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-polar-ice">
              Log Maintenance — {selectedAsset.assetCode}
            </h3>
            <div>
              <label className="block text-polar-frost mb-1">Type</label>
              <select
                value={maintForm.type}
                onChange={(e) => setMaintForm({ ...maintForm, type: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
              >
                <option value="PREVENTIVE">PREVENTIVE</option>
                <option value="CORRECTIVE">CORRECTIVE</option>
                <option value="INSPECTION">INSPECTION</option>
                <option value="CALIBRATION">CALIBRATION</option>
              </select>
            </div>
            <div>
              <label className="block text-polar-frost mb-1">Summary</label>
              <input
                required
                value={maintForm.summary}
                onChange={(e) => setMaintForm({ ...maintForm, summary: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-polar-frost mb-1">Technician</label>
                <input
                  required
                  value={maintForm.technician}
                  onChange={(e) => setMaintForm({ ...maintForm, technician: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                />
              </div>
              <div>
                <label className="block text-polar-frost mb-1">Next Cycle (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={maintForm.nextMaintenanceDays}
                  onChange={(e) => setMaintForm({ ...maintForm, nextMaintenanceDays: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowMaintModal(false)}
                className="px-3 py-1.5 rounded border border-polar-border text-polar-frost"
              >
                Cancel
              </button>
              <button type="submit" className="px-3 py-1.5 rounded bg-polar-arctic text-slate-950 font-semibold">
                Save Record
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
