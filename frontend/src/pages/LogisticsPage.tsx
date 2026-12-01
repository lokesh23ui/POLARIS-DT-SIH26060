import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, Package, Ship, TrendingDown } from 'lucide-react';
import {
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
import type { InventoryItem, ResupplyRequest, StationCode } from '../types';

const INV_CATEGORIES = [
  'ALL',
  'Food supplies',
  'Medical supplies',
  'Fuel reserves',
  'Spare parts',
  'Laboratory consumables',
  'Equipment',
  'General station provisions'
];

export const LogisticsPage: React.FC = () => {
  const { selectedStation, hasPermission, showToast, refreshCoreData } = useApp();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [resupplies, setResupplies] = useState<ResupplyRequest[]>([]);
  const [category, setCategory] = useState('ALL');
  const [crewMultiplier, setCrewMultiplier] = useState(1.0);
  const [txItem, setTxItem] = useState<InventoryItem | null>(null);
  const [txForm, setTxForm] = useState({ type: 'OUT', quantity: 1, reason: 'Station daily issue' });

  const loadData = async () => {
    const params = new URLSearchParams();
    if (selectedStation !== 'ALL') params.set('station', selectedStation);
    if (category !== 'ALL') params.set('category', category);
    try {
      const [invRes, resRes] = await Promise.all([
        apiFetch<InventoryItem[]>(`/api/inventory?${params.toString()}`),
        apiFetch<ResupplyRequest[]>('/api/inventory/resupply')
      ]);
      setItems(invRes);
      setResupplies(resRes);
    } catch {
      // offline handled
    }
  };

  useEffect(() => {
    void loadData();
  }, [selectedStation, category]);

  const stationComparison = useMemo(() => {
    const groups: Record<string, { station: string; Normal: number; Low: number; Critical: number; Expired: number }> = {
      MAITRI: { station: 'MAITRI', Normal: 0, Low: 0, Critical: 0, Expired: 0 },
      BHARATI: { station: 'BHARATI', Normal: 0, Low: 0, Critical: 0, Expired: 0 }
    };
    for (const item of items) {
      const code = item.station?.code || 'MAITRI';
      if (!groups[code]) continue;
      if (item.status === 'NORMAL') groups[code].Normal += 1;
      else if (item.status === 'LOW STOCK') groups[code].Low += 1;
      else if (item.status === 'CRITICAL') groups[code].Critical += 1;
      else groups[code].Expired += 1;
    }
    return Object.values(groups);
  }, [items]);

  const submitTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txItem) return;
    try {
      await apiFetch(`/api/inventory/${txItem.id}/transaction`, {
        method: 'POST',
        offlineStation: (txItem.station?.code as StationCode) || 'MAITRI',
        offlineEntityType: 'INVENTORY_TRANSACTION',
        body: JSON.stringify({
          type: txForm.type,
          quantity: Number(txForm.quantity),
          reason: txForm.reason
        })
      });
      showToast(`Recorded ${txForm.type} transaction for ${txItem.sku}`, 'info');
      setTxItem(null);
      await loadData();
      await refreshCoreData();
    } catch (err) {
      showToast((err as Error).message, 'warn');
    }
  };

  const requestResupply = async (item: InventoryItem) => {
    try {
      await apiFetch('/api/inventory/resupply', {
        method: 'POST',
        offlineStation: (item.station?.code as StationCode) || 'MAITRI',
        offlineEntityType: 'RESUPPLY_REQUEST',
        body: JSON.stringify({
          itemId: item.id,
          requestedQty: Math.max(5, item.minThreshold * 2),
          priority: item.status === 'CRITICAL' ? 'URGENT' : 'HIGH'
        })
      });
      showToast(`Resupply request created for ${item.name}`, 'info');
      await loadData();
    } catch (err) {
      showToast((err as Error).message, 'warn');
    }
  };

  const advanceShipment = async (id: string, status: string) => {
    try {
      await apiFetch(`/api/inventory/resupply/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      showToast(`Shipment marked ${status}.`, 'info');
      await loadData();
    } catch (err) {
      showToast((err as Error).message, 'warn');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-polar-ice">Logistics &amp; Inventory Control</h2>
          <p className="text-xs text-polar-frost">
            Expedition Provisions, Fuel Reserves, Spare Parts, Resupply Tracking &amp; Consumption Forecasting
          </p>
        </div>
        <SimBanner label="DEMO LOGISTICS & FORECASTING — Stock counts and depletion forecasts are estimates computed from configurable demo consumption data." />
      </div>

      {/* Filter & Forecasting Multiplier */}
      <div className="polar-panel p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-polar-cyan" />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-polar-bg border border-polar-border text-polar-ice"
          >
            {INV_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All 7 Supply Categories' : c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <TrendingDown className="w-4 h-4 text-amber-300" />
          <span className="text-polar-frost">Summer Surge Forecast Multiplier:</span>
          <input
            type="range"
            min="0.5"
            max="2.5"
            step="0.25"
            value={crewMultiplier}
            onChange={(e) => setCrewMultiplier(Number(e.target.value))}
            className="accent-polar-cyan"
          />
          <span className="mono-num font-bold text-polar-cyan">{crewMultiplier.toFixed(2)}x</span>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="polar-panel p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-polar-frost border-b border-polar-border">
            <tr>
              <th className="py-2 pr-3">SKU</th>
              <th className="py-2 pr-3">Station</th>
              <th className="py-2 pr-3">Item &amp; Location</th>
              <th className="py-2 pr-3">Category</th>
              <th className="py-2 pr-3">Available</th>
              <th className="py-2 pr-3">Min / Crit</th>
              <th className="py-2 pr-3">Est. Days Left*</th>
              <th className="py-2 pr-3">Expiry</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-polar-border/50">
            {items.map((item) => {
              const adjustedRate = item.dailyConsumption * crewMultiplier;
              const estDays = adjustedRate > 0 ? Math.round(item.quantity / adjustedRate) : 999;
              return (
                <tr key={item.id} className="hover:bg-polar-elevated/30">
                  <td className="py-2.5 pr-3 font-mono text-polar-cyan">{item.sku}</td>
                  <td className="py-2.5 pr-3">{item.station?.code}</td>
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-polar-ice">{item.name}</div>
                    <div className="text-[11px] text-polar-frost">{item.storageLocation}</div>
                  </td>
                  <td className="py-2.5 pr-3">{item.category}</td>
                  <td className="py-2.5 pr-3 mono-num font-bold">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-2.5 pr-3 mono-num text-polar-frost">
                    {item.minThreshold} / {item.criticalThreshold}
                  </td>
                  <td className="py-2.5 pr-3 mono-num text-polar-cyan">
                    ~{estDays}d
                  </td>
                  <td className="py-2.5 pr-3 mono-num">
                    {item.expiryDate ? new Date(item.expiryDate).toLocaleDateString() : 'N/A'}
                  </td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="py-2.5 text-right space-x-1 whitespace-nowrap">
                    {hasPermission('manage_inventory') && (
                      <button
                        onClick={() => {
                          setTxItem(item);
                          setTxForm({ type: 'OUT', quantity: 1, reason: 'Operational issue' });
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-polar-border hover:border-polar-cyan text-[11px]"
                      >
                        <ArrowDownUp className="w-3 h-3" />
                        <span>IN/OUT</span>
                      </button>
                    )}
                    {hasPermission('create_resupply') && item.status !== 'NORMAL' && (
                      <button
                        onClick={() => requestResupply(item)}
                        className="px-2 py-1 rounded bg-polar-arctic/20 border border-polar-arctic/40 text-polar-cyan text-[11px]"
                      >
                        Resupply
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="text-[11px] text-polar-frost mt-3">
          *Forecast estimates are calculated from configurable demo consumption rates and crew surge multiplier; not official expedition logistics models.
        </p>
      </div>

      {/* Comparison & Shipment Tracking */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="polar-panel p-4">
          <h3 className="text-sm font-semibold text-polar-ice mb-3">
            Station-Wise Inventory Status Comparison
          </h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stationComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3354" />
                <XAxis dataKey="station" stroke="#94b8db" fontSize={11} />
                <YAxis stroke="#94b8db" fontSize={10} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1426', borderColor: '#1f3354', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Normal" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Low" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Critical" fill="#ef4444" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expired" fill="#fb7185" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="polar-panel p-4 space-y-3">
          <h3 className="text-sm font-semibold text-polar-ice flex items-center gap-2">
            <Ship className="w-4 h-4 text-polar-cyan" />
            <span>Resupply Requests &amp; Shipment Tracking</span>
          </h3>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {resupplies.map((r) => (
              <div key={r.id} className="polar-card p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-polar-cyan">{r.requestCode}</span>
                    <StatusBadge status={r.priority} />
                    <StatusBadge status={r.status} />
                  </div>
                  <div className="font-medium text-polar-ice mt-1">
                    {r.station?.code}: {r.requestedQty} {r.item?.unit} — {r.item?.name}
                  </div>
                  <div className="text-[11px] text-polar-frost">
                    Ref: {r.shipmentRef} • ETA: {r.eta ? new Date(r.eta).toLocaleDateString() : '--'}
                  </div>
                </div>
                {hasPermission('create_resupply') && r.status !== 'DELIVERED' && (
                  <button
                    onClick={() =>
                      advanceShipment(
                        r.id,
                        r.status === 'PENDING' ? 'APPROVED' : r.status === 'APPROVED' ? 'IN_TRANSIT' : 'DELIVERED'
                      )
                    }
                    className="px-2.5 py-1 rounded border border-polar-arctic/40 text-polar-cyan hover:bg-polar-arctic/15 shrink-0"
                  >
                    Advance Stage
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Transaction Modal */}
      {txItem && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={submitTransaction} className="polar-panel max-w-md w-full p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-polar-ice">
              Inventory Transaction — {txItem.name}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-polar-frost mb-1">Type</label>
                <select
                  value={txForm.type}
                  onChange={(e) => setTxForm({ ...txForm, type: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                >
                  <option value="IN">IN (Receive Stock)</option>
                  <option value="OUT">OUT (Consume / Issue)</option>
                  <option value="ADJUST">ADJUST (Set Count)</option>
                </select>
              </div>
              <div>
                <label className="block text-polar-frost mb-1">Quantity ({txItem.unit})</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={txForm.quantity}
                  onChange={(e) => setTxForm({ ...txForm, quantity: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
                />
              </div>
            </div>
            <div>
              <label className="block text-polar-frost mb-1">Reason</label>
              <input
                required
                value={txForm.reason}
                onChange={(e) => setTxForm({ ...txForm, reason: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded bg-polar-bg border border-polar-border text-polar-ice"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTxItem(null)}
                className="px-3 py-1.5 rounded border border-polar-border text-polar-frost"
              >
                Cancel
              </button>
              <button type="submit" className="px-3 py-1.5 rounded bg-polar-arctic text-slate-950 font-semibold">
                Record Transaction
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
