export type StationCode = 'MAITRI' | 'BHARATI';
export type StationFilter = 'ALL' | StationCode;
export type ConnectivityMode = 'NORMAL' | 'LIMITED' | 'HIGH_LATENCY' | 'OFFLINE' | 'RECONNECTING';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
  permissions: string[];
  stationScope: string;
}

export interface EnergyRecord {
  id: string;
  stationId: string;
  station?: { code: StationCode; name: string };
  generatorStatus: string;
  powerGenKw: number;
  powerLoadKw: number;
  fuelLevelPct: number;
  fuelFlowLph: number;
  batterySocPct: number;
  voltageV: number;
  currentA: number;
  efficiencyPct: number;
  isSimulated: boolean;
  recordedAt: string;
}

export interface EnvironmentalRecord {
  id: string;
  stationId: string;
  station?: { code: StationCode; name: string };
  indoorTempC: number;
  outdoorTempC: number;
  humidityPct: number;
  pressureHpa: number;
  windSpeedMs: number;
  windDirDeg: number;
  snowfallMm: number;
  waterTempC: number;
  waterPh: number;
  waterPressureBar: number;
  isSimulated: boolean;
  recordedAt: string;
}

export interface StationOverview {
  id: string;
  code: StationCode;
  name: string;
  location: string;
  coordinates: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  establishedYear: number;
  capacityWinter: number;
  capacitySummer: number;
  waterSource: string;
  status: string;
  connectivity: string;
  description: string;
  disclaimer: string;
  lastSyncAt: string;
  latestEnergy: EnergyRecord | null;
  latestEnv: EnvironmentalRecord | null;
  activeAlertCount: number;
  inventoryWarningCount: number;
  avgAssetHealth: number;
  avgInfraHealth: number;
  buildingCount: number;
  assetCount: number;
}

export interface MaintenanceRecord {
  id: string;
  assetId: string;
  type: string;
  summary: string;
  technician: string;
  notes?: string;
  performedAt: string;
}

export interface Sensor {
  id: string;
  sensorCode: string;
  stationId: string;
  station?: { code: StationCode; name: string };
  building?: { code: string; name: string } | null;
  buildingId?: string | null;
  assetId?: string | null;
  name: string;
  type: string;
  unit: string;
  minThreshold: number;
  maxThreshold: number;
  warningLow: number;
  warningHigh: number;
  isOnline: boolean;
  isSimulated: boolean;
  lastValue: number;
  lastReadingAt: string;
}

export interface Asset {
  id: string;
  assetCode: string;
  stationId: string;
  station?: { code: StationCode; name: string };
  buildingId?: string | null;
  building?: { code: string; name: string } | null;
  name: string;
  category: string;
  location: string;
  status: string;
  healthScore: number;
  installDate?: string;
  lastInspection?: string;
  nextMaintenance?: string;
  assignedTechnician?: string;
  maintenanceRecs?: MaintenanceRecord[];
}

export interface Building {
  id: string;
  stationId: string;
  code: string;
  name: string;
  category: string;
  zone: string;
  description: string;
  status: string;
  healthScore: number;
  posX: number;
  posY: number;
  posZ: number;
  width: number;
  height: number;
  depth: number;
  color: string;
  isIllustrative: boolean;
  assets: Asset[];
  sensors: Sensor[];
  alerts: Alert[];
}

export interface WorkOrder {
  id: string;
  woCode: string;
  stationId: string;
  station?: { code: StationCode; name: string };
  assetId: string;
  asset?: { assetCode: string; name: string; category: string };
  title: string;
  description: string;
  priority: string;
  status: string;
  assignedTo: string;
  dueDate: string;
  completedAt?: string | null;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  stationId: string;
  station?: { code: StationCode; name: string };
  name: string;
  category: string;
  quantity: number;
  unit: string;
  minThreshold: number;
  criticalThreshold: number;
  dailyConsumption: number;
  expiryDate?: string | null;
  storageLocation: string;
  status: 'NORMAL' | 'LOW STOCK' | 'CRITICAL' | 'EXPIRED';
  estimatedDaysRemaining: number;
  forecastDisclaimer: string;
  transactions?: Array<{
    id: string;
    type: string;
    quantity: number;
    reason: string;
    performedBy: string;
    createdAt: string;
  }>;
}

export interface ResupplyRequest {
  id: string;
  requestCode: string;
  stationId: string;
  station?: { code: StationCode; name: string };
  item?: { sku: string; name: string; unit: string };
  requestedQty: number;
  priority: string;
  status: string;
  shipmentRef?: string;
  eta?: string;
  requestedBy: string;
  createdAt: string;
}

export interface Alert {
  id: string;
  alertCode: string;
  stationId: string;
  station?: { code: StationCode; name: string };
  building?: { code: string; name: string } | null;
  asset?: { assetCode: string; name: string } | null;
  sensor?: { sensorCode: string; name: string } | null;
  type: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  title: string;
  description: string;
  currentValue: string;
  thresholdValue: string;
  recommendedAction: string;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
  acknowledgedBy?: string | null;
  assignedTo?: string | null;
  resolvedBy?: string | null;
  createdAt: string;
  acknowledgedAt?: string | null;
  resolvedAt?: string | null;
}

export interface SyncEvent {
  id: string;
  eventId: string;
  stationId: string;
  station?: { code: StationCode; name: string };
  source: string;
  entityType: string;
  payloadJson: string;
  status: 'QUEUED' | 'SYNCED' | 'FAILED' | 'CONFLICT';
  retryCount: number;
  errorMessage?: string | null;
  conflictNote?: string | null;
  clientTimestamp: string;
  syncedAt?: string | null;
  createdAt: string;
}

export interface SimulatorState {
  running: boolean;
  speedMultiplier: 1 | 2 | 5;
  tickCount: number;
  profiles: Record<
    StationCode,
    {
      stationCode: StationCode;
      generatorRunning: boolean;
      activeFaults: string[];
      overrides: Record<string, number>;
      connectivityMode: ConnectivityMode;
      lastTickAt: string | null;
    }
  >;
}
