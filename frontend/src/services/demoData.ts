import type {
  Alert,
  Asset,
  Building,
  EnergyRecord,
  EnvironmentalRecord,
  InventoryItem,
  ResupplyRequest,
  Sensor,
  SimulatorState,
  StationCode,
  StationOverview,
  SyncEvent,
  WorkOrder
} from '../types';

export interface DemoUserRecord {
  id: string;
  email: string;
  name: string;
  role: 'Administrator' | 'Operations Manager' | 'Station Engineer' | 'Logistics Manager' | 'Viewer';
  passwordSha256: string;
  permissions: string[];
  stationScope: string;
  isActive: boolean;
}

export interface DemoRoleRecord {
  id: string;
  name: string;
  description: string;
  permissions: string;
}

export interface DemoAuditRecord {
  id: string;
  userEmail: string;
  role: string;
  action: string;
  resource: string;
  details: string;
  createdAt: string;
}

export interface DemoDatabaseState {
  stations: StationOverview[];
  buildings: Building[];
  assets: Asset[];
  sensors: Sensor[];
  energyRecords: EnergyRecord[];
  envRecords: EnvironmentalRecord[];
  inventory: InventoryItem[];
  resupplyRequests: ResupplyRequest[];
  workOrders: WorkOrder[];
  alerts: Alert[];
  syncEvents: SyncEvent[];
  auditLogs: DemoAuditRecord[];
  simulator: SimulatorState;
  mqttPublished: number;
  mqttReceived: number;
}

export const DEMO_ROLES: DemoRoleRecord[] = [
  {
    id: 'role-admin',
    name: 'Administrator',
    description: 'Full platform administration, security, audit, and user management.',
    permissions: JSON.stringify(['*'])
  },
  {
    id: 'role-ops',
    name: 'Operations Manager',
    description: 'Station oversight, alert resolution, work orders, logistics, and simulator control.',
    permissions: JSON.stringify([
      'view',
      'acknowledge_alerts',
      'resolve_alerts',
      'manage_work_orders',
      'manage_inventory',
      'create_resupply',
      'configure_thresholds',
      'run_simulator',
      'send_commands',
      'sync_manage'
    ])
  },
  {
    id: 'role-eng',
    name: 'Station Engineer',
    description: 'Infrastructure, energy, environmental threshold tuning, and maintenance operations.',
    permissions: JSON.stringify([
      'view',
      'acknowledge_alerts',
      'resolve_alerts',
      'manage_work_orders',
      'configure_thresholds',
      'run_simulator',
      'send_commands'
    ])
  },
  {
    id: 'role-log',
    name: 'Logistics Manager',
    description: 'Inventory management, transactions, resupply requests, and shipment tracking.',
    permissions: JSON.stringify(['view', 'acknowledge_alerts', 'manage_inventory', 'create_resupply'])
  },
  {
    id: 'role-view',
    name: 'Viewer',
    description: 'Read-only telemetry, digital twin, and analytics access.',
    permissions: JSON.stringify(['view'])
  }
];

// SHA-256 digests only — plaintext demo passwords are documented in DEMO_LOGIN_CREDENTIALS.md
export const DEMO_USERS: DemoUserRecord[] = [
  {
    id: 'usr-admin',
    email: 'admin@ncpor-polaris.in',
    name: 'Dr. Arvind Kulkarni',
    role: 'Administrator',
    passwordSha256: '79a2b21521a7eb3f8680fd7494a59609c345da927f80ea4c20642105911cc496',
    permissions: ['*'],
    stationScope: 'ALL',
    isActive: true
  },
  {
    id: 'usr-ops',
    email: 'operations@ncpor-polaris.in',
    name: 'Meera Nair',
    role: 'Operations Manager',
    passwordSha256: '62fa418b650aa4fcb043d5ad8a6db8f3935c2b0ac72dbfb8f85be38612fc0af6',
    permissions: JSON.parse(DEMO_ROLES[1].permissions),
    stationScope: 'ALL',
    isActive: true
  },
  {
    id: 'usr-eng',
    email: 'engineer@ncpor-polaris.in',
    name: 'Rohan Deshmukh',
    role: 'Station Engineer',
    passwordSha256: 'e7ae6b7d7ccc3266fb9e9dd2a6d59c9fde21e832d66515492afd35498964bf99',
    permissions: JSON.parse(DEMO_ROLES[2].permissions),
    stationScope: 'ALL',
    isActive: true
  },
  {
    id: 'usr-log',
    email: 'logistics@ncpor-polaris.in',
    name: 'Capt. Vikram Rathore',
    role: 'Logistics Manager',
    passwordSha256: '9be27082066c1428fa270036efaf951ba93745791f7403c309e2c72ebc05ac8c',
    permissions: JSON.parse(DEMO_ROLES[3].permissions),
    stationScope: 'ALL',
    isActive: true
  },
  {
    id: 'usr-view',
    email: 'viewer@ncpor-polaris.in',
    name: 'Ananya Sen',
    role: 'Viewer',
    passwordSha256: '15f281e1c2302453e78aa578e254973612f4cdd2c6e5fb42690de6a41c03354f',
    permissions: ['view'],
    stationScope: 'ALL',
    isActive: true
  }
];

export function createInitialDemoState(): DemoDatabaseState {
  const now = Date.now();
  const iso = (offsetMs = 0) => new Date(now + offsetMs).toISOString();
  const daysAgo = (d: number) => iso(-d * 86400000);
  const daysFromNow = (d: number) => iso(d * 86400000);

  const maitriId = 'st-maitri';
  const bharatiId = 'st-bharati';

  const energyRecords: EnergyRecord[] = [];
  const envRecords: EnvironmentalRecord[] = [];

  for (let i = 19; i >= 0; i--) {
    const ts = iso(-i * 30 * 60000);
    const wave = Math.sin(i * 0.45);
    const cosWave = Math.cos(i * 0.35);

    const maiGen = Number((86 + wave * 4.5).toFixed(1));
    const maiLoad = Number((68 + cosWave * 5.2).toFixed(1));
    energyRecords.push({
      id: `eng-mai-${i}`,
      stationId: maitriId,
      station: { code: 'MAITRI', name: 'Maitri Research Station' },
      generatorStatus: 'RUNNING',
      powerGenKw: maiGen,
      powerLoadKw: maiLoad,
      fuelLevelPct: Number((74.5 + i * 0.04).toFixed(2)),
      fuelFlowLph: Number((18.5 + wave * 1.1).toFixed(1)),
      batterySocPct: Number((88 + cosWave * 2).toFixed(1)),
      voltageV: Number((414 + wave * 1.4).toFixed(1)),
      currentA: Number(((maiLoad * 1000) / (415 * 1.732)).toFixed(1)),
      efficiencyPct: Number((84.5 + wave * 1.8).toFixed(1)),
      isSimulated: true,
      recordedAt: ts
    });

    envRecords.push({
      id: `env-mai-${i}`,
      stationId: maitriId,
      station: { code: 'MAITRI', name: 'Maitri Research Station' },
      indoorTempC: Number((21.4 + wave * 0.4).toFixed(1)),
      outdoorTempC: Number((-14.2 + cosWave * 1.8).toFixed(1)),
      humidityPct: Number((38.5 + wave * 2.1).toFixed(1)),
      pressureHpa: Number((984.6 + cosWave * 2.5).toFixed(1)),
      windSpeedMs: Number((12.8 + Math.abs(wave) * 3.4).toFixed(1)),
      windDirDeg: Math.round(135 + wave * 18),
      snowfallMm: Number(Math.max(0, wave * 0.8).toFixed(1)),
      waterTempC: Number((4.2 + cosWave * 0.3).toFixed(1)),
      waterPh: 7.2,
      waterPressureBar: Number((3.6 + wave * 0.15).toFixed(2)),
      isSimulated: true,
      recordedAt: ts
    });

    const bhaGen = Number((124.8 + cosWave * 5.5).toFixed(1));
    const bhaLoad = Number((102.4 + wave * 6.0).toFixed(1));
    energyRecords.push({
      id: `eng-bha-${i}`,
      stationId: bharatiId,
      station: { code: 'BHARATI', name: 'Bharati Research Station' },
      generatorStatus: 'RUNNING',
      powerGenKw: bhaGen,
      powerLoadKw: bhaLoad,
      fuelLevelPct: Number((81.2 + i * 0.03).toFixed(2)),
      fuelFlowLph: Number((25.2 + cosWave * 1.4).toFixed(1)),
      batterySocPct: Number((91 + wave * 1.5).toFixed(1)),
      voltageV: Number((415.2 + cosWave * 1.2).toFixed(1)),
      currentA: Number(((bhaLoad * 1000) / (415 * 1.732)).toFixed(1)),
      efficiencyPct: Number((87.8 + cosWave * 1.5).toFixed(1)),
      isSimulated: true,
      recordedAt: ts
    });

    envRecords.push({
      id: `env-bha-${i}`,
      stationId: bharatiId,
      station: { code: 'BHARATI', name: 'Bharati Research Station' },
      indoorTempC: Number((22.1 + cosWave * 0.3).toFixed(1)),
      outdoorTempC: Number((-11.6 + wave * 1.5).toFixed(1)),
      humidityPct: Number((42.0 + cosWave * 2.5).toFixed(1)),
      pressureHpa: Number((991.2 + wave * 2.2).toFixed(1)),
      windSpeedMs: Number((14.5 + Math.abs(cosWave) * 3.8).toFixed(1)),
      windDirDeg: Math.round(115 + cosWave * 15),
      snowfallMm: Number(Math.max(0, cosWave * 1.1).toFixed(1)),
      waterTempC: Number((6.4 + wave * 0.4).toFixed(1)),
      waterPh: 7.4,
      waterPressureBar: Number((4.1 + cosWave * 0.15).toFixed(2)),
      isSimulated: true,
      recordedAt: ts
    });
  }

  const stations: StationOverview[] = [
    {
      id: maitriId,
      code: 'MAITRI',
      name: 'Maitri Research Station',
      location: 'Schirmacher Oasis, Central Dronning Maud Land (~100 km inland)',
      coordinates: '70°45\'52" S, 11°44\'03" E',
      latitude: -70.7644,
      longitude: 11.7342,
      elevationM: 50,
      establishedYear: 1989,
      capacityWinter: 25,
      capacitySummer: 45,
      waterSource: 'Lake Priyadarshini (freshwater lake intake)',
      status: 'OPERATIONAL',
      connectivity: 'ONLINE',
      description:
        "India's second permanent Antarctic research station commissioned in 1989 on rocky ice-free terrain at Schirmacher Oasis, built on steel stilts with main laboratory/accommodation block, summer camp, fuel farm, and Lake Priyadarshini water supply.",
      disclaimer:
        'ILLUSTRATIVE DIGITAL TWIN & SIMULATED TELEMETRY: Demo prototype data for SIH26060; does not represent official NCPOR blueprints or live station feeds.',
      lastSyncAt: iso(),
      latestEnergy: energyRecords[energyRecords.length - 2],
      latestEnv: envRecords[envRecords.length - 2],
      activeAlertCount: 2,
      inventoryWarningCount: 3,
      avgAssetHealth: 92.7,
      avgInfraHealth: 92.9,
      buildingCount: 7,
      assetCount: 9
    },
    {
      id: bharatiId,
      code: 'BHARATI',
      name: 'Bharati Research Station',
      location: 'Larsemann Hills, Prydz Bay (between Thala Fjord & Quilty Bay)',
      coordinates: '69°24\'25" S, 76°11\'43" E',
      latitude: -69.4069,
      longitude: 76.1953,
      elevationM: 35,
      establishedYear: 2012,
      capacityWinter: 47,
      capacitySummer: 72,
      waterSource: 'Seawater Reverse Osmosis (RO) Plant & Pump House',
      status: 'OPERATIONAL',
      connectivity: 'ONLINE',
      description:
        "India's third Antarctic research station commissioned in 2012 on a rocky promontory in Larsemann Hills, constructed using modular shipping containers inside an aerodynamic composite outer shell with seawater RO, fuel farm, heliport, and satellite modules.",
      disclaimer:
        'ILLUSTRATIVE DIGITAL TWIN & SIMULATED TELEMETRY: Demo prototype data for SIH26060; does not represent official NCPOR blueprints or live station feeds.',
      lastSyncAt: iso(),
      latestEnergy: energyRecords[energyRecords.length - 1],
      latestEnv: envRecords[envRecords.length - 1],
      activeAlertCount: 1,
      inventoryWarningCount: 2,
      avgAssetHealth: 94.7,
      avgInfraHealth: 95.0,
      buildingCount: 8,
      assetCount: 9
    }
  ];

  const buildings: Building[] = [
    // Maitri
    {
      id: 'bld-mai-main',
      stationId: maitriId,
      code: 'MAI-BLD-MAIN',
      name: 'Main Station Building (Stilt Structure)',
      category: 'Main station building',
      zone: 'Central Plateau',
      description: 'Illustrative steel-stilt main structure housing command room, regulated power distribution, automated heating, dining, and winter quarters.',
      status: 'NOMINAL',
      healthScore: 93,
      posX: 0, posY: 1.4, posZ: 0, width: 7.5, height: 2.2, depth: 4.2,
      color: '#38bdf8', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-mai-lab',
      stationId: maitriId,
      code: 'MAI-BLD-LAB',
      name: 'Laboratory & Accommodation Wing',
      category: 'Laboratory and accommodation zones',
      zone: 'Central East Wing',
      description: 'Illustrative earth sciences, atmospheric observatory, medical bay, and heated crew sleeping cabins.',
      status: 'NOMINAL',
      healthScore: 95,
      posX: 5.8, posY: 1.2, posZ: -0.4, width: 3.6, height: 1.9, depth: 3.4,
      color: '#22d3ee', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-mai-ffarm',
      stationId: maitriId,
      code: 'MAI-BLD-FFARM',
      name: 'Maitri Fuel Farm',
      category: 'Fuel farm',
      zone: 'West Utility Pad',
      description: 'Illustrative polar-grade diesel (ATF/JP-8) bulk storage tank array with thermal bunding.',
      status: 'NOMINAL',
      healthScore: 91,
      posX: -7.5, posY: 0.9, posZ: 3.5, width: 3.8, height: 1.8, depth: 3.2,
      color: '#f59e0b', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-mai-fstat',
      stationId: maitriId,
      code: 'MAI-BLD-FSTAT',
      name: 'Fuel Dispensing & Transfer Station',
      category: 'Fuel station',
      zone: 'West Logistics Apron',
      description: 'Illustrative fuel transfer manifold, filtration skid, and tracked vehicle refueling point.',
      status: 'NOMINAL',
      healthScore: 94,
      posX: -4.2, posY: 0.7, posZ: 4.6, width: 2.2, height: 1.4, depth: 2.0,
      color: '#fb923c', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-mai-pump',
      stationId: maitriId,
      code: 'MAI-BLD-PUMP',
      name: 'Lake Priyadarshini Water Pump House',
      category: 'Lake water pump house',
      zone: 'South Lakeshore',
      description: 'Illustrative heated freshwater intake pump house drawing from Lake Priyadarshini through insulated trace-heated pipelines.',
      status: 'NOMINAL',
      healthScore: 92,
      posX: 1.5, posY: 0.75, posZ: 7.2, width: 2.6, height: 1.5, depth: 2.4,
      color: '#14b8a6', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-mai-scamp',
      stationId: maitriId,
      code: 'MAI-BLD-SCAMP',
      name: 'Maitri Summer Camp Annex',
      category: 'Summer camp',
      zone: 'North Ridge',
      description: 'Illustrative seasonal expedition huts supporting peak austral summer scientific teams.',
      status: 'NOMINAL',
      healthScore: 89,
      posX: -2.0, posY: 0.7, posZ: -6.2, width: 4.4, height: 1.4, depth: 2.4,
      color: '#60a5fa', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-mai-cont',
      stationId: maitriId,
      code: 'MAI-BLD-CONT',
      name: 'Containerized Support Modules',
      category: 'Containerized modules',
      zone: 'East Service Yard',
      description: 'Illustrative ISO containerized power generation, mechanical workshop, and cold-chain storage pods.',
      status: 'NOMINAL',
      healthScore: 96,
      posX: 5.5, posY: 0.75, posZ: 4.2, width: 3.8, height: 1.5, depth: 2.6,
      color: '#818cf8', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    // Bharati
    {
      id: 'bld-bha-main',
      stationId: bharatiId,
      code: 'BHA-BLD-MAIN',
      name: 'Main Station Aerodynamic Complex',
      category: 'Main station building',
      zone: 'Central Promontory',
      description: 'Illustrative aerodynamic outer-shell structure enclosing modular container units for operations, power plant, and winter living.',
      status: 'NOMINAL',
      healthScore: 97,
      posX: 0, posY: 1.5, posZ: 0, width: 8.2, height: 2.6, depth: 4.4,
      color: '#38bdf8', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-bha-lab',
      stationId: bharatiId,
      code: 'BHA-BLD-LAB',
      name: 'Oceanographic & Geo Labs + Quarters',
      category: 'Laboratory and accommodation zones',
      zone: 'Central Wing B',
      description: 'Illustrative wet/dry research laboratories, cold sample archive, and twin-sharing crew accommodation.',
      status: 'NOMINAL',
      healthScore: 96,
      posX: 6.2, posY: 1.3, posZ: 0, width: 3.6, height: 2.2, depth: 3.6,
      color: '#22d3ee', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-bha-ffarm',
      stationId: bharatiId,
      code: 'BHA-BLD-FFARM',
      name: 'Bharati Bulk Fuel Farm',
      category: 'Fuel farm',
      zone: 'West Tank Pad',
      description: 'Illustrative double-walled Arctic diesel & aviation turbine fuel reserve farm.',
      status: 'NOMINAL',
      healthScore: 95,
      posX: -7.8, posY: 0.9, posZ: 3.2, width: 4.0, height: 1.8, depth: 3.2,
      color: '#f59e0b', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-bha-fstat',
      stationId: bharatiId,
      code: 'BHA-BLD-FSTAT',
      name: 'Fuel Station & Heliport Transfer',
      category: 'Fuel station',
      zone: 'Heliport Apron',
      description: 'Illustrative fuel pumping station serving main generators, snow vehicles, and Bharati Heliport operations.',
      status: 'NOMINAL',
      healthScore: 94,
      posX: -4.8, posY: 0.7, posZ: 5.5, width: 2.4, height: 1.4, depth: 2.2,
      color: '#fb923c', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-bha-seapump',
      stationId: bharatiId,
      code: 'BHA-BLD-SEAPUMP',
      name: 'Seawater Pump House & RO Plant',
      category: 'Seawater pump house',
      zone: 'Prydz Bay Shoreline',
      description: 'Illustrative heated coastal seawater intake and Reverse Osmosis (RO) freshwater treatment plant.',
      status: 'NOMINAL',
      healthScore: 93,
      posX: 2.0, posY: 0.8, posZ: 7.6, width: 3.0, height: 1.6, depth: 2.6,
      color: '#14b8a6', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-bha-scamp',
      stationId: bharatiId,
      code: 'BHA-BLD-SCAMP',
      name: 'Bharati Summer Camp Modules',
      category: 'Summer camp',
      zone: 'North Terrace',
      description: 'Illustrative modular summer accommodation expanding total station capacity up to ~72 personnel.',
      status: 'NOMINAL',
      healthScore: 92,
      posX: -2.2, posY: 0.75, posZ: -6.2, width: 4.8, height: 1.5, depth: 2.5,
      color: '#60a5fa', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-bha-emerg',
      stationId: bharatiId,
      code: 'BHA-BLD-EMERG',
      name: 'Emergency Survival Shelters',
      category: 'Emergency shelters',
      zone: 'East Ridge Safety Zone',
      description: 'Illustrative isolated cold-weather emergency refuge pods with independent thermal and battery backup.',
      status: 'NOMINAL',
      healthScore: 98,
      posX: 6.4, posY: 0.65, posZ: -5.4, width: 2.6, height: 1.3, depth: 2.2,
      color: '#10b981', isIllustrative: true, assets: [], sensors: [], alerts: []
    },
    {
      id: 'bld-bha-sat',
      stationId: bharatiId,
      code: 'BHA-BLD-SAT',
      name: 'Satellite Earth Station & Container Pods',
      category: 'Satellite/container modules',
      zone: 'West Comms Ridge',
      description: 'Illustrative radome VSAT satellite communications array and scientific instrumentation container pods.',
      status: 'NOMINAL',
      healthScore: 95,
      posX: -6.8, posY: 1.0, posZ: -4.2, width: 3.2, height: 2.0, depth: 2.8,
      color: '#a78bfa', isIllustrative: true, assets: [], sensors: [], alerts: []
    }
  ];

  const assets: Asset[] = [
    { id: 'ast-mai-1', assetCode: 'MAI-AST-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-main', building: { code: 'MAI-BLD-MAIN', name: 'Main Station Building (Stilt Structure)' }, name: 'Maitri Main Stilt Structural Frame', category: 'Buildings', location: 'Central Plateau', status: 'OPERATIONAL', healthScore: 91, lastInspection: daysAgo(18), nextMaintenance: daysFromNow(42), assignedTechnician: 'Rohan Deshmukh', maintenanceRecs: [] },
    { id: 'ast-mai-2', assetCode: 'MAI-GEN-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-cont', building: { code: 'MAI-BLD-CONT', name: 'Containerized Support Modules' }, name: 'Maitri Primary Diesel Generator #1 (125 kVA)', category: 'Generators', location: 'Containerized Power Bay', status: 'OPERATIONAL', healthScore: 94, lastInspection: daysAgo(12), nextMaintenance: daysFromNow(18), assignedTechnician: 'Rohan Deshmukh', maintenanceRecs: [{ id: 'm1', assetId: 'ast-mai-2', type: 'PREVENTIVE', summary: '500-hour lubrication oil and coolant glycol density verification.', technician: 'Rohan Deshmukh', performedAt: daysAgo(12) }] },
    { id: 'ast-mai-3', assetCode: 'MAI-FUEL-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-ffarm', building: { code: 'MAI-BLD-FFARM', name: 'Maitri Fuel Farm' }, name: 'Maitri Bulk Fuel Transfer Manifold', category: 'Fuel equipment', location: 'West Utility Pad', status: 'OPERATIONAL', healthScore: 92, lastInspection: daysAgo(25), nextMaintenance: daysFromNow(35), assignedTechnician: 'Capt. Vikram Rathore', maintenanceRecs: [] },
    { id: 'ast-mai-4', assetCode: 'MAI-PUMP-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-pump', building: { code: 'MAI-BLD-PUMP', name: 'Lake Priyadarshini Water Pump House' }, name: 'Lake Priyadarshini Submersible Intake Pump A', category: 'Pumps', location: 'South Lakeshore', status: 'OPERATIONAL', healthScore: 90, lastInspection: daysAgo(9), nextMaintenance: daysFromNow(21), assignedTechnician: 'Rohan Deshmukh', maintenanceRecs: [{ id: 'm2', assetId: 'ast-mai-4', type: 'INSPECTION', summary: 'Trace-heating cable continuity test on Lake Priyadarshini pipeline.', technician: 'Rohan Deshmukh', performedAt: daysAgo(9) }] },
    { id: 'ast-mai-5', assetCode: 'MAI-HVAC-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-main', building: { code: 'MAI-BLD-MAIN', name: 'Main Station Building (Stilt Structure)' }, name: 'Central Hydronic Heating & Air Handling Unit', category: 'Heating and ventilation', location: 'Main Building Core', status: 'OPERATIONAL', healthScore: 93, lastInspection: daysAgo(14), nextMaintenance: daysFromNow(45), assignedTechnician: 'Rohan Deshmukh', maintenanceRecs: [] },
    { id: 'ast-mai-6', assetCode: 'MAI-ELEC-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-main', building: { code: 'MAI-BLD-MAIN', name: 'Main Station Building (Stilt Structure)' }, name: 'Main Switchgear & UPS Battery Bank', category: 'Electrical systems', location: 'Main Building Utility Room', status: 'OPERATIONAL', healthScore: 96, lastInspection: daysAgo(7), nextMaintenance: daysFromNow(53), assignedTechnician: 'Rohan Deshmukh', maintenanceRecs: [] },
    { id: 'ast-mai-7', assetCode: 'MAI-LAB-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-lab', building: { code: 'MAI-BLD-LAB', name: 'Laboratory & Accommodation Wing' }, name: 'Atmospheric & Geomagnetic Data Rack', category: 'Laboratory equipment', location: 'Laboratory Wing', status: 'OPERATIONAL', healthScore: 97, lastInspection: daysAgo(20), nextMaintenance: daysFromNow(70), assignedTechnician: 'Ananya Sen', maintenanceRecs: [] },
    { id: 'ast-mai-8', assetCode: 'MAI-COMM-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-main', building: { code: 'MAI-BLD-MAIN', name: 'Main Station Building (Stilt Structure)' }, name: 'Maitri VSAT Satellite Terminal (Ku/C-Band)', category: 'Communication equipment', location: 'Roof Comms Mast', status: 'OPERATIONAL', healthScore: 95, lastInspection: daysAgo(11), nextMaintenance: daysFromNow(49), assignedTechnician: 'Meera Nair', maintenanceRecs: [] },
    { id: 'ast-mai-9', assetCode: 'MAI-VEH-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-fstat', building: { code: 'MAI-BLD-FSTAT', name: 'Fuel Dispensing & Transfer Station' }, name: 'Tracked Snowcat Carrier PB-300 #1', category: 'Vehicles and field equipment', location: 'West Logistics Apron', status: 'WARNING', healthScore: 81, lastInspection: daysAgo(38), nextMaintenance: daysFromNow(3), assignedTechnician: 'Capt. Vikram Rathore', maintenanceRecs: [] },
    // Bharati
    { id: 'ast-bha-1', assetCode: 'BHA-AST-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-main', building: { code: 'BHA-BLD-MAIN', name: 'Main Station Aerodynamic Complex' }, name: 'Bharati Aerodynamic Composite Shell Envelope', category: 'Buildings', location: 'Central Promontory', status: 'OPERATIONAL', healthScore: 98, lastInspection: daysAgo(15), nextMaintenance: daysFromNow(75), assignedTechnician: 'Rohan Deshmukh', maintenanceRecs: [] },
    { id: 'ast-bha-2', assetCode: 'BHA-GEN-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-main', building: { code: 'BHA-BLD-MAIN', name: 'Main Station Aerodynamic Complex' }, name: 'Bharati CHP Co-Generation Unit #1 (180 kVA)', category: 'Generators', location: 'Main Complex Power Bay', status: 'OPERATIONAL', healthScore: 96, lastInspection: daysAgo(10), nextMaintenance: daysFromNow(20), assignedTechnician: 'Rohan Deshmukh', maintenanceRecs: [] },
    { id: 'ast-bha-3', assetCode: 'BHA-FUEL-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-ffarm', building: { code: 'BHA-BLD-FFARM', name: 'Bharati Bulk Fuel Farm' }, name: 'Bharati Double-Wall Tank Farm Gauge Array', category: 'Fuel equipment', location: 'West Tank Pad', status: 'OPERATIONAL', healthScore: 95, lastInspection: daysAgo(16), nextMaintenance: daysFromNow(44), assignedTechnician: 'Capt. Vikram Rathore', maintenanceRecs: [] },
    { id: 'ast-bha-4', assetCode: 'BHA-PUMP-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-seapump', building: { code: 'BHA-BLD-SEAPUMP', name: 'Seawater Pump House & RO Plant' }, name: 'Seawater RO High-Pressure Feed Pump #1', category: 'Pumps', location: 'Prydz Bay Shoreline', status: 'OPERATIONAL', healthScore: 93, lastInspection: daysAgo(8), nextMaintenance: daysFromNow(22), assignedTechnician: 'Rohan Deshmukh', maintenanceRecs: [{ id: 'm3', assetId: 'ast-bha-4', type: 'CALIBRATION', summary: 'RO feed pressure transducer and salinity TDS probe calibration.', technician: 'Rohan Deshmukh', performedAt: daysAgo(8) }] },
    { id: 'ast-bha-5', assetCode: 'BHA-HVAC-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-main', building: { code: 'BHA-BLD-MAIN', name: 'Main Station Aerodynamic Complex' }, name: 'Bharati Thermal Recovery HVAC Array', category: 'Heating and ventilation', location: 'Main Complex Mechanical Deck', status: 'OPERATIONAL', healthScore: 95, lastInspection: daysAgo(19), nextMaintenance: daysFromNow(41), assignedTechnician: 'Rohan Deshmukh', maintenanceRecs: [] },
    { id: 'ast-bha-6', assetCode: 'BHA-ELEC-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-main', building: { code: 'BHA-BLD-MAIN', name: 'Main Station Aerodynamic Complex' }, name: 'Microgrid Busbar & Lithium ESS Bank', category: 'Electrical systems', location: 'Main Complex Electrical Room', status: 'OPERATIONAL', healthScore: 97, lastInspection: daysAgo(6), nextMaintenance: daysFromNow(54), assignedTechnician: 'Rohan Deshmukh', maintenanceRecs: [] },
    { id: 'ast-bha-7', assetCode: 'BHA-LAB-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-lab', building: { code: 'BHA-BLD-LAB', name: 'Oceanographic & Geo Labs + Quarters' }, name: 'Marine Biology & Cryo-Archive Freezer Unit', category: 'Laboratory equipment', location: 'Central Wing B', status: 'OPERATIONAL', healthScore: 94, lastInspection: daysAgo(14), nextMaintenance: daysFromNow(30), assignedTechnician: 'Ananya Sen', maintenanceRecs: [] },
    { id: 'ast-bha-8', assetCode: 'BHA-COMM-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-sat', building: { code: 'BHA-BLD-SAT', name: 'Satellite Earth Station & Container Pods' }, name: 'Bharati Radome Earth Station Terminal', category: 'Communication equipment', location: 'West Comms Ridge', status: 'OPERATIONAL', healthScore: 96, lastInspection: daysAgo(13), nextMaintenance: daysFromNow(47), assignedTechnician: 'Meera Nair', maintenanceRecs: [] },
    { id: 'ast-bha-9', assetCode: 'BHA-VEH-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-fstat', building: { code: 'BHA-BLD-FSTAT', name: 'Fuel Station & Heliport Transfer' }, name: 'PistenBully Polar Logistics Tractor #2', category: 'Vehicles and field equipment', location: 'Heliport Apron', status: 'OPERATIONAL', healthScore: 89, lastInspection: daysAgo(22), nextMaintenance: daysFromNow(14), assignedTechnician: 'Capt. Vikram Rathore', maintenanceRecs: [] }
  ];

  const sensors: Sensor[] = [
    { id: 'sen-mai-1', sensorCode: 'MAI-SEN-TIND', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-main', assetId: 'ast-mai-5', name: 'Indoor Ambient Temperature', type: 'INDOOR_TEMP', unit: '°C', minThreshold: 14, maxThreshold: 28, warningLow: 17, warningHigh: 25, isOnline: true, isSimulated: true, lastValue: 21.4, lastReadingAt: iso() },
    { id: 'sen-mai-2', sensorCode: 'MAI-SEN-TOUT', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-main', assetId: 'ast-mai-1', name: 'Outdoor Air Temperature', type: 'OUTDOOR_TEMP', unit: '°C', minThreshold: -45, maxThreshold: 8, warningLow: -35, warningHigh: 4, isOnline: true, isSimulated: true, lastValue: -14.2, lastReadingAt: iso() },
    { id: 'sen-mai-3', sensorCode: 'MAI-SEN-HUM', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-lab', assetId: 'ast-mai-5', name: 'Indoor Relative Humidity', type: 'HUMIDITY', unit: '%', minThreshold: 20, maxThreshold: 70, warningLow: 28, warningHigh: 60, isOnline: true, isSimulated: true, lastValue: 38.5, lastReadingAt: iso() },
    { id: 'sen-mai-4', sensorCode: 'MAI-SEN-PRES', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-main', assetId: 'ast-mai-7', name: 'Barometric Pressure', type: 'PRESSURE', unit: 'hPa', minThreshold: 930, maxThreshold: 1035, warningLow: 950, warningHigh: 1020, isOnline: true, isSimulated: true, lastValue: 984.6, lastReadingAt: iso() },
    { id: 'sen-mai-5', sensorCode: 'MAI-SEN-WIND', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-scamp', assetId: 'ast-mai-8', name: 'Anemometer Wind Speed', type: 'WIND_SPEED', unit: 'm/s', minThreshold: 0, maxThreshold: 38, warningLow: 0, warningHigh: 25, isOnline: true, isSimulated: true, lastValue: 12.8, lastReadingAt: iso() },
    { id: 'sen-mai-6', sensorCode: 'MAI-SEN-PGEN', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-cont', assetId: 'ast-mai-2', name: 'Generator Power Output', type: 'POWER_GEN', unit: 'kW', minThreshold: 25, maxThreshold: 120, warningLow: 40, warningHigh: 108, isOnline: true, isSimulated: true, lastValue: 86.4, lastReadingAt: iso() },
    { id: 'sen-mai-7', sensorCode: 'MAI-SEN-PLOD', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-main', assetId: 'ast-mai-6', name: 'Station Electrical Load', type: 'POWER_LOAD', unit: 'kW', minThreshold: 15, maxThreshold: 110, warningLow: 20, warningHigh: 96, isOnline: true, isSimulated: true, lastValue: 68.2, lastReadingAt: iso() },
    { id: 'sen-mai-8', sensorCode: 'MAI-SEN-FUEL', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-ffarm', assetId: 'ast-mai-3', name: 'Fuel Farm Reserve Level', type: 'FUEL_LEVEL', unit: '%', minThreshold: 15, maxThreshold: 100, warningLow: 28, warningHigh: 100, isOnline: true, isSimulated: true, lastValue: 74.5, lastReadingAt: iso() },
    { id: 'sen-mai-9', sensorCode: 'MAI-SEN-WPRS', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, buildingId: 'bld-mai-pump', assetId: 'ast-mai-4', name: 'Lake Water Supply Pressure', type: 'WATER_PRESSURE', unit: 'bar', minThreshold: 1.8, maxThreshold: 6.0, warningLow: 2.4, warningHigh: 5.2, isOnline: true, isSimulated: true, lastValue: 3.6, lastReadingAt: iso() },
    // Bharati
    { id: 'sen-bha-1', sensorCode: 'BHA-SEN-TIND', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-main', assetId: 'ast-bha-5', name: 'Indoor Ambient Temperature', type: 'INDOOR_TEMP', unit: '°C', minThreshold: 15, maxThreshold: 28, warningLow: 18, warningHigh: 25, isOnline: true, isSimulated: true, lastValue: 22.1, lastReadingAt: iso() },
    { id: 'sen-bha-2', sensorCode: 'BHA-SEN-TOUT', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-main', assetId: 'ast-bha-1', name: 'Outdoor Air Temperature', type: 'OUTDOOR_TEMP', unit: '°C', minThreshold: -42, maxThreshold: 10, warningLow: -32, warningHigh: 5, isOnline: true, isSimulated: true, lastValue: -11.6, lastReadingAt: iso() },
    { id: 'sen-bha-3', sensorCode: 'BHA-SEN-HUM', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-lab', assetId: 'ast-bha-5', name: 'Indoor Relative Humidity', type: 'HUMIDITY', unit: '%', minThreshold: 22, maxThreshold: 68, warningLow: 30, warningHigh: 58, isOnline: true, isSimulated: true, lastValue: 42.0, lastReadingAt: iso() },
    { id: 'sen-bha-4', sensorCode: 'BHA-SEN-PRES', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-sat', assetId: 'ast-bha-8', name: 'Barometric Pressure', type: 'PRESSURE', unit: 'hPa', minThreshold: 935, maxThreshold: 1035, warningLow: 955, warningHigh: 1020, isOnline: true, isSimulated: true, lastValue: 991.2, lastReadingAt: iso() },
    { id: 'sen-bha-5', sensorCode: 'BHA-SEN-WIND', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-scamp', assetId: 'ast-bha-8', name: 'Anemometer Wind Speed', type: 'WIND_SPEED', unit: 'm/s', minThreshold: 0, maxThreshold: 42, warningLow: 0, warningHigh: 28, isOnline: true, isSimulated: true, lastValue: 14.5, lastReadingAt: iso() },
    { id: 'sen-bha-6', sensorCode: 'BHA-SEN-PGEN', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-main', assetId: 'ast-bha-2', name: 'CHP Generator Power Output', type: 'POWER_GEN', unit: 'kW', minThreshold: 40, maxThreshold: 170, warningLow: 55, warningHigh: 155, isOnline: true, isSimulated: true, lastValue: 124.8, lastReadingAt: iso() },
    { id: 'sen-bha-7', sensorCode: 'BHA-SEN-PLOD', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-main', assetId: 'ast-bha-6', name: 'Station Electrical Load', type: 'POWER_LOAD', unit: 'kW', minThreshold: 30, maxThreshold: 155, warningLow: 40, warningHigh: 138, isOnline: true, isSimulated: true, lastValue: 102.4, lastReadingAt: iso() },
    { id: 'sen-bha-8', sensorCode: 'BHA-SEN-FUEL', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-ffarm', assetId: 'ast-bha-3', name: 'Fuel Farm Reserve Level', type: 'FUEL_LEVEL', unit: '%', minThreshold: 15, maxThreshold: 100, warningLow: 28, warningHigh: 100, isOnline: true, isSimulated: true, lastValue: 81.2, lastReadingAt: iso() },
    { id: 'sen-bha-9', sensorCode: 'BHA-SEN-WPRS', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, buildingId: 'bld-bha-seapump', assetId: 'ast-bha-4', name: 'RO Seawater Feed Pressure', type: 'WATER_PRESSURE', unit: 'bar', minThreshold: 2.0, maxThreshold: 6.5, warningLow: 2.6, warningHigh: 5.5, isOnline: true, isSimulated: true, lastValue: 4.1, lastReadingAt: iso() }
  ];

  const inventory: InventoryItem[] = [
    { id: 'inv-1', sku: 'MAI-INV-FOOD-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, name: 'Dehydrated Expedition Rations (Crate)', category: 'Food supplies', quantity: 148, unit: 'crates', minThreshold: 60, criticalThreshold: 25, dailyConsumption: 1.4, expiryDate: daysFromNow(240), storageLocation: 'Cold Storage Container C2', status: 'NORMAL', estimatedDaysRemaining: 106, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-2', sku: 'MAI-INV-MED-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, name: 'Cold-Weather Trauma & Oxygen Kits', category: 'Medical supplies', quantity: 11, unit: 'kits', minThreshold: 12, criticalThreshold: 5, dailyConsumption: 0.1, expiryDate: daysFromNow(160), storageLocation: 'Medical Bay Cabinet M1', status: 'LOW STOCK', estimatedDaysRemaining: 110, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-3', sku: 'MAI-INV-FUEL-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, name: 'Polar Diesel / ATF Reserve Drums', category: 'Fuel reserves', quantity: 640, unit: 'drums (200L)', minThreshold: 220, criticalThreshold: 100, dailyConsumption: 2.2, expiryDate: daysFromNow(500), storageLocation: 'West Fuel Farm', status: 'NORMAL', estimatedDaysRemaining: 291, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-4', sku: 'MAI-INV-SPARE-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, name: '125 kVA Generator Oil Filter & Belt Kit', category: 'Spare parts', quantity: 3, unit: 'sets', minThreshold: 6, criticalThreshold: 3, dailyConsumption: 0.05, expiryDate: null, storageLocation: 'Workshop Bay W1', status: 'CRITICAL', estimatedDaysRemaining: 60, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-5', sku: 'MAI-INV-LAB-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, name: 'Water Chemistry Reagent Pack', category: 'Laboratory consumables', quantity: 8, unit: 'packs', minThreshold: 5, criticalThreshold: 2, dailyConsumption: 0.15, expiryDate: daysAgo(12), storageLocation: 'Lab Wing Shelf L3', status: 'EXPIRED', estimatedDaysRemaining: 53, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-6', sku: 'MAI-INV-EQP-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, name: 'Extreme Cold Weather Parka & Boot Sets', category: 'Equipment', quantity: 38, unit: 'sets', minThreshold: 20, criticalThreshold: 10, dailyConsumption: 0.05, expiryDate: null, storageLocation: 'Gear Locker G1', status: 'NORMAL', estimatedDaysRemaining: 760, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-7', sku: 'MAI-INV-PROV-01', stationId: maitriId, station: { code: 'MAITRI', name: 'Maitri Research Station' }, name: 'HEPA & Thermal Ventilation Filters', category: 'General station provisions', quantity: 22, unit: 'units', minThreshold: 16, criticalThreshold: 6, dailyConsumption: 0.25, expiryDate: daysFromNow(360), storageLocation: 'Main Corridor Store', status: 'NORMAL', estimatedDaysRemaining: 88, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-8', sku: 'BHA-INV-FOOD-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, name: 'Frozen & Dry Galley Provisions (Pallet)', category: 'Food supplies', quantity: 210, unit: 'pallets', minThreshold: 80, criticalThreshold: 35, dailyConsumption: 2.1, expiryDate: daysFromNow(280), storageLocation: 'Central Galley Cold Store', status: 'NORMAL', estimatedDaysRemaining: 100, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-9', sku: 'BHA-INV-MED-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, name: 'Broad-Spectrum Antibiotic & IV Packs', category: 'Medical supplies', quantity: 26, unit: 'packs', minThreshold: 15, criticalThreshold: 6, dailyConsumption: 0.12, expiryDate: daysFromNow(210), storageLocation: 'Bharati Infirmary', status: 'NORMAL', estimatedDaysRemaining: 217, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-10', sku: 'BHA-INV-FUEL-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, name: 'Polar Bulk Fuel Reserve (Kilolitres)', category: 'Fuel reserves', quantity: 211, unit: 'kL', minThreshold: 85, criticalThreshold: 40, dailyConsumption: 0.65, expiryDate: daysFromNow(600), storageLocation: 'West Tank Pad', status: 'NORMAL', estimatedDaysRemaining: 325, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-11', sku: 'BHA-INV-SPARE-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, name: 'RO Desalination Membrane Cartridges', category: 'Spare parts', quantity: 5, unit: 'cartridges', minThreshold: 8, criticalThreshold: 3, dailyConsumption: 0.08, expiryDate: daysFromNow(340), storageLocation: 'Seawater Pump House Store', status: 'LOW STOCK', estimatedDaysRemaining: 63, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-12', sku: 'BHA-INV-LAB-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, name: 'Cryo Sample Vials & Preservation Buffer', category: 'Laboratory consumables', quantity: 42, unit: 'boxes', minThreshold: 15, criticalThreshold: 6, dailyConsumption: 0.35, expiryDate: daysFromNow(310), storageLocation: 'Wing B Bio-Lab', status: 'NORMAL', estimatedDaysRemaining: 120, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-13', sku: 'BHA-INV-EQP-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, name: 'Portable Avalanche & Crevasse Beacon Kits', category: 'Equipment', quantity: 18, unit: 'kits', minThreshold: 12, criticalThreshold: 6, dailyConsumption: 0.02, expiryDate: null, storageLocation: 'Field Ops Room', status: 'NORMAL', estimatedDaysRemaining: 900, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] },
    { id: 'inv-14', sku: 'BHA-INV-PROV-01', stationId: bharatiId, station: { code: 'BHARATI', name: 'Bharati Research Station' }, name: 'Potable Mineral Remineralization Cartridges', category: 'General station provisions', quantity: 4, unit: 'units', minThreshold: 10, criticalThreshold: 5, dailyConsumption: 0.18, expiryDate: daysFromNow(190), storageLocation: 'RO Plant Bay', status: 'CRITICAL', estimatedDaysRemaining: 22, forecastDisclaimer: 'Estimate derived from configurable demo consumption rate', transactions: [] }
  ];

  const resupplyRequests: ResupplyRequest[] = [
    {
      id: 'res-1',
      requestCode: 'RES-MAI-2026-01',
      stationId: maitriId,
      station: { code: 'MAITRI', name: 'Maitri Research Station' },
      item: { sku: 'MAI-INV-SPARE-01', name: '125 kVA Generator Oil Filter & Belt Kit', unit: 'sets' },
      requestedQty: 12,
      priority: 'URGENT',
      status: 'IN_TRANSIT',
      shipmentRef: 'ISE-46-AIRDROP-02',
      eta: daysFromNow(14),
      requestedBy: 'Capt. Vikram Rathore',
      createdAt: daysAgo(3)
    },
    {
      id: 'res-2',
      requestCode: 'RES-BHA-2026-01',
      stationId: bharatiId,
      station: { code: 'BHARATI', name: 'Bharati Research Station' },
      item: { sku: 'BHA-INV-PROV-01', name: 'Potable Mineral Remineralization Cartridges', unit: 'units' },
      requestedQty: 20,
      priority: 'HIGH',
      status: 'APPROVED',
      shipmentRef: 'VSL-POLAR-CARGO-09',
      eta: daysFromNow(26),
      requestedBy: 'Capt. Vikram Rathore',
      createdAt: daysAgo(1)
    }
  ];

  const workOrders: WorkOrder[] = [
    {
      id: 'wo-1',
      woCode: 'WO-MAI-101',
      stationId: maitriId,
      station: { code: 'MAITRI', name: 'Maitri Research Station' },
      assetId: 'ast-mai-9',
      asset: { assetCode: 'MAI-VEH-01', name: 'Tracked Snowcat Carrier PB-300 #1', category: 'Vehicles and field equipment' },
      title: 'Snowcat PB-300 Track Tension & Hydraulic Hose Inspection',
      description: 'Pre-traverse inspection triggered by upcoming maintenance window.',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      assignedTo: 'Capt. Vikram Rathore',
      dueDate: daysFromNow(3),
      createdAt: daysAgo(2)
    },
    {
      id: 'wo-2',
      woCode: 'WO-BHA-102',
      stationId: bharatiId,
      station: { code: 'BHARATI', name: 'Bharati Research Station' },
      assetId: 'ast-bha-4',
      asset: { assetCode: 'BHA-PUMP-01', name: 'Seawater RO High-Pressure Feed Pump #1', category: 'Pumps' },
      title: 'RO Membrane Flush & Pre-Filter Replacement',
      description: 'Routine 30-day RO seawater intake membrane flush.',
      priority: 'MEDIUM',
      status: 'OPEN',
      assignedTo: 'Rohan Deshmukh',
      dueDate: daysFromNow(10),
      createdAt: daysAgo(1)
    }
  ];

  const alerts: Alert[] = [
    {
      id: 'alt-1',
      alertCode: 'ALT-MAI-INV-01',
      stationId: maitriId,
      station: { code: 'MAITRI', name: 'Maitri Research Station' },
      type: 'CRITICAL_INVENTORY',
      severity: 'CRITICAL',
      title: 'Critical Spare Parts Stock: 125 kVA Generator Oil Filter & Belt Kit',
      description: 'Available quantity (3 sets) reached critical threshold (3 sets) at Maitri Workshop Bay W1.',
      currentValue: '3 sets',
      thresholdValue: '<= 3 sets (Critical)',
      recommendedAction: 'Expedite resupply shipment ISE-46-AIRDROP-02 and restrict non-essential generator swaps.',
      status: 'ACTIVE',
      createdAt: daysAgo(1)
    },
    {
      id: 'alt-2',
      alertCode: 'ALT-MAI-INV-02',
      stationId: maitriId,
      station: { code: 'MAITRI', name: 'Maitri Research Station' },
      type: 'CRITICAL_INVENTORY',
      severity: 'WARNING',
      title: 'Expired Lab Consumable: Water Chemistry Reagent Pack',
      description: 'Batch expiry date passed 12 days ago in Lab Wing Shelf L3.',
      currentValue: 'Expired (-12d)',
      thresholdValue: 'Valid shelf life',
      recommendedAction: 'Quarantine expired reagents and draw from sealed backup kit.',
      status: 'ACKNOWLEDGED',
      acknowledgedBy: 'Meera Nair',
      createdAt: daysAgo(1),
      acknowledgedAt: daysAgo(0)
    },
    {
      id: 'alt-3',
      alertCode: 'ALT-BHA-INV-01',
      stationId: bharatiId,
      station: { code: 'BHARATI', name: 'Bharati Research Station' },
      type: 'CRITICAL_INVENTORY',
      severity: 'CRITICAL',
      title: 'Critical Stock: Potable Mineral Remineralization Cartridges',
      description: 'Available quantity (4 units) is below critical threshold (5 units) at RO Plant Bay.',
      currentValue: '4 units',
      thresholdValue: '<= 5 units (Critical)',
      recommendedAction: 'Monitor RO output mineralization and prioritize cargo dispatch VSL-POLAR-CARGO-09.',
      status: 'ACTIVE',
      createdAt: daysAgo(1)
    }
  ];

  const syncEvents: SyncEvent[] = [
    {
      id: 'sync-1',
      eventId: 'evt-seed-mai-001',
      stationId: maitriId,
      station: { code: 'MAITRI', name: 'Maitri Research Station' },
      source: 'EDGE_GATEWAY',
      entityType: 'TELEMETRY_BATCH',
      payloadJson: JSON.stringify({ records: 20, simulated: true }),
      status: 'SYNCED',
      retryCount: 0,
      clientTimestamp: iso(-60000),
      syncedAt: iso(),
      createdAt: iso(-60000)
    },
    {
      id: 'sync-2',
      eventId: 'evt-seed-bha-001',
      stationId: bharatiId,
      station: { code: 'BHARATI', name: 'Bharati Research Station' },
      source: 'EDGE_GATEWAY',
      entityType: 'TELEMETRY_BATCH',
      payloadJson: JSON.stringify({ records: 20, simulated: true }),
      status: 'SYNCED',
      retryCount: 0,
      clientTimestamp: iso(-60000),
      syncedAt: iso(),
      createdAt: iso(-60000)
    }
  ];

  return {
    stations,
    buildings,
    assets,
    sensors,
    energyRecords,
    envRecords,
    inventory,
    resupplyRequests,
    workOrders,
    alerts,
    syncEvents,
    auditLogs: [
      {
        id: 'aud-1',
        userEmail: 'system@polaris-dt',
        role: 'SYSTEM',
        action: 'DEMO_ENGINE_INIT',
        resource: 'POLARIS-DT',
        details: 'Initialized self-contained browser demonstration state with simulated telemetry.',
        createdAt: iso()
      }
    ],
    simulator: {
      running: true,
      speedMultiplier: 1,
      tickCount: 0,
      profiles: {
        MAITRI: {
          stationCode: 'MAITRI',
          generatorRunning: true,
          activeFaults: [],
          overrides: {},
          connectivityMode: 'NORMAL',
          lastTickAt: iso()
        },
        BHARATI: {
          stationCode: 'BHARATI',
          generatorRunning: true,
          activeFaults: [],
          overrides: {},
          connectivityMode: 'NORMAL',
          lastTickAt: iso()
        }
      }
    },
    mqttPublished: 40,
    mqttReceived: 40
  };
}
