import React, { useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, Html, PerspectiveCamera, Sky } from '@react-three/drei';
import * as THREE from 'three';
import { Truck } from './Truck';
import { PoliceCarModel, CharacterModel } from './GameModels';

interface PoliceStationSceneProps {
    onResumeHighway: () => void;
    isNight: boolean;
}

// Lighting config based on time of day
const getLightingConfig = (isNight: boolean) => ({
    ambientIntensity: isNight ? 0.3 : 0.8,
    directionalIntensity: isNight ? 0.6 : 1.5,
    directionalColor: isNight ? "#4488ff" : "#ffffff",
    skyEnabled: !isNight
});

export const PoliceStationScene: React.FC<PoliceStationSceneProps> = ({ onResumeHighway, isNight }) => {
    const [sceneMode, setSceneMode] = useState<'WALKING' | 'DRIVING'>('DRIVING');
    const [showEnterButton, setShowEnterButton] = useState(false);
    const [showExitButton, setShowExitButton] = useState(false);
    const [isInParkingSpot, setIsInParkingSpot] = useState(false);

    // Refs for physics/movement
    const truckRef = useRef<THREE.Group>(null);
    const playerRef = useRef<THREE.Group>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera>(null);

    // Define 3 parking spot positions
    const parkingSpots = useRef([
        { x: -15, z: 20, width: 6, depth: 10 },
        { x: -15, z: 35, width: 6, depth: 10 },
        { x: -15, z: 50, width: 6, depth: 10 }
    ]);

    // State for movement
    const playerPos = useRef(new THREE.Vector3(30, 0, 30)); // Spawn near station door
    const truckPos = useRef(new THREE.Vector3(-15, 0, 20)); // Truck parked at first spot
    const velocity = useRef(new THREE.Vector3(0, 0, 0));
    const steering = useRef(0);
    const speed = useRef(0);

    // Input handling
    const keys = useRef<{ [key: string]: boolean }>({});

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = true; };
        const handleKeyUp = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, []);

    const handleEnterVehicle = () => {
        setSceneMode('DRIVING');
        setShowEnterButton(false);
    };

    const handleExitVehicle = () => {
        setSceneMode('WALKING');
        setShowExitButton(false);
        // Spawn player next to truck
        playerPos.current.copy(truckPos.current).add(new THREE.Vector3(5, 0, 0));
    };

    useFrame((state, delta) => {
        const dt = Math.min(delta, 0.05);
        const fwd = (keys.current['w'] || keys.current['arrowup']) ? 1 : 0;
        const back = (keys.current['s'] || keys.current['arrowdown']) ? 1 : 0;
        const left = (keys.current['a'] || keys.current['arrowleft']) ? 1 : 0;
        const right = (keys.current['d'] || keys.current['arrowright']) ? 1 : 0;

        if (sceneMode === 'WALKING') {
            // Walking Logic
            const moveSpeed = 8;
            if (fwd) playerPos.current.z -= moveSpeed * dt;
            if (back) playerPos.current.z += moveSpeed * dt;
            if (left) playerPos.current.x -= moveSpeed * dt;
            if (right) playerPos.current.x += moveSpeed * dt;

            // Clamp player position within compound
            playerPos.current.x = Math.max(-40, Math.min(40, playerPos.current.x));
            playerPos.current.z = Math.max(-10, Math.min(60, playerPos.current.z));

            // Update Player Model
            if (playerRef.current) {
                playerRef.current.position.copy(playerPos.current);
                if (fwd || back || left || right) {
                    const angle = Math.atan2(left - right, fwd - back);
                    playerRef.current.rotation.y = angle + Math.PI; // Face camera roughly
                }
            }

            // Camera Follow Player (positioned behind and above player looking forward)
            if (cameraRef.current) {
                const targetPos = playerPos.current.clone().add(new THREE.Vector3(0, 10, 15));
                cameraRef.current.position.lerp(targetPos, dt * 5);
                cameraRef.current.lookAt(playerPos.current.clone().add(new THREE.Vector3(0, 1, 0)));
            }

            // Check distance to truck
            const dist = playerPos.current.distanceTo(truckPos.current);
            if (dist < 5) {
                if (!showEnterButton) setShowEnterButton(true);
            } else {
                if (showEnterButton) setShowEnterButton(false);
            }

        } else {
            // Driving Logic
            const accel = (fwd - back) * 20;
            speed.current += accel * dt;
            speed.current *= 0.95; // Friction

            const steerInput = left - right;
            steering.current = THREE.MathUtils.lerp(steering.current, steerInput * 0.5, dt * 3);

            // Move Truck (forward direction is -Z)
            truckRef.current!.rotation.y += steering.current * speed.current * dt * 0.1;
            const forward = new THREE.Vector3(0, 0, -1).applyEuler(truckRef.current!.rotation);
            truckPos.current.add(forward.multiplyScalar(speed.current * dt));

            // Sync ref position
            truckRef.current!.position.copy(truckPos.current);

            // Camera Follow Truck (positioned behind truck looking forward in -Z direction)
            if (cameraRef.current) {
                const offset = new THREE.Vector3(0, 8, 12).applyEuler(truckRef.current!.rotation);
                const targetPos = truckPos.current.clone().add(offset);
                cameraRef.current.position.lerp(targetPos, dt * 5);
                cameraRef.current.lookAt(truckPos.current.clone().add(new THREE.Vector3(0, 2, 0)));
            }

            // Check if truck is in any parking spot
            let inParkingSpot = false;
            for (const spot of parkingSpots.current) {
                const dx = Math.abs(truckPos.current.x - spot.x);
                const dz = Math.abs(truckPos.current.z - spot.z);
                if (dx < spot.width / 2 && dz < spot.depth / 2) {
                    inParkingSpot = true;
                    break;
                }
            }

            // Show exit button only if in parking spot and stopped
            const isStopped = Math.abs(speed.current) < 0.5;
            if (inParkingSpot && isStopped) {
                if (!showExitButton) setShowExitButton(true);
                if (!isInParkingSpot) setIsInParkingSpot(true);
            } else {
                if (showExitButton) setShowExitButton(false);
                if (isInParkingSpot) setIsInParkingSpot(false);
            }

            // Exit Logic (Gate at Z > 80)
            if (truckPos.current.z > 80) {
                onResumeHighway();
            }
        }
    });

    const lighting = getLightingConfig(isNight);

    return (
        <group>
            <PerspectiveCamera ref={cameraRef} makeDefault position={[30, 10, 45]} fov={60} />

            {/* Time-Aware Lighting */}
            <ambientLight intensity={lighting.ambientIntensity} color={isNight ? "#4488ff" : "#ffffff"} />
            <directionalLight position={[50, 100, 50]} intensity={lighting.directionalIntensity} color={lighting.directionalColor} castShadow />
            {lighting.skyEnabled && <Sky sunPosition={[100, 20, 100]} />}
            {isNight && (
                <>
                    <pointLight position={[30, 15, -40]} intensity={1} color="#ffff99" distance={80} castShadow />
                    <pointLight position={[-30, 12, 50]} intensity={0.8} color="#ffff99" distance={60} castShadow />
                </>
            )}

            {/* Ground (Asphalt) */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
                <planeGeometry args={[100, 150]} />
                <meshStandardMaterial color="#222" />
            </mesh>

            {/* Road Markings */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
                <planeGeometry args={[2, 150]} />
                <meshBasicMaterial color="yellow" />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[20, 0.01, 0]}>
                <planeGeometry args={[0.5, 150]} />
                <meshBasicMaterial color="white" />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-20, 0.01, 0]}>
                <planeGeometry args={[0.5, 150]} />
                <meshBasicMaterial color="white" />
            </mesh>

            {/* Watchtower */}
            <group position={[45, 0, 70]}>
                <mesh position={[0, 10, 0]}>
                    <cylinderGeometry args={[2, 3, 20]} />
                    <meshStandardMaterial color="#444" />
                </mesh>
                <mesh position={[0, 20, 0]}>
                    <cylinderGeometry args={[4, 4, 3]} />
                    <meshStandardMaterial color="#222" />
                </mesh>
                <mesh position={[0, 22, 0]}>
                    <coneGeometry args={[5, 3, 4]} />
                    <meshStandardMaterial color="#111" />
                </mesh>
                <pointLight position={[0, 20, 2]} intensity={2} color="red" distance={50} />
            </group>

            {/* Walls */}
            <mesh position={[-50, 5, 0]}>
                <boxGeometry args={[2, 10, 150]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            <mesh position={[50, 5, 0]}>
                <boxGeometry args={[2, 10, 150]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            <mesh position={[0, 5, -75]}>
                <boxGeometry args={[100, 10, 2]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            {/* Front Wall with Gate Gap */}
            <mesh position={[-35, 5, 75]}>
                <boxGeometry args={[30, 10, 2]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            <mesh position={[35, 5, 75]}>
                <boxGeometry args={[30, 10, 2]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            {/* Gate Text */}
            <Text position={[0, 12, 75]} fontSize={3} color="yellow">EXIT GATE</Text>

            {/* Police Station Building */}
            <group position={[30, 0, -40]}>
                <mesh position={[0, 10, 0]} castShadow>
                    <boxGeometry args={[40, 20, 30]} />
                    <meshStandardMaterial color="#003366" />
                </mesh>
                <Text position={[0, 15, 16]} fontSize={3} color="white">POLICE STATION</Text>
                <mesh position={[0, 2, 16]}>
                    <boxGeometry args={[10, 4, 1]} />
                    <meshStandardMaterial color="#111" />
                </mesh>
            </group>

            {/* Parked Police Cars */}
            <group position={[-20, 0, -20]}>
                <PoliceCarModel rotation={[0, Math.PI / 4, 0]} />
            </group>
            <group position={[-30, 0, -10]}>
                <PoliceCarModel rotation={[0, Math.PI / 4, 0]} />
            </group>
            <group position={[-25, 0, 10]}>
                <PoliceCarModel rotation={[0, -Math.PI / 4, 0]} />
            </group>
            <group position={[-35, 0, 20]}>
                <PoliceCarModel rotation={[0, -Math.PI / 4, 0]} />
            </group>

            {/* Parking Spot Markers - Visual Indicators */}
            {parkingSpots.current.map((spot, i) => (
                <group key={i} position={[spot.x, 0.02, spot.z]}>
                    {/* Ground marking (white rectangle) */}
                    <mesh rotation={[-Math.PI / 2, 0, 0]}>
                        <planeGeometry args={[spot.width, spot.depth]} />
                        <meshBasicMaterial color="#ffffff" opacity={0.3} transparent />
                    </mesh>
                    {/* Yellow border (simplified) */}
                    <mesh rotation={[-Math.PI / 2, Math.PI/4, 0]} position={[0, 0.01, 0]}>
                        <ringGeometry args={[Math.min(spot.width, spot.depth)/2 - 0.2, Math.min(spot.width, spot.depth)/2, 4]} />
                        <meshBasicMaterial color="yellow" />
                    </mesh>
                    {/* Parking Text */}
                    <Html position={[0, 2, 0]} center distanceFactor={15} transform rotation={[-Math.PI/2, 0, 0]}>
                         <div className="text-yellow-500 font-bold text-xl opacity-50" style={{ transform: 'rotate(90deg)' }}>PARKING</div>
                    </Html>
                    {/* Parking number */}
                    <Text position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2} color="yellow">
                        {i + 1}
                    </Text>

                    {/* Highlighter */}
                    <mesh position={[0, 2, 0]}>
                        <cylinderGeometry args={[2.5, 2.5, 0.5, 32]} />
                        <meshBasicMaterial color="#00ff00" transparent opacity={0.3} />
                    </mesh>
                    <mesh position={[0, 2.5, 0]}>
                        <ringGeometry args={[2, 2.5, 32]} />
                        <meshBasicMaterial color="#00ff00" side={THREE.DoubleSide} />
                    </mesh>
                    <Html position={[0, 4, 0]} center distanceFactor={20}>
                        <div className="text-green-400 font-bold bg-black/50 px-2 rounded whitespace-nowrap animate-pulse">
                            PARK HERE
                        </div>
                    </Html>
                </group>
            ))}

            {/* Player Truck */}
            <group ref={truckRef} position={[0, 0, 0]}>
                <Truck
                    position={[0, 0, 0]}
                    rotation={[0, 0, 0]}
                    slogan="Released on Bail"
                    steeringRef={{ current: steering.current }}
                    speedRef={{ current: speed.current * 3.6 }}
                    isBraking={false}
                    isNight={isNight}
                    isHorn={false}
                    cargoSway={0}
                />
            </group>

            {/* Player Character (Walking Mode) */}
            {sceneMode === 'WALKING' && (
                <group ref={playerRef} position={[30, 0, 30]}>
                    <CharacterModel
                        position={new THREE.Vector3(0, 0, 0)}
                        isWalking={keys.current['w'] || keys.current['s'] || keys.current['a'] || keys.current['d']}
                        color="orange"
                    />
                </group>
            )}

            {/* UI Overlay */}
            {showEnterButton && sceneMode === 'WALKING' && (
                <Html fullscreen style={{ pointerEvents: 'auto', zIndex: 100 }}>
                    <div className="w-full h-full flex items-center justify-center">
                        <button
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded border-2 border-white shadow-lg animate-bounce pointer-events-auto"
                            onClick={handleEnterVehicle}
                        >
                            ENTER TRUCK
                        </button>
                    </div>
                </Html>
            )}

            {showExitButton && sceneMode === 'DRIVING' && (
                <Html fullscreen style={{ pointerEvents: 'auto', zIndex: 100 }}>
                    <div className="w-full h-full flex items-center justify-center">
                        <button
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded border-2 border-white shadow-lg animate-bounce pointer-events-auto"
                            onClick={handleExitVehicle}
                        >
                            EXIT VEHICLE
                        </button>
                    </div>
                </Html>
            )}

            {sceneMode === 'DRIVING' && !showExitButton && (
                <Html position={[0, 5, 0]} center>
                    <div className="bg-black/50 p-2 text-white font-bold animate-pulse">
                        {isInParkingSpot ? 'STOP COMPLETELY TO EXIT' : 'PARK IN A MARKED SPOT'}
                    </div>
                </Html>
            )}
        </group>
    );
};
