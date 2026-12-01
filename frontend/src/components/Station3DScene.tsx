import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { Building, StationCode } from '../types';

interface SceneProps {
  stationCode: StationCode;
  buildings: Building[];
  selectedBuildingId: string | null;
  onSelectBuilding: (b: Building) => void;
  windSpeedMs: number;
}

const SnowParticles: React.FC<{ windSpeedMs: number }> = ({ windSpeedMs }) => {
  const pointsRef = useRef<THREE.Points>(null);
  const count = 420;

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 32;
      arr[i * 3 + 1] = Math.random() * 12;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (!pointsRef.current) return;
    const posAttr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const drift = Math.max(1.5, windSpeedMs * 0.28);
    for (let i = 0; i < count; i++) {
      let x = posAttr.getX(i) + delta * drift;
      let y = posAttr.getY(i) - delta * 1.4;
      if (x > 16) x = -16;
      if (y < 0) y = 12;
      posAttr.setXYZ(i, x, y, posAttr.getZ(i));
    }
    posAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial size={0.11} color="#e6f2ff" transparent opacity={0.65} />
    </points>
  );
};

const BuildingMesh: React.FC<{
  building: Building;
  stationCode: StationCode;
  isSelected: boolean;
  onSelect: () => void;
}> = ({ building, stationCode, isSelected, onSelect }) => {
  const statusColor =
    building.status === 'CRITICAL'
      ? '#ef4444'
      : building.status === 'WARNING'
      ? '#f59e0b'
      : building.color || '#38bdf8';

  const isMainMaitri = stationCode === 'MAITRI' && building.category === 'Main station building';
  const isMainBharati = stationCode === 'BHARATI' && building.category === 'Main station building';
  const isFuelFarm = building.category === 'Fuel farm';
  const isSatCom = building.category === 'Satellite/container modules';

  return (
    <group position={[building.posX, building.posY, building.posZ]}>
      {/* Main Building Volume */}
      <mesh
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        {isFuelFarm ? (
          <cylinderGeometry args={[building.width * 0.35, building.width * 0.35, building.height, 20]} />
        ) : (
          <boxGeometry args={[building.width, building.height, building.depth]} />
        )}
        <meshStandardMaterial
          color={statusColor}
          metalness={isMainBharati ? 0.55 : 0.35}
          roughness={0.35}
          emissive={isSelected ? '#22d3ee' : building.status === 'CRITICAL' ? '#991b1b' : '#000000'}
          emissiveIntensity={isSelected ? 0.45 : building.status === 'CRITICAL' ? 0.35 : 0}
        />
      </mesh>

      {/* Steel Stilts for Maitri Main Building */}
      {isMainMaitri &&
        [-2.8, -1.0, 1.0, 2.8].map((sx) =>
          [-1.5, 1.5].map((sz) => (
            <mesh key={`${sx}-${sz}`} position={[sx, -building.height * 0.5 - 0.35, sz]}>
              <cylinderGeometry args={[0.12, 0.14, 0.9, 8]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
            </mesh>
          ))
        )}

      {/* Aerodynamic Roof Ridge for Bharati Main Complex */}
      {isMainBharati && (
        <mesh position={[0, building.height * 0.5 + 0.35, 0]} rotation={[0, 0, 0]}>
          <boxGeometry args={[building.width * 0.92, 0.5, building.depth * 0.78]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.25} />
        </mesh>
      )}

      {/* Radome Sphere on Bharati Satellite Pod */}
      {isSatCom && (
        <mesh position={[0, building.height * 0.5 + 0.65, 0]}>
          <sphereGeometry args={[0.75, 16, 16]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.2} />
        </mesh>
      )}

      {/* Selection Ring */}
      {isSelected && (
        <mesh position={[0, -building.posY + 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(building.width, building.depth) * 0.62, Math.max(building.width, building.depth) * 0.72, 32]} />
          <meshBasicMaterial color="#22d3ee" side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Floating Label */}
      <Html position={[0, building.height * 0.5 + 0.9, 0]} center distanceFactor={22}>
        <button
          type="button"
          onClick={onSelect}
          className={`px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap border shadow ${
            isSelected
              ? 'bg-polar-cyan text-slate-950 border-white font-bold'
              : building.status === 'CRITICAL'
              ? 'bg-red-950/90 text-red-200 border-red-400'
              : building.status === 'WARNING'
              ? 'bg-amber-950/90 text-amber-200 border-amber-400'
              : 'bg-polar-surface/90 text-polar-ice border-polar-border'
          }`}
        >
          {building.name.split('(')[0].trim()}
        </button>
      </Html>
    </group>
  );
};

export const Station3DScene: React.FC<SceneProps> = ({
  stationCode,
  buildings,
  selectedBuildingId,
  onSelectBuilding,
  windSpeedMs
}) => {
  return (
    <div className="w-full h-[500px] rounded-xl overflow-hidden border border-polar-border bg-[#040914] relative">
      <Canvas shadows camera={{ position: [14, 11, 16], fov: 46 }}>
        <color attach="background" args={['#050b16']} />
        <fog attach="fog" args={['#050b16', 24, 52]} />

        <ambientLight intensity={0.65} />
        <hemisphereLight args={['#bae6fd', '#1e293b', 0.6]} />
        <directionalLight position={[12, 18, 10]} intensity={1.3} castShadow />

        {/* Polar Terrain Base */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[42, 42]} />
          <meshStandardMaterial color={stationCode === 'MAITRI' ? '#1e293b' : '#172536'} roughness={0.9} />
        </mesh>

        {/* Snow & Ice Sheet Accent */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-3, 0.02, -4]}>
          <circleGeometry args={[11, 24]} />
          <meshStandardMaterial color="#cbd5e1" opacity={0.18} transparent />
        </mesh>

        {/* Water Feature: Lake Priyadarshini (Maitri) vs Prydz Bay Seawater (Bharati) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2, 0.03, 11.5]}>
          <planeGeometry args={[28, 7]} />
          <meshStandardMaterial
            color={stationCode === 'MAITRI' ? '#0ea5e9' : '#0284c7'}
            metalness={0.5}
            roughness={0.2}
            opacity={0.75}
            transparent
          />
        </mesh>

        {/* Bharati Heliport Pad */}
        {stationCode === 'BHARATI' && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-8.5, 0.04, 7.5]}>
            <circleGeometry args={[2.3, 24]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
        )}

        <gridHelper args={[32, 32, '#1f3354', '#0f1d33']} position={[0, 0.01, 0]} />

        {buildings.map((b) => (
          <BuildingMesh
            key={b.id}
            building={b}
            stationCode={stationCode}
            isSelected={b.id === selectedBuildingId}
            onSelect={() => onSelectBuilding(b)}
          />
        ))}

        <SnowParticles windSpeedMs={windSpeedMs} />

        <OrbitControls
          enableDamping
          dampingFactor={0.08}
          minDistance={7}
          maxDistance={34}
          maxPolarAngle={Math.PI / 2 - 0.06}
        />
      </Canvas>

      <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-polar-surface/90 border border-polar-border text-[11px] text-polar-frost">
        Drag to orbit • Scroll to zoom • Click any building to inspect
      </div>
    </div>
  );
};
