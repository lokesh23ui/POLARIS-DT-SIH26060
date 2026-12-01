import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('[Seed] Initializing POLARIS-DT database...');

  // Clear existing data in dependency order for idempotent re-seeding
  await prisma.auditLog.deleteMany();
  await prisma.syncEvent.deleteMany();
  await prisma.alert.deleteMany();
  await prisma.workOrder.deleteMany();
  await prisma.maintenanceRecord.deleteMany();
  await prisma.resupplyRequest.deleteMany();
  await prisma.inventoryTransaction.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.sensorReading.deleteMany();
  await prisma.sensor.deleteMany();
  await prisma.energyRecord.deleteMany();
  await prisma.environmentalRecord.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.building.deleteMany();
  await prisma.station.deleteMany();
  await prisma.user.deleteMany();
  await prisma.role.deleteMany();

  // 1. Roles
  const rolesData = [
    {
      name: 'Administrator',
      description: 'Full platform administration, security, audit, and user management.',
      permissions: JSON.stringify(['*'])
    },
    {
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
      name: 'Logistics Manager',
      description: 'Inventory management, transactions, resupply requests, and shipment tracking.',
      permissions: JSON.stringify(['view', 'acknowledge_alerts', 'manage_inventory', 'create_resupply'])
    },
    {
      name: 'Viewer',
      description: 'Read-only telemetry, digital twin, and analytics access.',
      permissions: JSON.stringify(['view'])
    }
  ];

  const roles: Record<string, string> = {};
  for (const r of rolesData) {
    const created = await prisma.role.create({ data: r });
    roles[r.name] = created.id;
  }

  // 2. Demo Users (passwords hashed with bcrypt; documented in README/INSTALLATION/DEMO_LOGIN_CREDENTIALS only)
  const demoPassHash = await bcrypt.hash('Polaris@2026', 10);
  const publicDemoPassHash = await bcrypt.hash('Polaris#Judge26!Demo', 10);
  const usersData = [
    {
      email: 'admin@ncpor-polaris.in',
      name: 'Dr. Arvind Kulkarni',
      passwordHash: demoPassHash,
      roleId: roles['Administrator'],
      stationScope: 'ALL'
    },
    {
      email: 'ops@ncpor-polaris.in',
      name: 'Meera Nair',
      passwordHash: demoPassHash,
      roleId: roles['Operations Manager'],
      stationScope: 'ALL'
    },
    {
      email: 'engineer@ncpor-polaris.in',
      name: 'Rohan Deshmukh',
      passwordHash: demoPassHash,
      roleId: roles['Station Engineer'],
      stationScope: 'ALL'
    },
    {
      email: 'logistics@ncpor-polaris.in',
      name: 'Capt. Vikram Rathore',
      passwordHash: demoPassHash,
      roleId: roles['Logistics Manager'],
      stationScope: 'ALL'
    },
    {
      email: 'viewer@ncpor-polaris.in',
      name: 'Ananya Sen',
      passwordHash: demoPassHash,
      roleId: roles['Viewer'],
      stationScope: 'ALL'
    },
    {
      email: 'judge-demo@ncpor-polaris.in',
      name: 'Public Hackathon Demo (Read-Only)',
      passwordHash: publicDemoPassHash,
      roleId: roles['Viewer'],
      stationScope: 'ALL'
    }
  ];
  for (const u of usersData) {
    await prisma.user.create({ data: u });
  }

  // 3. Stations (Public NCPOR details + explicit illustrative/simulated telemetry disclaimer)
  const maitri = await prisma.station.create({
    data: {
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
        'India\'s second permanent Antarctic research station commissioned in 1989 on rocky ice-free terrain at Schirmacher Oasis, built on steel stilts with main laboratory/accommodation block, summer camp, fuel farm, and Lake Priyadarshini water supply.',
      disclaimer:
        'ILLUSTRATIVE DIGITAL TWIN & SIMULATED TELEMETRY: Spatial layouts and telemetry streams are illustrative prototype models for SIH26060 and do not represent official NCPOR blueprints or live station feeds.'
    }
  });

  const bharati = await prisma.station.create({
    data: {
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
        'India\'s third Antarctic research station commissioned in 2012 on a rocky promontory in Larsemann Hills, constructed using modular shipping containers inside an aerodynamic composite outer shell with seawater RO, fuel farm, heliport, and satellite modules.',
      disclaimer:
        'ILLUSTRATIVE DIGITAL TWIN & SIMULATED TELEMETRY: Spatial layouts and telemetry streams are illustrative prototype models for SIH26060 and do not represent official NCPOR blueprints or live station feeds.'
    }
  });

  // 4. Buildings (All required categories for Maitri & Bharati)
  const maitriBuildings = await Promise.all([
    prisma.building.create({
      data: {
        stationId: maitri.id,
        code: 'MAI-BLD-MAIN',
        name: 'Main Station Building (Stilt Structure)',
        category: 'Main station building',
        zone: 'Central Plateau',
        description: 'Illustrative steel-stilt main structure housing command room, regulated power distribution, automated heating, dining, and winter quarters.',
        status: 'NOMINAL',
        healthScore: 93,
        posX: 0,
        posY: 1.4,
        posZ: 0,
        width: 7.5,
        height: 2.2,
        depth: 4.2,
        color: '#38bdf8'
      }
    }),
    prisma.building.create({
      data: {
        stationId: maitri.id,
        code: 'MAI-BLD-LAB',
        name: 'Laboratory & Accommodation Wing',
        category: 'Laboratory and accommodation zones',
        zone: 'Central East Wing',
        description: 'Illustrative earth sciences, atmospheric observatory, medical bay, and heated crew sleeping cabins.',
        status: 'NOMINAL',
        healthScore: 95,
        posX: 5.8,
        posY: 1.2,
        posZ: -0.4,
        width: 3.6,
        height: 1.9,
        depth: 3.4,
        color: '#22d3ee'
      }
    }),
    prisma.building.create({
      data: {
        stationId: maitri.id,
        code: 'MAI-BLD-FFARM',
        name: 'Maitri Fuel Farm',
        category: 'Fuel farm',
        zone: 'West Utility Pad',
        description: 'Illustrative polar-grade diesel (ATF/JP-8) bulk storage tank array with thermal bunding.',
        status: 'NOMINAL',
        healthScore: 91,
        posX: -7.5,
        posY: 0.9,
        posZ: 3.5,
        width: 3.8,
        height: 1.8,
        depth: 3.2,
        color: '#f59e0b'
      }
    }),
    prisma.building.create({
      data: {
        stationId: maitri.id,
        code: 'MAI-BLD-FSTAT',
        name: 'Fuel Dispensing & Transfer Station',
        category: 'Fuel station',
        zone: 'West Logistics Apron',
        description: 'Illustrative fuel transfer manifold, filtration skid, and tracked vehicle refueling point.',
        status: 'NOMINAL',
        healthScore: 94,
        posX: -4.2,
        posY: 0.7,
        posZ: 4.6,
        width: 2.2,
        height: 1.4,
        depth: 2.0,
        color: '#fb923c'
      }
    }),
    prisma.building.create({
      data: {
        stationId: maitri.id,
        code: 'MAI-BLD-PUMP',
        name: 'Lake Priyadarshini Water Pump House',
        category: 'Lake water pump house',
        zone: 'South Lakeshore',
        description: 'Illustrative heated freshwater intake pump house drawing from Lake Priyadarshini through insulated trace-heated pipelines.',
        status: 'NOMINAL',
        healthScore: 92,
        posX: 1.5,
        posY: 0.75,
        posZ: 7.2,
        width: 2.6,
        height: 1.5,
        depth: 2.4,
        color: '#14b8a6'
      }
    }),
    prisma.building.create({
      data: {
        stationId: maitri.id,
        code: 'MAI-BLD-SCAMP',
        name: 'Maitri Summer Camp Annex',
        category: 'Summer camp',
        zone: 'North Ridge',
        description: 'Illustrative seasonal expedition huts supporting peak austral summer scientific teams.',
        status: 'NOMINAL',
        healthScore: 89,
        posX: -2.0,
        posY: 0.7,
        posZ: -6.2,
        width: 4.4,
        height: 1.4,
        depth: 2.4,
        color: '#60a5fa'
      }
    }),
    prisma.building.create({
      data: {
        stationId: maitri.id,
        code: 'MAI-BLD-CONT',
        name: 'Containerized Support Modules',
        category: 'Containerized modules',
        zone: 'East Service Yard',
        description: 'Illustrative ISO containerized power generation, mechanical workshop, and cold-chain storage pods.',
        status: 'NOMINAL',
        healthScore: 96,
        posX: 5.5,
        posY: 0.75,
        posZ: 4.2,
        width: 3.8,
        height: 1.5,
        depth: 2.6,
        color: '#818cf8'
      }
    })
  ]);

  const bharatiBuildings = await Promise.all([
    prisma.building.create({
      data: {
        stationId: bharati.id,
        code: 'BHA-BLD-MAIN',
        name: 'Main Station Aerodynamic Complex',
        category: 'Main station building',
        zone: 'Central Promontory',
        description: 'Illustrative aerodynamic outer-shell structure enclosing modular container units for operations, power plant, and winter living.',
        status: 'NOMINAL',
        healthScore: 97,
        posX: 0,
        posY: 1.5,
        posZ: 0,
        width: 8.2,
        height: 2.6,
        depth: 4.4,
        color: '#38bdf8'
      }
    }),
    prisma.building.create({
      data: {
        stationId: bharati.id,
        code: 'BHA-BLD-LAB',
        name: 'Oceanographic & Geo Labs + Quarters',
        category: 'Laboratory and accommodation zones',
        zone: 'Central Wing B',
        description: 'Illustrative wet/dry research laboratories, cold sample archive, and twin-sharing crew accommodation.',
        status: 'NOMINAL',
        healthScore: 96,
        posX: 6.2,
        posY: 1.3,
        posZ: 0,
        width: 3.6,
        height: 2.2,
        depth: 3.6,
        color: '#22d3ee'
      }
    }),
    prisma.building.create({
      data: {
        stationId: bharati.id,
        code: 'BHA-BLD-FFARM',
        name: 'Bharati Bulk Fuel Farm',
        category: 'Fuel farm',
        zone: 'West Tank Pad',
        description: 'Illustrative double-walled Arctic diesel & aviation turbine fuel reserve farm.',
        status: 'NOMINAL',
        healthScore: 95,
        posX: -7.8,
        posY: 0.9,
        posZ: 3.2,
        width: 4.0,
        height: 1.8,
        depth: 3.2,
        color: '#f59e0b'
      }
    }),
    prisma.building.create({
      data: {
        stationId: bharati.id,
        code: 'BHA-BLD-FSTAT',
        name: 'Fuel Station & Heliport Transfer',
        category: 'Fuel station',
        zone: 'Heliport Apron',
        description: 'Illustrative fuel pumping station serving main generators, snow vehicles, and Bharati Heliport operations.',
        status: 'NOMINAL',
        healthScore: 94,
        posX: -4.8,
        posY: 0.7,
        posZ: 5.5,
        width: 2.4,
        height: 1.4,
        depth: 2.2,
        color: '#fb923c'
      }
    }),
    prisma.building.create({
      data: {
        stationId: bharati.id,
        code: 'BHA-BLD-SEAPUMP',
        name: 'Seawater Pump House & RO Plant',
        category: 'Seawater pump house',
        zone: 'Prydz Bay Shoreline',
        description: 'Illustrative heated coastal seawater intake and Reverse Osmosis (RO) freshwater treatment plant.',
        status: 'NOMINAL',
        healthScore: 93,
        posX: 2.0,
        posY: 0.8,
        posZ: 7.6,
        width: 3.0,
        height: 1.6,
        depth: 2.6,
        color: '#14b8a6'
      }
    }),
    prisma.building.create({
      data: {
        stationId: bharati.id,
        code: 'BHA-BLD-SCAMP',
        name: 'Bharati Summer Camp Modules',
        category: 'Summer camp',
        zone: 'North Terrace',
        description: 'Illustrative modular summer accommodation expanding total station capacity up to ~72 personnel.',
        status: 'NOMINAL',
        healthScore: 92,
        posX: -2.2,
        posY: 0.75,
        posZ: -6.2,
        width: 4.8,
        height: 1.5,
        depth: 2.5,
        color: '#60a5fa'
      }
    }),
    prisma.building.create({
      data: {
        stationId: bharati.id,
        code: 'BHA-BLD-EMERG',
        name: 'Emergency Survival Shelters',
        category: 'Emergency shelters',
        zone: 'East Ridge Safety Zone',
        description: 'Illustrative isolated cold-weather emergency refuge pods with independent thermal and battery backup.',
        status: 'NOMINAL',
        healthScore: 98,
        posX: 6.4,
        posY: 0.65,
        posZ: -5.4,
        width: 2.6,
        height: 1.3,
        depth: 2.2,
        color: '#10b981'
      }
    }),
    prisma.building.create({
      data: {
        stationId: bharati.id,
        code: 'BHA-BLD-SAT',
        name: 'Satellite Earth Station & Container Pods',
        category: 'Satellite/container modules',
        zone: 'West Comms Ridge',
        description: 'Illustrative radome VSAT satellite communications array and scientific instrumentation container pods.',
        status: 'NOMINAL',
        healthScore: 95,
        posX: -6.8,
        posY: 1.0,
        posZ: -4.2,
        width: 3.2,
        height: 2.0,
        depth: 2.8,
        color: '#a78bfa'
      }
    })
  ]);

  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 86400000);

  // 5. Assets across all 9 required categories
  const assetRecords = [
    // Maitri
    {
      assetCode: 'MAI-AST-01',
      stationId: maitri.id,
      buildingId: maitriBuildings[0].id,
      name: 'Maitri Main Stilt Structural Frame',
      category: 'Buildings',
      location: 'Central Plateau',
      status: 'OPERATIONAL',
      healthScore: 91,
      installDate: new Date('1989-03-01'),
      lastInspection: daysAgo(18),
      nextMaintenance: daysFromNow(42),
      assignedTechnician: 'Rohan Deshmukh',
      specsJson: JSON.stringify({ note: 'Illustrative structural monitoring asset' })
    },
    {
      assetCode: 'MAI-GEN-01',
      stationId: maitri.id,
      buildingId: maitriBuildings[6].id,
      name: 'Maitri Primary Diesel Generator #1 (125 kVA)',
      category: 'Generators',
      location: 'Containerized Power Bay',
      status: 'OPERATIONAL',
      healthScore: 94,
      installDate: new Date('2019-11-15'),
      lastInspection: daysAgo(12),
      nextMaintenance: daysFromNow(18),
      assignedTechnician: 'Rohan Deshmukh',
      specsJson: JSON.stringify({ ratedKva: 125, fuel: 'Polar ATF/Diesel', illustrative: true })
    },
    {
      assetCode: 'MAI-FUEL-01',
      stationId: maitri.id,
      buildingId: maitriBuildings[2].id,
      name: 'Maitri Bulk Fuel Transfer Manifold',
      category: 'Fuel equipment',
      location: 'West Utility Pad',
      status: 'OPERATIONAL',
      healthScore: 92,
      installDate: new Date('2018-01-20'),
      lastInspection: daysAgo(25),
      nextMaintenance: daysFromNow(35),
      assignedTechnician: 'Capt. Vikram Rathore',
      specsJson: JSON.stringify({ capacityKl: 180, illustrative: true })
    },
    {
      assetCode: 'MAI-PUMP-01',
      stationId: maitri.id,
      buildingId: maitriBuildings[4].id,
      name: 'Lake Priyadarshini Submersible Intake Pump A',
      category: 'Pumps',
      location: 'South Lakeshore',
      status: 'OPERATIONAL',
      healthScore: 90,
      installDate: new Date('2021-02-10'),
      lastInspection: daysAgo(9),
      nextMaintenance: daysFromNow(21),
      assignedTechnician: 'Rohan Deshmukh',
      specsJson: JSON.stringify({ flowLpm: 140, traceHeated: true, illustrative: true })
    },
    {
      assetCode: 'MAI-HVAC-01',
      stationId: maitri.id,
      buildingId: maitriBuildings[0].id,
      name: 'Central Hydronic Heating & Air Handling Unit',
      category: 'Heating and ventilation',
      location: 'Main Building Core',
      status: 'OPERATIONAL',
      healthScore: 93,
      installDate: new Date('2020-12-05'),
      lastInspection: daysAgo(14),
      nextMaintenance: daysFromNow(45),
      assignedTechnician: 'Rohan Deshmukh',
      specsJson: JSON.stringify({ heatRecoveryPct: 78, illustrative: true })
    },
    {
      assetCode: 'MAI-ELEC-01',
      stationId: maitri.id,
      buildingId: maitriBuildings[0].id,
      name: 'Main Switchgear & UPS Battery Bank',
      category: 'Electrical systems',
      location: 'Main Building Utility Room',
      status: 'OPERATIONAL',
      healthScore: 96,
      installDate: new Date('2022-01-12'),
      lastInspection: daysAgo(7),
      nextMaintenance: daysFromNow(53),
      assignedTechnician: 'Rohan Deshmukh',
      specsJson: JSON.stringify({ voltage: '415V 3-phase', upsKwh: 80, illustrative: true })
    },
    {
      assetCode: 'MAI-LAB-01',
      stationId: maitri.id,
      buildingId: maitriBuildings[1].id,
      name: 'Atmospheric & Geomagnetic Data Rack',
      category: 'Laboratory equipment',
      location: 'Laboratory Wing',
      status: 'OPERATIONAL',
      healthScore: 97,
      installDate: new Date('2023-01-18'),
      lastInspection: daysAgo(20),
      nextMaintenance: daysFromNow(70),
      assignedTechnician: 'Ananya Sen',
      specsJson: JSON.stringify({ rackUnits: 42, illustrative: true })
    },
    {
      assetCode: 'MAI-COMM-01',
      stationId: maitri.id,
      buildingId: maitriBuildings[0].id,
      name: 'Maitri VSAT Satellite Terminal (Ku/C-Band)',
      category: 'Communication equipment',
      location: 'Roof Comms Mast',
      status: 'OPERATIONAL',
      healthScore: 95,
      installDate: new Date('2021-12-01'),
      lastInspection: daysAgo(11),
      nextMaintenance: daysFromNow(49),
      assignedTechnician: 'Meera Nair',
      specsJson: JSON.stringify({ dishM: 2.4, backupLink: 'Iridium Certus', illustrative: true })
    },
    {
      assetCode: 'MAI-VEH-01',
      stationId: maitri.id,
      buildingId: maitriBuildings[3].id,
      name: 'Tracked Snowcat Carrier PB-300 #1',
      category: 'Vehicles and field equipment',
      location: 'West Logistics Apron',
      status: 'WARNING',
      healthScore: 81,
      installDate: new Date('2017-12-10'),
      lastInspection: daysAgo(38),
      nextMaintenance: daysFromNow(3),
      assignedTechnician: 'Capt. Vikram Rathore',
      specsJson: JSON.stringify({ engineHours: 2410, illustrative: true })
    },
    // Bharati
    {
      assetCode: 'BHA-AST-01',
      stationId: bharati.id,
      buildingId: bharatiBuildings[0].id,
      name: 'Bharati Aerodynamic Composite Shell Envelope',
      category: 'Buildings',
      location: 'Central Promontory',
      status: 'OPERATIONAL',
      healthScore: 98,
      installDate: new Date('2012-03-18'),
      lastInspection: daysAgo(15),
      nextMaintenance: daysFromNow(75),
      assignedTechnician: 'Rohan Deshmukh',
      specsJson: JSON.stringify({ containerModules: 134, illustrative: true })
    },
    {
      assetCode: 'BHA-GEN-01',
      stationId: bharati.id,
      buildingId: bharatiBuildings[0].id,
      name: 'Bharati CHP Co-Generation Unit #1 (180 kVA)',
      category: 'Generators',
      location: 'Main Complex Power Bay',
      status: 'OPERATIONAL',
      healthScore: 96,
      installDate: new Date('2021-01-14'),
      lastInspection: daysAgo(10),
      nextMaintenance: daysFromNow(20),
      assignedTechnician: 'Rohan Deshmukh',
      specsJson: JSON.stringify({ ratedKva: 180, wasteHeatRecovery: true, illustrative: true })
    },
    {
      assetCode: 'BHA-FUEL-01',
      stationId: bharati.id,
      buildingId: bharatiBuildings[2].id,
      name: 'Bharati Double-Wall Tank Farm Gauge Array',
      category: 'Fuel equipment',
      location: 'West Tank Pad',
      status: 'OPERATIONAL',
      healthScore: 95,
      installDate: new Date('2020-02-02'),
      lastInspection: daysAgo(16),
      nextMaintenance: daysFromNow(44),
      assignedTechnician: 'Capt. Vikram Rathore',
      specsJson: JSON.stringify({ capacityKl: 260, illustrative: true })
    },
    {
      assetCode: 'BHA-PUMP-01',
      stationId: bharati.id,
      buildingId: bharatiBuildings[4].id,
      name: 'Seawater RO High-Pressure Feed Pump #1',
      category: 'Pumps',
      location: 'Prydz Bay Shoreline',
      status: 'OPERATIONAL',
      healthScore: 93,
      installDate: new Date('2022-03-01'),
      lastInspection: daysAgo(8),
      nextMaintenance: daysFromNow(22),
      assignedTechnician: 'Rohan Deshmukh',
      specsJson: JSON.stringify({ roOutputLph: 650, illustrative: true })
    },
    {
      assetCode: 'BHA-HVAC-01',
      stationId: bharati.id,
      buildingId: bharatiBuildings[0].id,
      name: 'Bharati Thermal Recovery HVAC Array',
      category: 'Heating and ventilation',
      location: 'Main Complex Mechanical Deck',
      status: 'OPERATIONAL',
      healthScore: 95,
      installDate: new Date('2020-11-22'),
      lastInspection: daysAgo(19),
      nextMaintenance: daysFromNow(41),
      assignedTechnician: 'Rohan Deshmukh',
      specsJson: JSON.stringify({ heatRecoveryPct: 84, illustrative: true })
    },
    {
      assetCode: 'BHA-ELEC-01',
      stationId: bharati.id,
      buildingId: bharatiBuildings[0].id,
      name: 'Microgrid Busbar & Lithium ESS Bank',
      category: 'Electrical systems',
      location: 'Main Complex Electrical Room',
      status: 'OPERATIONAL',
      healthScore: 97,
      installDate: new Date('2023-02-11'),
      lastInspection: daysAgo(6),
      nextMaintenance: daysFromNow(54),
      assignedTechnician: 'Rohan Deshmukh',
      specsJson: JSON.stringify({ essKwh: 140, illustrative: true })
    },
    {
      assetCode: 'BHA-LAB-01',
      stationId: bharati.id,
      buildingId: bharatiBuildings[1].id,
      name: 'Marine Biology & Cryo-Archive Freezer Unit',
      category: 'Laboratory equipment',
      location: 'Central Wing B',
      status: 'OPERATIONAL',
      healthScore: 94,
      installDate: new Date('2022-01-30'),
      lastInspection: daysAgo(14),
      nextMaintenance: daysFromNow(30),
      assignedTechnician: 'Ananya Sen',
      specsJson: JSON.stringify({ targetTempC: -80, illustrative: true })
    },
    {
      assetCode: 'BHA-COMM-01',
      stationId: bharati.id,
      buildingId: bharatiBuildings[7].id,
      name: 'Bharati Radome Earth Station Terminal',
      category: 'Communication equipment',
      location: 'West Comms Ridge',
      status: 'OPERATIONAL',
      healthScore: 96,
      installDate: new Date('2021-12-20'),
      lastInspection: daysAgo(13),
      nextMaintenance: daysFromNow(47),
      assignedTechnician: 'Meera Nair',
      specsJson: JSON.stringify({ dishM: 3.0, radomeHeated: true, illustrative: true })
    },
    {
      assetCode: 'BHA-VEH-01',
      stationId: bharati.id,
      buildingId: bharatiBuildings[3].id,
      name: 'PistenBully Polar Logistics Tractor #2',
      category: 'Vehicles and field equipment',
      location: 'Heliport Apron',
      status: 'OPERATIONAL',
      healthScore: 89,
      installDate: new Date('2019-12-05'),
      lastInspection: daysAgo(22),
      nextMaintenance: daysFromNow(14),
      assignedTechnician: 'Capt. Vikram Rathore',
      specsJson: JSON.stringify({ engineHours: 1620, illustrative: true })
    }
  ];

  const assetsMap: Record<string, { id: string; buildingId: string | null }> = {};
  for (const a of assetRecords) {
    const created = await prisma.asset.create({ data: a });
    assetsMap[created.assetCode] = { id: created.id, buildingId: created.buildingId };
  }

  // 6. Sensors (both stations)
  const sensorsSpec = [
    // Maitri Sensors
    { code: 'MAI-SEN-TIND', stationId: maitri.id, buildingId: maitriBuildings[0].id, assetId: assetsMap['MAI-HVAC-01'].id, name: 'Indoor Ambient Temperature', type: 'INDOOR_TEMP', unit: '°C', minThreshold: 14, maxThreshold: 28, warningLow: 17, warningHigh: 25, lastValue: 21.4 },
    { code: 'MAI-SEN-TOUT', stationId: maitri.id, buildingId: maitriBuildings[0].id, assetId: assetsMap['MAI-AST-01'].id, name: 'Outdoor Air Temperature', type: 'OUTDOOR_TEMP', unit: '°C', minThreshold: -45, maxThreshold: 8, warningLow: -35, warningHigh: 4, lastValue: -14.2 },
    { code: 'MAI-SEN-HUM', stationId: maitri.id, buildingId: maitriBuildings[1].id, assetId: assetsMap['MAI-HVAC-01'].id, name: 'Indoor Relative Humidity', type: 'HUMIDITY', unit: '%', minThreshold: 20, maxThreshold: 70, warningLow: 28, warningHigh: 60, lastValue: 38.5 },
    { code: 'MAI-SEN-PRES', stationId: maitri.id, buildingId: maitriBuildings[0].id, assetId: assetsMap['MAI-LAB-01'].id, name: 'Barometric Pressure', type: 'PRESSURE', unit: 'hPa', minThreshold: 930, maxThreshold: 1035, warningLow: 950, warningHigh: 1020, lastValue: 984.6 },
    { code: 'MAI-SEN-WIND', stationId: maitri.id, buildingId: maitriBuildings[5].id, assetId: assetsMap['MAI-COMM-01'].id, name: 'Anemometer Wind Speed', type: 'WIND_SPEED', unit: 'm/s', minThreshold: 0, maxThreshold: 38, warningLow: 0, warningHigh: 25, lastValue: 12.8 },
    { code: 'MAI-SEN-PGEN', stationId: maitri.id, buildingId: maitriBuildings[6].id, assetId: assetsMap['MAI-GEN-01'].id, name: 'Generator Power Output', type: 'POWER_GEN', unit: 'kW', minThreshold: 25, maxThreshold: 120, warningLow: 40, warningHigh: 108, lastValue: 86.4 },
    { code: 'MAI-SEN-PLOD', stationId: maitri.id, buildingId: maitriBuildings[0].id, assetId: assetsMap['MAI-ELEC-01'].id, name: 'Station Electrical Load', type: 'POWER_LOAD', unit: 'kW', minThreshold: 15, maxThreshold: 110, warningLow: 20, warningHigh: 96, lastValue: 68.2 },
    { code: 'MAI-SEN-FUEL', stationId: maitri.id, buildingId: maitriBuildings[2].id, assetId: assetsMap['MAI-FUEL-01'].id, name: 'Fuel Farm Reserve Level', type: 'FUEL_LEVEL', unit: '%', minThreshold: 15, maxThreshold: 100, warningLow: 28, warningHigh: 100, lastValue: 74.5 },
    { code: 'MAI-SEN-WPRS', stationId: maitri.id, buildingId: maitriBuildings[4].id, assetId: assetsMap['MAI-PUMP-01'].id, name: 'Lake Water Supply Pressure', type: 'WATER_PRESSURE', unit: 'bar', minThreshold: 1.8, maxThreshold: 6.0, warningLow: 2.4, warningHigh: 5.2, lastValue: 3.6 },
    // Bharati Sensors
    { code: 'BHA-SEN-TIND', stationId: bharati.id, buildingId: bharatiBuildings[0].id, assetId: assetsMap['BHA-HVAC-01'].id, name: 'Indoor Ambient Temperature', type: 'INDOOR_TEMP', unit: '°C', minThreshold: 15, maxThreshold: 28, warningLow: 18, warningHigh: 25, lastValue: 22.1 },
    { code: 'BHA-SEN-TOUT', stationId: bharati.id, buildingId: bharatiBuildings[0].id, assetId: assetsMap['BHA-AST-01'].id, name: 'Outdoor Air Temperature', type: 'OUTDOOR_TEMP', unit: '°C', minThreshold: -42, maxThreshold: 10, warningLow: -32, warningHigh: 5, lastValue: -11.6 },
    { code: 'BHA-SEN-HUM', stationId: bharati.id, buildingId: bharatiBuildings[1].id, assetId: assetsMap['BHA-HVAC-01'].id, name: 'Indoor Relative Humidity', type: 'HUMIDITY', unit: '%', minThreshold: 22, maxThreshold: 68, warningLow: 30, warningHigh: 58, lastValue: 42.0 },
    { code: 'BHA-SEN-PRES', stationId: bharati.id, buildingId: bharatiBuildings[7].id, assetId: assetsMap['BHA-COMM-01'].id, name: 'Barometric Pressure', type: 'PRESSURE', unit: 'hPa', minThreshold: 935, maxThreshold: 1035, warningLow: 955, warningHigh: 1020, lastValue: 991.2 },
    { code: 'BHA-SEN-WIND', stationId: bharati.id, buildingId: bharatiBuildings[5].id, assetId: assetsMap['BHA-COMM-01'].id, name: 'Anemometer Wind Speed', type: 'WIND_SPEED', unit: 'm/s', minThreshold: 0, maxThreshold: 42, warningLow: 0, warningHigh: 28, lastValue: 14.5 },
    { code: 'BHA-SEN-PGEN', stationId: bharati.id, buildingId: bharatiBuildings[0].id, assetId: assetsMap['BHA-GEN-01'].id, name: 'CHP Generator Power Output', type: 'POWER_GEN', unit: 'kW', minThreshold: 40, maxThreshold: 170, warningLow: 55, warningHigh: 155, lastValue: 124.8 },
    { code: 'BHA-SEN-PLOD', stationId: bharati.id, buildingId: bharatiBuildings[0].id, assetId: assetsMap['BHA-ELEC-01'].id, name: 'Station Electrical Load', type: 'POWER_LOAD', unit: 'kW', minThreshold: 30, maxThreshold: 155, warningLow: 40, warningHigh: 138, lastValue: 102.4 },
    { code: 'BHA-SEN-FUEL', stationId: bharati.id, buildingId: bharatiBuildings[2].id, assetId: assetsMap['BHA-FUEL-01'].id, name: 'Fuel Farm Reserve Level', type: 'FUEL_LEVEL', unit: '%', minThreshold: 15, maxThreshold: 100, warningLow: 28, warningHigh: 100, lastValue: 81.2 },
    { code: 'BHA-SEN-WPRS', stationId: bharati.id, buildingId: bharatiBuildings[4].id, assetId: assetsMap['BHA-PUMP-01'].id, name: 'RO Seawater Feed Pressure', type: 'WATER_PRESSURE', unit: 'bar', minThreshold: 2.0, maxThreshold: 6.5, warningLow: 2.6, warningHigh: 5.5, lastValue: 4.1 }
  ];

  const createdSensors: Record<string, string> = {};
  for (const s of sensorsSpec) {
    const created = await prisma.sensor.create({
      data: {
        sensorCode: s.code,
        stationId: s.stationId,
        buildingId: s.buildingId,
        assetId: s.assetId,
        name: s.name,
        type: s.type,
        unit: s.unit,
        minThreshold: s.minThreshold,
        maxThreshold: s.maxThreshold,
        warningLow: s.warningLow,
        warningHigh: s.warningHigh,
        lastValue: s.lastValue,
        isOnline: true,
        isSimulated: true
      }
    });
    createdSensors[s.code] = created.id;
  }

  // 7. Seed 24 historical records (every 30 mins over last 12 hours) for charts
  for (let i = 23; i >= 0; i--) {
    const ts = new Date(now.getTime() - i * 30 * 60000);
    const wave = Math.sin(i * 0.45);
    const cosWave = Math.cos(i * 0.35);

    // Maitri Energy & Env
    const maiGen = Number((86 + wave * 4.5).toFixed(1));
    const maiLoad = Number((68 + cosWave * 5.2).toFixed(1));
    await prisma.energyRecord.create({
      data: {
        stationId: maitri.id,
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
      }
    });

    await prisma.environmentalRecord.create({
      data: {
        stationId: maitri.id,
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
      }
    });

    // Bharati Energy & Env
    const bhaGen = Number((124.8 + cosWave * 5.5).toFixed(1));
    const bhaLoad = Number((102.4 + wave * 6.0).toFixed(1));
    await prisma.energyRecord.create({
      data: {
        stationId: bharati.id,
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
      }
    });

    await prisma.environmentalRecord.create({
      data: {
        stationId: bharati.id,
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
      }
    });
  }

  // 8. Inventory Items (covering all 7 categories and all 4 warning states)
  const inventoryData = [
    {
      sku: 'MAI-INV-FOOD-01',
      stationId: maitri.id,
      name: 'Dehydrated Expedition Rations (Crate)',
      category: 'Food supplies',
      quantity: 148,
      unit: 'crates',
      minThreshold: 60,
      criticalThreshold: 25,
      dailyConsumption: 1.4,
      expiryDate: daysFromNow(240),
      storageLocation: 'Cold Storage Container C2',
      status: 'NORMAL'
    },
    {
      sku: 'MAI-INV-MED-01',
      stationId: maitri.id,
      name: 'Cold-Weather Trauma & Oxygen Kits',
      category: 'Medical supplies',
      quantity: 11,
      unit: 'kits',
      minThreshold: 12,
      criticalThreshold: 5,
      dailyConsumption: 0.1,
      expiryDate: daysFromNow(160),
      storageLocation: 'Medical Bay Cabinet M1',
      status: 'LOW STOCK'
    },
    {
      sku: 'MAI-INV-FUEL-01',
      stationId: maitri.id,
      name: 'Polar Diesel / ATF Reserve Drums',
      category: 'Fuel reserves',
      quantity: 640,
      unit: 'drums (200L)',
      minThreshold: 220,
      criticalThreshold: 100,
      dailyConsumption: 2.2,
      expiryDate: daysFromNow(500),
      storageLocation: 'West Fuel Farm',
      status: 'NORMAL'
    },
    {
      sku: 'MAI-INV-SPARE-01',
      stationId: maitri.id,
      name: '125 kVA Generator Oil Filter & Belt Kit',
      category: 'Spare parts',
      quantity: 3,
      unit: 'sets',
      minThreshold: 6,
      criticalThreshold: 3,
      dailyConsumption: 0.05,
      expiryDate: null,
      storageLocation: 'Workshop Bay W1',
      status: 'CRITICAL'
    },
    {
      sku: 'MAI-INV-LAB-01',
      stationId: maitri.id,
      name: 'Water Chemistry Reagent Pack',
      category: 'Laboratory consumables',
      quantity: 8,
      unit: 'packs',
      minThreshold: 5,
      criticalThreshold: 2,
      dailyConsumption: 0.15,
      expiryDate: daysAgo(12),
      storageLocation: 'Lab Wing Shelf L3',
      status: 'EXPIRED'
    },
    {
      sku: 'MAI-INV-EQP-01',
      stationId: maitri.id,
      name: 'Extreme Cold Weather Parka & Boot Sets',
      category: 'Equipment',
      quantity: 38,
      unit: 'sets',
      minThreshold: 20,
      criticalThreshold: 10,
      dailyConsumption: 0.05,
      expiryDate: null,
      storageLocation: 'Gear Locker G1',
      status: 'NORMAL'
    },
    {
      sku: 'MAI-INV-PROV-01',
      stationId: maitri.id,
      name: 'HEPA & Thermal Ventilation Filters',
      category: 'General station provisions',
      quantity: 22,
      unit: 'units',
      minThreshold: 16,
      criticalThreshold: 6,
      dailyConsumption: 0.25,
      expiryDate: daysFromNow(360),
      storageLocation: 'Main Corridor Store',
      status: 'NORMAL'
    },
    // Bharati
    {
      sku: 'BHA-INV-FOOD-01',
      stationId: bharati.id,
      name: 'Frozen & Dry Galley Provisions (Pallet)',
      category: 'Food supplies',
      quantity: 210,
      unit: 'pallets',
      minThreshold: 80,
      criticalThreshold: 35,
      dailyConsumption: 2.1,
      expiryDate: daysFromNow(280),
      storageLocation: 'Central Galley Cold Store',
      status: 'NORMAL'
    },
    {
      sku: 'BHA-INV-MED-01',
      stationId: bharati.id,
      name: 'Broad-Spectrum Antibiotic & IV Packs',
      category: 'Medical supplies',
      quantity: 26,
      unit: 'packs',
      minThreshold: 15,
      criticalThreshold: 6,
      dailyConsumption: 0.12,
      expiryDate: daysFromNow(210),
      storageLocation: 'Bharati Infirmary',
      status: 'NORMAL'
    },
    {
      sku: 'BHA-INV-FUEL-01',
      stationId: bharati.id,
      name: 'Polar Bulk Fuel Reserve (Kilolitres)',
      category: 'Fuel reserves',
      quantity: 211,
      unit: 'kL',
      minThreshold: 85,
      criticalThreshold: 40,
      dailyConsumption: 0.65,
      expiryDate: daysFromNow(600),
      storageLocation: 'West Tank Pad',
      status: 'NORMAL'
    },
    {
      sku: 'BHA-INV-SPARE-01',
      stationId: bharati.id,
      name: 'RO Desalination Membrane Cartridges',
      category: 'Spare parts',
      quantity: 5,
      unit: 'cartridges',
      minThreshold: 8,
      criticalThreshold: 3,
      dailyConsumption: 0.08,
      expiryDate: daysFromNow(340),
      storageLocation: 'Seawater Pump House Store',
      status: 'LOW STOCK'
    },
    {
      sku: 'BHA-INV-LAB-01',
      stationId: bharati.id,
      name: 'Cryo Sample Vials & Preservation Buffer',
      category: 'Laboratory consumables',
      quantity: 42,
      unit: 'boxes',
      minThreshold: 15,
      criticalThreshold: 6,
      dailyConsumption: 0.35,
      expiryDate: daysFromNow(310),
      storageLocation: 'Wing B Bio-Lab',
      status: 'NORMAL'
    },
    {
      sku: 'BHA-INV-EQP-01',
      stationId: bharati.id,
      name: 'Portable Avalanche & Crevasse Beacon Kits',
      category: 'Equipment',
      quantity: 18,
      unit: 'kits',
      minThreshold: 12,
      criticalThreshold: 6,
      dailyConsumption: 0.02,
      expiryDate: null,
      storageLocation: 'Field Ops Room',
      status: 'NORMAL'
    },
    {
      sku: 'BHA-INV-PROV-01',
      stationId: bharati.id,
      name: 'Potable Mineral Remineralization Cartridges',
      category: 'General station provisions',
      quantity: 4,
      unit: 'units',
      minThreshold: 10,
      criticalThreshold: 5,
      dailyConsumption: 0.18,
      expiryDate: daysFromNow(190),
      storageLocation: 'RO Plant Bay',
      status: 'CRITICAL'
    }
  ];

  const invMap: Record<string, { id: string; stationId: string }> = {};
  for (const item of inventoryData) {
    const created = await prisma.inventoryItem.create({ data: item });
    invMap[created.sku] = { id: created.id, stationId: created.stationId };
  }

  await prisma.inventoryTransaction.createMany({
    data: [
      {
        itemId: invMap['MAI-INV-SPARE-01'].id,
        stationId: maitri.id,
        type: 'OUT',
        quantity: 2,
        reason: 'Scheduled 500-hr generator oil service',
        performedBy: 'Rohan Deshmukh',
        createdAt: daysAgo(4)
      },
      {
        itemId: invMap['BHA-INV-PROV-01'].id,
        stationId: bharati.id,
        type: 'OUT',
        quantity: 3,
        reason: 'Quarterly RO post-treatment media swap',
        performedBy: 'Rohan Deshmukh',
        createdAt: daysAgo(2)
      }
    ]
  });

  await prisma.resupplyRequest.createMany({
    data: [
      {
        requestCode: 'RES-MAI-2026-01',
        stationId: maitri.id,
        itemId: invMap['MAI-INV-SPARE-01'].id,
        requestedQty: 12,
        priority: 'URGENT',
        status: 'IN_TRANSIT',
        shipmentRef: 'ISE-46-AIRDROP-02',
        eta: daysFromNow(14),
        requestedBy: 'Capt. Vikram Rathore'
      },
      {
        requestCode: 'RES-BHA-2026-01',
        stationId: bharati.id,
        itemId: invMap['BHA-INV-PROV-01'].id,
        requestedQty: 20,
        priority: 'HIGH',
        status: 'APPROVED',
        shipmentRef: 'VSL-POLAR-CARGO-09',
        eta: daysFromNow(26),
        requestedBy: 'Capt. Vikram Rathore'
      }
    ]
  });

  // 9. Maintenance Records & Work Orders
  await prisma.maintenanceRecord.createMany({
    data: [
      {
        assetId: assetsMap['MAI-GEN-01'].id,
        stationId: maitri.id,
        type: 'PREVENTIVE',
        summary: '500-hour lubrication oil and coolant glycol density verification.',
        technician: 'Rohan Deshmukh',
        notes: 'Illustrative demo maintenance entry. All tolerances nominal.',
        performedAt: daysAgo(12)
      },
      {
        assetId: assetsMap['MAI-PUMP-01'].id,
        stationId: maitri.id,
        type: 'INSPECTION',
        summary: 'Trace-heating cable continuity test on Lake Priyadarshini pipeline.',
        technician: 'Rohan Deshmukh',
        notes: 'Line insulation intact at -18°C ambient.',
        performedAt: daysAgo(9)
      },
      {
        assetId: assetsMap['BHA-PUMP-01'].id,
        stationId: bharati.id,
        type: 'CALIBRATION',
        summary: 'RO feed pressure transducer and salinity TDS probe calibration.',
        technician: 'Rohan Deshmukh',
        notes: 'Permeate TDS < 180 ppm.',
        performedAt: daysAgo(8)
      }
    ]
  });

  await prisma.workOrder.createMany({
    data: [
      {
        woCode: 'WO-MAI-101',
        stationId: maitri.id,
        assetId: assetsMap['MAI-VEH-01'].id,
        title: 'Snowcat PB-300 Track Tension & Hydraulic Hose Inspection',
        description: 'Pre-traverse inspection triggered by upcoming maintenance window.',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        assignedTo: 'Capt. Vikram Rathore',
        dueDate: daysFromNow(3)
      },
      {
        woCode: 'WO-BHA-102',
        stationId: bharati.id,
        assetId: assetsMap['BHA-PUMP-01'].id,
        title: 'RO Membrane Flush & Pre-Filter Replacement',
        description: 'Routine 30-day RO seawater intake membrane flush.',
        priority: 'MEDIUM',
        status: 'OPEN',
        assignedTo: 'Rohan Deshmukh',
        dueDate: daysFromNow(10)
      }
    ]
  });

  // 10. Initial rule-derived Alerts (tied to actual inventory/asset state seeded above)
  await prisma.alert.createMany({
    data: [
      {
        alertCode: 'ALT-MAI-INV-01',
        stationId: maitri.id,
        type: 'CRITICAL_INVENTORY',
        severity: 'CRITICAL',
        title: 'Critical Spare Parts Stock: 125 kVA Generator Oil Filter & Belt Kit',
        description: 'Available quantity (3 sets) reached critical threshold (3 sets) at Maitri Workshop Bay W1.',
        currentValue: '3 sets',
        thresholdValue: '<= 3 sets (Critical)',
        recommendedAction: 'Expedite resupply shipment ISE-46-AIRDROP-02 and restrict non-essential generator swaps.',
        status: 'ACTIVE'
      },
      {
        alertCode: 'ALT-MAI-INV-02',
        stationId: maitri.id,
        type: 'CRITICAL_INVENTORY',
        severity: 'WARNING',
        title: 'Expired Lab Consumable: Water Chemistry Reagent Pack',
        description: 'Batch expiry date passed 12 days ago in Lab Wing Shelf L3.',
        currentValue: 'Expired (-12d)',
        thresholdValue: 'Valid shelf life',
        recommendedAction: 'Quarantine expired reagents and draw from sealed backup kit.',
        status: 'ACKNOWLEDGED',
        acknowledgedBy: 'Meera Nair',
        acknowledgedAt: daysAgo(1)
      },
      {
        alertCode: 'ALT-BHA-INV-01',
        stationId: bharati.id,
        type: 'CRITICAL_INVENTORY',
        severity: 'CRITICAL',
        title: 'Critical Stock: Potable Mineral Remineralization Cartridges',
        description: 'Available quantity (4 units) is below critical threshold (5 units) at RO Plant Bay.',
        currentValue: '4 units',
        thresholdValue: '<= 5 units (Critical)',
        recommendedAction: 'Monitor RO output mineralization and prioritize cargo dispatch VSL-POLAR-CARGO-09.',
        status: 'ACTIVE'
      }
    ]
  });

  // 11. Initial Sync Events
  await prisma.syncEvent.createMany({
    data: [
      {
        eventId: 'evt-seed-mai-001',
        stationId: maitri.id,
        source: 'EDGE_GATEWAY',
        entityType: 'TELEMETRY_BATCH',
        payloadJson: JSON.stringify({ records: 24, simulated: true }),
        status: 'SYNCED',
        clientTimestamp: daysAgo(0),
        syncedAt: now
      },
      {
        eventId: 'evt-seed-bha-001',
        stationId: bharati.id,
        source: 'EDGE_GATEWAY',
        entityType: 'TELEMETRY_BATCH',
        payloadJson: JSON.stringify({ records: 24, simulated: true }),
        status: 'SYNCED',
        clientTimestamp: daysAgo(0),
        syncedAt: now
      }
    ]
  });

  // 12. Initial Audit Log
  await prisma.auditLog.create({
    data: {
      userEmail: 'system@polaris-dt',
      role: 'SYSTEM',
      action: 'DATABASE_SEED',
      resource: 'POLARIS-DT',
      details: 'Initialized illustrative station models, simulated telemetry history, and RBAC accounts.'
    }
  });

  console.log('[Seed] POLARIS-DT database initialized successfully.');
}

main()
  .catch((e) => {
    console.error('[Seed] Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
