import React, { useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useBox, useRaycastVehicle, PublicApi } from '@react-three/cannon';
import * as THREE from 'three';
import { Text } from '@react-three/drei';

interface PhysicsTruckProps {
    position: [number, number, number];
    rotation: [number, number, number];
    slogan?: string;
    steeringRef: React.MutableRefObject<number>;
    throttleRef: React.MutableRefObject<number>;
    brakeRef: React.MutableRefObject<number>;
    isNight?: boolean;
    onPositionUpdate?: (position: THREE.Vector3, velocity: THREE.Vector3) => void;
}

// Wheel component
function Wheel({ radius, position, side }: { radius: number; position: [number, number, number]; side: 'left' | 'right' }) {
    return (
        <group position={position}>
            {/* Tire */}
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[radius, radius, 0.4, 16]} />
                <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
            </mesh>
            {/* Rim */}
            <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[radius * 0.6, radius * 0.6, 0.42, 8]} />
                <meshStandardMaterial color="#888" metalness={0.8} roughness={0.2} />
            </mesh>
            {/* Hub */}
            <mesh rotation={[0, 0, Math.PI / 2]} position={[side === 'left' ? -0.22 : 0.22, 0, 0]}>
                <cylinderGeometry args={[0.15, 0.15, 0.1, 6]} />
                <meshStandardMaterial color="#444" metalness={0.9} />
            </mesh>
        </group>
    );
}

// Visual truck body (no physics, just visuals)
function TruckBody({ slogan, isNight }: { slogan?: string; isNight?: boolean }) {
    return (
        <group>
            {/* ========== MAIN CHASSIS ========== */}
            {/* Lower frame */}
            <mesh position={[0, 0.3, 0]} castShadow>
                <boxGeometry args={[2.2, 0.3, 6]} />
                <meshStandardMaterial color="#222" metalness={0.3} roughness={0.8} />
            </mesh>

            {/* Fuel tanks (sides) */}
            <mesh position={[-1.0, 0.5, 0.5]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.25, 0.25, 1.5, 12]} />
                <meshStandardMaterial color="#333" metalness={0.4} />
            </mesh>
            <mesh position={[1.0, 0.5, 0.5]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.25, 0.25, 1.5, 12]} />
                <meshStandardMaterial color="#333" metalness={0.4} />
            </mesh>

            {/* ========== CABIN ========== */}
            {/* Main cabin body */}
            <mesh position={[0, 1.3, -1.8]} castShadow>
                <boxGeometry args={[2.4, 1.8, 2.2]} />
                <meshStandardMaterial color="#cc0000" metalness={0.3} roughness={0.6} />
            </mesh>

            {/* Cabin roof */}
            <mesh position={[0, 2.4, -1.8]} castShadow>
                <boxGeometry args={[2.5, 0.3, 2.3]} />
                <meshStandardMaterial color="#aa0000" metalness={0.2} />
            </mesh>

            {/* Windshield (front - facing -Z) */}
            <mesh position={[0, 1.5, -2.85]} rotation={[0.15, 0, 0]}>
                <planeGeometry args={[2.1, 1.2]} />
                <meshStandardMaterial color="#1a3a5c" metalness={0.9} roughness={0.1} transparent opacity={0.7} />
            </mesh>

            {/* Side windows */}
            <mesh position={[-1.21, 1.5, -1.8]} rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[1.8, 1]} />
                <meshStandardMaterial color="#1a3a5c" metalness={0.9} roughness={0.1} transparent opacity={0.6} />
            </mesh>
            <mesh position={[1.21, 1.5, -1.8]} rotation={[0, -Math.PI / 2, 0]}>
                <planeGeometry args={[1.8, 1]} />
                <meshStandardMaterial color="#1a3a5c" metalness={0.9} roughness={0.1} transparent opacity={0.6} />
            </mesh>

            {/* Front grille */}
            <mesh position={[0, 0.8, -2.95]}>
                <boxGeometry args={[2.2, 0.8, 0.1]} />
                <meshStandardMaterial color="#222" metalness={0.7} roughness={0.3} />
            </mesh>

            {/* Bumper */}
            <mesh position={[0, 0.35, -3.05]} castShadow>
                <boxGeometry args={[2.4, 0.3, 0.2]} />
                <meshStandardMaterial color="#444" metalness={0.6} />
            </mesh>

            {/* Headlights */}
            <mesh position={[-0.8, 0.9, -2.96]}>
                <circleGeometry args={[0.2, 16]} />
                <meshStandardMaterial color="#ffffcc" emissive={isNight ? "#ffff88" : "#333"} emissiveIntensity={isNight ? 2 : 0} />
            </mesh>
            <mesh position={[0.8, 0.9, -2.96]}>
                <circleGeometry args={[0.2, 16]} />
                <meshStandardMaterial color="#ffffcc" emissive={isNight ? "#ffff88" : "#333"} emissiveIntensity={isNight ? 2 : 0} />
            </mesh>

            {/* Spotlights */}
            {isNight && (
                <>
                    <spotLight
                        position={[-0.8, 0.9, -3.0]}
                        target-position={[-0.8, 0.0, -100]}
                        angle={0.4}
                        penumbra={0.3}
                        intensity={50}
                        distance={80}
                        color="#ffffcc"
                        castShadow
                    />
                    <spotLight
                        position={[0.8, 0.9, -3.0]}
                        target-position={[0.8, 0.0, -100]}
                        angle={0.4}
                        penumbra={0.3}
                        intensity={50}
                        distance={80}
                        color="#ffffcc"
                        castShadow
                    />
                </>
            )}

            {/* ========== CARGO CONTAINER ========== */}
            {/* Container body */}
            <mesh position={[0, 1.8, 1.5]} castShadow>
                <boxGeometry args={[2.5, 2.4, 5]} />
                <meshStandardMaterial color="#2255aa" metalness={0.2} roughness={0.7} />
            </mesh>

            {/* Container ridges */}
            {[-1.0, 0, 1.0, 2.0].map((z, i) => (
                <mesh key={i} position={[0, 1.8, z]} castShadow>
                    <boxGeometry args={[2.52, 2.42, 0.08]} />
                    <meshStandardMaterial color="#1a4488" metalness={0.3} />
                </mesh>
            ))}

            {/* Container doors (back) */}
            <mesh position={[-0.6, 1.8, 4.01]}>
                <boxGeometry args={[1.1, 2.2, 0.1]} />
                <meshStandardMaterial color="#1a4488" metalness={0.3} />
            </mesh>
            <mesh position={[0.6, 1.8, 4.01]}>
                <boxGeometry args={[1.1, 2.2, 0.1]} />
                <meshStandardMaterial color="#1a4488" metalness={0.3} />
            </mesh>

            {/* Door handles */}
            <mesh position={[-0.15, 1.8, 4.08]}>
                <boxGeometry args={[0.1, 0.4, 0.05]} />
                <meshStandardMaterial color="#666" metalness={0.8} />
            </mesh>
            <mesh position={[0.15, 1.8, 4.08]}>
                <boxGeometry args={[0.1, 0.4, 0.05]} />
                <meshStandardMaterial color="#666" metalness={0.8} />
            </mesh>

            {/* Tail lights */}
            <mesh position={[-1.15, 1.2, 4.01]}>
                <boxGeometry args={[0.2, 0.4, 0.05]} />
                <meshStandardMaterial color="#ff0000" emissive="#ff0000" emissiveIntensity={0.5} />
            </mesh>
            <mesh position={[1.15, 1.2, 4.01]}>
                <boxGeometry args={[0.2, 0.4, 0.05]} />
                <meshStandardMaterial color="#ff0000" emissive="#ff0000" emissiveIntensity={0.5} />
            </mesh>

            {/* ========== SLOGAN ========== */}
            {slogan && (
                <>
                    <Text
                        position={[1.26, 1.8, 1.5]}
                        rotation={[0, -Math.PI / 2, 0]}
                        fontSize={0.25}
                        color="#ffcc00"
                        anchorX="center"
                        anchorY="middle"
                        outlineWidth={0.02}
                        outlineColor="#000"
                    >
                        {slogan}
                    </Text>
                    <Text
                        position={[-1.26, 1.8, 1.5]}
                        rotation={[0, Math.PI / 2, 0]}
                        fontSize={0.25}
                        color="#ffcc00"
                        anchorX="center"
                        anchorY="middle"
                        outlineWidth={0.02}
                        outlineColor="#000"
                    >
                        {slogan}
                    </Text>
                </>
            )}

            {/* ========== MIRRORS ========== */}
            <group position={[-1.3, 1.7, -2.3]}>
                <mesh>
                    <boxGeometry args={[0.05, 0.2, 0.3]} />
                    <meshStandardMaterial color="#222" />
                </mesh>
                <mesh position={[-0.1, 0, 0]} rotation={[0, 0.2, 0]}>
                    <boxGeometry args={[0.02, 0.15, 0.25]} />
                    <meshStandardMaterial color="#aabbcc" metalness={0.95} roughness={0.05} />
                </mesh>
            </group>
            <group position={[1.3, 1.7, -2.3]}>
                <mesh>
                    <boxGeometry args={[0.05, 0.2, 0.3]} />
                    <meshStandardMaterial color="#222" />
                </mesh>
                <mesh position={[0.1, 0, 0]} rotation={[0, -0.2, 0]}>
                    <boxGeometry args={[0.02, 0.15, 0.25]} />
                    <meshStandardMaterial color="#aabbcc" metalness={0.95} roughness={0.05} />
                </mesh>
            </group>

            {/* ========== EXHAUST PIPES ========== */}
            <mesh position={[-1.1, 0.8, -0.5]} rotation={[0, 0, 0]}>
                <cylinderGeometry args={[0.08, 0.08, 2, 8]} />
                <meshStandardMaterial color="#333" metalness={0.7} />
            </mesh>
            <mesh position={[1.1, 0.8, -0.5]} rotation={[0, 0, 0]}>
                <cylinderGeometry args={[0.08, 0.08, 2, 8]} />
                <meshStandardMaterial color="#333" metalness={0.7} />
            </mesh>
        </group>
    );
}

export function PhysicsTruck({
    position,
    rotation,
    slogan,
    steeringRef,
    throttleRef,
    brakeRef,
    isNight,
    onPositionUpdate
}: PhysicsTruckProps) {
    const wheelRadius = 0.5;
    const wheelWidth = 0.4;
    const chassisHeight = 1.2;
    const chassisWidth = 2.2;
    const chassisLength = 6;
    
    // Chassis physics body
    const [chassisRef, chassisApi] = useBox<THREE.Group>(() => ({
        mass: 1500, // kg
        position: position,
        rotation: rotation,
        args: [chassisWidth, chassisHeight, chassisLength],
        allowSleep: false,
        angularDamping: 0.3,
        linearDamping: 0.1,
    }));

    // Wheel positions relative to chassis
    const wheelPositions: [number, number, number][] = [
        [-1.0, -0.3, -2.0], // Front left
        [1.0, -0.3, -2.0],  // Front right
        [-1.0, -0.3, 1.5],  // Rear left
        [1.0, -0.3, 1.5],   // Rear right
    ];

    // Wheel refs and APIs
    const wheelRefs = [
        useRef<THREE.Group>(null),
        useRef<THREE.Group>(null),
        useRef<THREE.Group>(null),
        useRef<THREE.Group>(null),
    ];

    // Raycast vehicle setup
    const [vehicle, vehicleApi] = useRaycastVehicle(() => ({
        chassisBody: chassisRef,
        wheelInfos: wheelPositions.map((pos, index) => ({
            directionLocal: [0, -1, 0],
            axleLocal: [-1, 0, 0],
            suspensionStiffness: 30,
            suspensionRestLength: 0.4,
            frictionSlip: 2,
            dampingRelaxation: 2.3,
            dampingCompression: 4.4,
            maxSuspensionForce: 100000,
            rollInfluence: 0.01,
            maxSuspensionTravel: 0.3,
            customSlidingRotationalSpeed: -30,
            useCustomSlidingRotationalSpeed: true,
            radius: wheelRadius,
            isFrontWheel: index < 2,
            chassisConnectionPointLocal: pos,
        })),
        wheels: wheelRefs,
        indexForwardAxis: 2,
        indexRightAxis: 0,
        indexUpAxis: 1,
    }));

    // Track position and velocity for callbacks
    const positionVec = useRef(new THREE.Vector3());
    const velocityVec = useRef(new THREE.Vector3());

    useEffect(() => {
        if (chassisApi) {
            chassisApi.position.subscribe((p) => {
                positionVec.current.set(p[0], p[1], p[2]);
            });
            chassisApi.velocity.subscribe((v) => {
                velocityVec.current.set(v[0], v[1], v[2]);
            });
        }
    }, [chassisApi]);

    // Apply vehicle controls
    useFrame(() => {
        if (!vehicleApi) return;

        const steering = steeringRef.current;
        const throttle = throttleRef.current;
        const brake = brakeRef.current;

        // Engine force (increased for heavy truck)
        const engineForce = throttle * 2500;
        
        // Braking force
        const brakeForce = brake * 50;

        // Apply steering to front wheels
        vehicleApi.setSteeringValue(steering * 0.5, 0); // Front left
        vehicleApi.setSteeringValue(steering * 0.5, 1); // Front right

        // Apply engine force to rear wheels (RWD truck)
        vehicleApi.applyEngineForce(engineForce, 2); // Rear left
        vehicleApi.applyEngineForce(engineForce, 3); // Rear right

        // Apply brakes to all wheels
        vehicleApi.setBrake(brakeForce, 0);
        vehicleApi.setBrake(brakeForce, 1);
        vehicleApi.setBrake(brakeForce, 2);
        vehicleApi.setBrake(brakeForce, 3);

        // Callback with position/velocity
        if (onPositionUpdate) {
            onPositionUpdate(positionVec.current, velocityVec.current);
        }
    });

    return (
        <group ref={vehicle as any}>
            {/* Chassis */}
            <group ref={chassisRef}>
                <TruckBody slogan={slogan} isNight={isNight} />
            </group>

            {/* Wheels */}
            {wheelPositions.map((pos, i) => (
                <group key={i} ref={wheelRefs[i]}>
                    <Wheel 
                        radius={wheelRadius} 
                        position={[0, 0, 0]} 
                        side={i % 2 === 0 ? 'left' : 'right'} 
                    />
                </group>
            ))}
        </group>
    );
}

export default PhysicsTruck;
