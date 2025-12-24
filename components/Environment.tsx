import React, { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Sky, Stars, Cloud } from '@react-three/drei';
import * as THREE from 'three';
import { createRng, hash32 } from '../utils/rng';

interface EnvironmentProps {
    isNight: boolean;
    worldSeed: number;
}

const MovingGround = ({ isNight, worldSeed }: { isNight: boolean; worldSeed: number }) => {
    const groupRef = useRef<THREE.Group>(null);
    const { camera } = useThree();

    // Procedural placement of distant mountains only
    const scenery = useMemo(() => {
        const items = [];
        // Mountains
        for (let i = 0; i < 30; i++) {
            const rng = createRng(hash32(worldSeed >>> 0, 0x4D544E00 + i));
            const angle = (i / 30) * Math.PI * 2;
            const dist = 600 + rng.float() * 200;
            items.push({
                position: [Math.cos(angle) * dist, 50, Math.sin(angle) * dist] as [number, number, number],
                scale: [100 + rng.float() * 200, 100 + rng.float() * 150, 100] as [number, number, number]
            });
        }
        return items;
    }, [worldSeed]);

    useFrame(() => {
        if (groupRef.current) {
            groupRef.current.position.z = camera.position.z;
        }
    });

    return (
        <group ref={groupRef}>
            {/* Main Ground - Green grass base */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
                <planeGeometry args={[2000, 2000]} />
                <meshStandardMaterial color={isNight ? "#0a150a" : "#4a7c3a"} roughness={0.9} />
            </mesh>

            {/* Distant Vegetation Patches - REMOVED to fix Z-fighting */}

            {scenery.map((item, i) => (
                <mesh key={i} position={item.position}>
                    <coneGeometry args={[item.scale[0], item.scale[1], 5]} />
                    <meshStandardMaterial color={isNight ? "#020205" : "#8b7e66"} />
                </mesh>
            ))}

            {/* Main Directional Light - Sun */}
            <directionalLight
                position={[80, 120, 60]}
                intensity={isNight ? 0.15 : 1.8}
                castShadow
                shadow-mapSize={[2048, 2048]}
                shadow-camera-left={-150}
                shadow-camera-right={150}
                shadow-camera-top={150}
                shadow-camera-bottom={-150}
                shadow-bias={-0.001}
                color={isNight ? "#8899bb" : "#fffaf0"}
            />
            
            {/* Secondary fill light - softer, from opposite direction */}
            <directionalLight
                position={[-50, 80, -40]}
                intensity={isNight ? 0.05 : 0.4}
                color={isNight ? "#445566" : "#e0f0ff"}
            />
        </group>
    )
}

export const Environment: React.FC<EnvironmentProps> = ({ isNight, worldSeed }) => {
    return (
        <>
            {/* Fog to hide distant empty areas - adjusted for better visibility */}
            <fog attach="fog" args={[isNight ? '#0a1020' : '#d4e5f7', 120, 400]} />

            <Sky
                distance={450000}
                sunPosition={isNight ? [0, -10, -100] : [100, 50, 60]}
                inclination={0}
                azimuth={0.25}
                turbidity={8}
                rayleigh={isNight ? 0.1 : 1.5}
                mieCoefficient={0.003}
                mieDirectionalG={0.7}
            />

            {isNight && <Stars radius={100} depth={50} count={3000} factor={4} saturation={0} fade speed={1} />}
            {!isNight && (
                <>
                    <Cloud opacity={0.4} speed={0.3} bounds={[120, 15, 120]} segments={25} position={[0, 50, -150]} />
                    <Cloud opacity={0.3} speed={0.2} bounds={[80, 10, 80]} segments={15} position={[100, 60, -100]} />
                </>
            )}

            {/* Ambient Light - overall scene illumination */}
            <ambientLight intensity={isNight ? 0.15 : 0.55} color={isNight ? "#334455" : "#ffffff"} />
            
            {/* Hemisphere Light - sky/ground color gradient */}
            <hemisphereLight 
                args={[
                    isNight ? "#223344" : "#87ceeb", // sky color
                    isNight ? "#111122" : "#3a5a3a", // ground color
                    isNight ? 0.2 : 0.5
                ]} 
            />

            <MovingGround isNight={isNight} worldSeed={worldSeed} />
        </>
    );
};
