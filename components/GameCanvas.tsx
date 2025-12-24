import React, { useState, useRef, useEffect, Suspense, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
// ... (other imports same)
import { PerspectiveCamera, Html, useProgress } from '@react-three/drei';
import * as THREE from 'three';
import { Truck } from './Truck';
import { Road } from './Road';
import { Environment } from './Environment';
import { TrafficVehicle, RoadSegmentData, PlayerBuffs, M1_LANDMARKS, VehicleType } from '../types';
import { playTruckHorn, stopTruckHorn, initVehicleSound, updateVehicleAudio } from '../services/audioService';
import { PoliceStationScene } from './PoliceStationScene';
import { CharacterModel, PoliceCarModel } from './GameModels';
import { seededRandom } from '../utils/random';
import { createRng, hash32 } from '../utils/rng';


interface GameCanvasProps {
    slogan: string;
    isNight: boolean;
    worldSeed?: number;
    onSpeedUpdate: (speed: number) => void;
    onStatsUpdate: (nearMisses: number) => void;
    isHornTriggered: boolean;
    aiBillboards: string[];
    onFuelUpdate: (fuel: number) => void;
    onDistUpdate: (dist: number) => void;
    isPaused: boolean;
    onBlackPointsUpdate: (points: number) => void;
    headlightsOn?: boolean;
    cockpitView?: boolean;
    onChallan?: (speed: number, distance: number) => void;
}

type DebugSnapshot = {
    seed: number;
    mode: string;
    truckX: number;
    truckZ: number;
    speedKmh: number;
    fuelPct: number;
    segments: number;
    maxGenZ: number;
    serviceZStart: number;
    serviceZEnd: number;
    lastStationDist: number;
    lastRiverDist: number;
    policeActive: boolean;
    canExitVehicle: boolean;
};

const Loader = () => {
    const { progress } = useProgress();
    return <Html center><div className="text-white font-bold text-xl">{progress.toFixed(0)}% LOADED</div></Html>;
};

const TrafficMesh: React.FC<{ type: VehicleType, color: string, isNight: boolean }> = ({ type, color, isNight }) => {
    const width = (type === 'motorcycle') ? 0.5 : (type === 'rickshaw') ? 1.5 : 2.5;
    const length = (type === 'bus') ? 12 : (type === 'truck') ? 10 : 4.5;
    const height = (type === 'bus' || type === 'truck') ? 3.5 : 1.5;

    return (
        <mesh castShadow receiveShadow>
            <boxGeometry args={[width, height, length]} />
            <meshStandardMaterial color={color} roughness={0.3} metalness={0.7} />
            {isNight && (
                <>
                    {/* Tail lights at back (+Z) */}
                    <mesh position={[width / 3, 0, length / 2 + 0.1]}>
                        <boxGeometry args={[0.2, 0.2, 0.1]} />
                        <meshBasicMaterial color="red" />
                    </mesh>
                    <mesh position={[-width / 3, 0, length / 2 + 0.1]}>
                        <boxGeometry args={[0.2, 0.2, 0.1]} />
                        <meshBasicMaterial color="red" />
                    </mesh>
                    {/* Headlights at front (-Z) */}
                    <mesh position={[width / 3, 0, -length / 2 - 0.1]}>
                        <boxGeometry args={[0.2, 0.2, 0.1]} />
                        <meshBasicMaterial color="#ffffcc" />
                    </mesh>
                    <mesh position={[-width / 3, 0, -length / 2 - 0.1]}>
                        <boxGeometry args={[0.2, 0.2, 0.1]} />
                        <meshBasicMaterial color="#ffffcc" />
                    </mesh>
                </>
            )}
        </mesh>
    );
};


// figure out what this code is
const ShopUI: React.FC<{ onClose: () => void, onBuyBuff: (type: keyof PlayerBuffs) => void }> = ({ onClose, onBuyBuff }) => {
    return (
        <Html center>
            <div className="bg-gray-900 p-6 rounded-xl border-2 border-yellow-500 shadow-2xl w-80 animate-in zoom-in duration-200">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-black text-yellow-500 italic uppercase">Service Shop</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white">✕</button>
                </div>
                <div className="space-y-3">
                    <button onClick={() => onBuyBuff('speedBoost')} className="w-full bg-gray-800 hover:bg-gray-700 p-3 rounded border border-gray-600 text-left group transition-colors">
                        <div className="text-sm font-bold text-white group-hover:text-yellow-400">Turbo Charger</div>
                        <div className="text-xs text-gray-400">Increase top speed by 15%</div>
                    </button>
                    <button onClick={() => onBuyBuff('handlingBoost')} className="w-full bg-gray-800 hover:bg-gray-700 p-3 rounded border border-gray-600 text-left group transition-colors">
                        <div className="text-sm font-bold text-white group-hover:text-yellow-400">Sport Tires</div>
                        <div className="text-xs text-gray-400">Improve steering response</div>
                    </button>
                    <button onClick={() => onBuyBuff('fuelEfficiency')} className="w-full bg-gray-800 hover:bg-gray-700 p-3 rounded border border-gray-600 text-left group transition-colors">
                        <div className="text-sm font-bold text-white group-hover:text-yellow-400">Eco Tuner</div>
                        <div className="text-xs text-gray-400">Reduce fuel consumption</div>
                    </button>
                </div>
            </div>
        </Html>
    );
};

const NotificationUI: React.FC<{ message: string }> = ({ message }) => {
    return (
        <Html fullscreen style={{ pointerEvents: 'none', zIndex: 100 }}>
            <div className="w-full h-full flex justify-center pt-20">
                <div className="bg-black/70 backdrop-blur-md px-6 py-3 rounded-full border border-white/20 shadow-xl animate-in fade-in slide-in-from-bottom-4 duration-300 h-fit">
                    <span className="text-white font-bold tracking-wider text-sm whitespace-nowrap">{message}</span>
                </div>
            </div>
        </Html>
    );
};

type GameLoopProps = GameCanvasProps & {
    showDebug: boolean;
    onDebugSnapshot?: (snap: DebugSnapshot) => void;
};

const GameLoop: React.FC<GameLoopProps> = ({ slogan, isNight, worldSeed = 1, onSpeedUpdate, onStatsUpdate, isHornTriggered, aiBillboards, onFuelUpdate, onDistUpdate, isPaused, onBlackPointsUpdate, headlightsOn = false, cockpitView = false, onChallan, showDebug, onDebugSnapshot }) => {
    // Phase 0: Stable world seed for deterministic procedural generation.
    // We intentionally freeze it for the lifetime of the component.
    const worldSeedRef = useRef<number>(Math.floor(Number.isFinite(worldSeed) ? worldSeed : 1));

    const [roadSegments, setRoadSegments] = useState<RoadSegmentData[]>(
        Array.from({ length: 15 }, (_, i) => ({ offset: -i * 200, type: 'HIGHWAY' }))
    );

    const [buffs, setBuffs] = useState<PlayerBuffs>({ fuelEfficiency: false, handlingBoost: false, speedBoost: false });
    const [showShop, setShowShop] = useState(false);
    const [notification, setNotification] = useState<string | null>(null);
    const [isRefueling, setIsRefueling] = useState(false);
    const [displayDist, setDisplayDist] = useState(0);

    // New Gameplay State
    const [gear, setGear] = useState(1);
    const [policeActive, setPoliceActive] = useState(false);
    const [challanMsg, setChallanMsg] = useState<string | null>(null);

    const [showFlash, setShowFlash] = useState(false);
    const [canExitVehicle, setCanExitVehicle] = useState(false);
    // canExitInServiceArea removed - redundant
    const [showEnterButton, setShowEnterButton] = useState(false);
    const policeStopPosition = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0)); // Store where truck was caught
    const [showBribeUI, setShowBribeUI] = useState(false);
    const [showExitButton, setShowExitButton] = useState(false);
    const [isInParkingSpot, setIsInParkingSpot] = useState(false);

    // Prevent immediate re-triggering after an escape (fixes police “blinking” but never ending)
    const policeCooldownUntilMs = useRef(0);

    // Mirror state into refs for keyboard-triggered actions (avoids stale closures)
    const canExitVehicleRef = useRef(false);
    const showEnterButtonRef = useRef(false);
    const showExitButtonRef = useRef(false);

    // Matches ServiceArea placement in Road.tsx (width/2 + 120 = 15 + 120 = 135)
    // Service area is on the RIGHT side of the highway (positive X)
    const SERVICE_AREA_CENTER_X = 135;

    // Refs for physics
    const truckRef = useRef<THREE.Group>(null);

    const maxGeneratedOffset = useRef(-2800);
    const trafficData = useRef<TrafficVehicle[]>([]);
    const trafficGroupRef = useRef<THREE.Group>(null);
    const initializedTraffic = useRef(false);

    const truckPos = useRef(new THREE.Vector3(0, 0, 0));
    const velocity = useRef(new THREE.Vector3(0, 0, 0));
    const steering = useRef(0);
    const currentThrottle = useRef(0);
    const currentBrake = useRef(0);

    const fuel = useRef(100);
    const totalDistance = useRef(0);
    const lastStationDist = useRef(0);
    const lastRiverDist = useRef(-5000); // Start with -5000 so first river can appear after 4-8km

    const mode = useRef<'HIGHWAY' | 'SERVICE_AREA' | 'ON_FOOT' | 'POLICE_STATION'>('HIGHWAY');
    const exitedFrom = useRef<'HIGHWAY' | 'SERVICE_AREA'>('HIGHWAY'); // Track where player exited from
    const serviceAreaBounds = useRef({ zStart: 0, zEnd: 0 });
    const playerPos = useRef(new THREE.Vector3(0, 0, 0)); // For ON_FOOT mode

    // Service Center Parking Spot Definitions
    // Truck parking is at [-35, 0, 40] relative to ServiceArea center
    // ServiceArea center is at SERVICE_AREA_CENTER_X = 135
    // Z coordinates are relative to service area Z position (zStart - 100)
    const serviceParkingSpots = useRef([
        { x: SERVICE_AREA_CENTER_X - 35, z: 40 - 15, width: 12, depth: 8 },
        { x: SERVICE_AREA_CENTER_X - 35, z: 40, width: 12, depth: 8 },
        { x: SERVICE_AREA_CENTER_X - 35, z: 40 + 15, width: 12, depth: 8 }
    ]);

    const keys = useRef<{ [key: string]: boolean }>({});
    const cameraRef = useRef<THREE.PerspectiveCamera>(null);
    const playerRef = useRef<THREE.Group>(null);
    const frameCount = useRef(0);
    const hornStartTime = useRef<number | null>(null);
    const lastShiftTime = useRef(0);
    const lastChallanTime = useRef(0);
    const blackPointsRef = useRef(0);

    useEffect(() => {
        canExitVehicleRef.current = canExitVehicle;
    }, [canExitVehicle]);

    useEffect(() => {
        showEnterButtonRef.current = showEnterButton;
    }, [showEnterButton]);

    useEffect(() => {
        showExitButtonRef.current = showExitButton;
    }, [showExitButton]);

    // Deterministic traffic init (salted by worldSeed)
    useEffect(() => {
        if (initializedTraffic.current) return;

        const ws = worldSeedRef.current;
        const tempTraffic: TrafficVehicle[] = [];
        const lanes = [-8, -4, 4, 8];
        function pick<T>(arr: T[], r: number): T {
            return arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
        }

        for (let i = 0; i < 25; i++) {
            const r0 = seededRandom(ws * 1000000 + i * 19 + 1);
            const r1 = seededRandom(ws * 1000000 + i * 19 + 2);
            const r2 = seededRandom(ws * 1000000 + i * 19 + 3);
            const r3 = seededRandom(ws * 1000000 + i * 19 + 4);
            const r4 = seededRandom(ws * 1000000 + i * 19 + 5);

            const lane = lanes[Math.min(lanes.length - 1, Math.floor(r0 * lanes.length))];
            const isSlowLane = Math.abs(lane) === 8;

            let type: VehicleType;
            let color: string;
            let speed: number;

            if (isSlowLane && r1 > 0.5) {
                if (r2 > 0.6) {
                    type = 'rickshaw';
                    color = r3 > 0.5 ? '#006400' : '#ffd700';
                    speed = 40 + r4 * 20;
                } else {
                    type = 'motorcycle';
                    color = '#cc0000';
                    speed = 50 + r4 * 30;
                }
            } else if (r1 > 0.85) {
                type = 'bus';
                color = '#2233aa';
                speed = 70 + r2 * 20;
            } else if (r1 > 0.7) {
                type = 'suv';
                color = r2 > 0.5 ? 'black' : 'white';
                speed = 100 + r3 * 30;
            } else if (r1 > 0.4) {
                type = 'mehran';
                color = r2 > 0.5 ? 'white' : 'silver';
                speed = 60 + r3 * 40;
            } else {
                type = 'car';
                color = pick(['white', 'black', 'silver', 'gray'], r2);
                speed = 80 + r3 * 30;
            }

            tempTraffic.push({
                id: i.toString(),
                x: lane,
                z: -150 - i * 30 - r4 * 20,
                speed,
                type,
                color,
            });
        }

        trafficData.current = tempTraffic;
        initializedTraffic.current = true;
    }, []);

    useEffect(() => {
        const handleKey = (e: KeyboardEvent, isDown: boolean) => {
            const key = e.key.toLowerCase();

            // F3 debug overlay is handled by the outer GameCanvas DOM overlay.

            keys.current[key] = isDown;

            if (isDown) {
                initVehicleSound();
            }

            if (key === 'h') {
                if (isDown) {
                    if (hornStartTime.current === null) {
                        hornStartTime.current = Date.now();
                        playTruckHorn('BLAST');
                    }
                } else {
                    if (hornStartTime.current !== null) {
                        const duration = Date.now() - hornStartTime.current;
                        stopTruckHorn();
                        if (duration < 250) {
                            playTruckHorn('MELODY');
                        }
                        hornStartTime.current = null;
                    }
                }
            }

            // Gear Shifting with Debounce + Interaction hotkey
            if (isDown && !e.repeat) {
                const now = Date.now();

                // Interaction: Exit/Enter vehicle
                if (key === 'e') {
                    // Police pull-over: exit from HIGHWAY
                    if (mode.current === 'HIGHWAY' && canExitVehicleRef.current) {
                        handleExitVehicle();
                        return;
                    }
                    // Service area parking: exit from SERVICE_AREA
                    if (mode.current === 'SERVICE_AREA' && showExitButtonRef.current) {
                        handleExitVehicle();
                        return;
                    }
                    // On foot near truck: enter
                    if (mode.current === 'ON_FOOT' && showEnterButtonRef.current) {
                        handleEnterVehicle();
                        return;
                    }
                }

                if (now - lastShiftTime.current > 250) {
                    if (key === 'z') {
                        setGear(g => Math.max(1, g - 1));
                        lastShiftTime.current = now;
                    }
                    if (key === 'x') {
                        setGear(g => Math.min(5, g + 1));
                        lastShiftTime.current = now;
                    }
                }
            }
        };

        const onKeyDown = (e: KeyboardEvent) => handleKey(e, true);
        const onKeyUp = (e: KeyboardEvent) => handleKey(e, false);

        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
        };
    }, []);

    const handleBuyBuff = (type: keyof PlayerBuffs) => {
        setBuffs(prev => ({ ...prev, [type]: true }));
        setNotification(`Purchased ${type.replace('Boost', '')} Upgrade!`);
        setTimeout(() => setNotification(null), 3000);
        setShowShop(false);
    };

    const handleExitVehicle = () => {
        // Track where we exited from before changing mode
        const zStart = serviceAreaBounds.current.zStart;
        const zEnd = serviceAreaBounds.current.zEnd;
        // Service area is ahead (negative Z), zStart > zEnd numerically
        const inServiceArea = zStart < 0 && truckPos.current.z < zStart && truckPos.current.z > zEnd;
        exitedFrom.current = inServiceArea ? 'SERVICE_AREA' : 'HIGHWAY';

        mode.current = 'ON_FOOT';
        // Reset exit states
        setCanExitVehicle(false);
        // Spawn player next to truck
        playerPos.current.copy(truckPos.current).add(new THREE.Vector3(3, 0, 0));
        setNotification("USE WASD TO WALK AROUND");
        setTimeout(() => setNotification(null), 3000);
    };

    const handleEnterVehicle = () => {
        // Check if we are in a service area
        const zStart = serviceAreaBounds.current.zStart;
        const zEnd = serviceAreaBounds.current.zEnd;
        if (zStart < 0 && truckPos.current.z < zStart && truckPos.current.z > zEnd) {
            mode.current = 'SERVICE_AREA';
        } else {
            mode.current = 'HIGHWAY';
        }
        setShowEnterButton(false);
        setNotification("BACK IN TRUCK");
        setTimeout(() => setNotification(null), 2000);
    };
    useFrame((state, delta) => {
        if (isPaused) return; // PAUSE LOGIC

        const dt = Math.min(delta, 0.05);
        // ... (rest of the physics loop)
        const fwd = (keys.current['w'] || keys.current['arrowup']) ? 1 : 0;
        const back = (keys.current['s'] || keys.current['arrowdown']) ? 1 : 0;
        const left = (keys.current['a'] || keys.current['arrowleft']) ? 1 : 0;
        const right = (keys.current['d'] || keys.current['arrowright']) ? 1 : 0;
        const space = keys.current[' '] ? 1 : 0;

        const speedKmh = velocity.current.z * 3.6;

        if (mode.current === 'HIGHWAY') {
            // ... (Highway physics)
            const targetThrottle = fwd ? 1 : 0;
            currentThrottle.current = THREE.MathUtils.lerp(currentThrottle.current, targetThrottle, dt * 1.5);

            const targetBrake = (back || space) ? 1 : 0;
            currentBrake.current = THREE.MathUtils.lerp(currentBrake.current, targetBrake, dt * 5);

            const MASS = 6000;
            const MAX_POWER_WATTS = buffs.speedBoost ? 280000 : 220000;
            const MAX_STATIC_FORCE = buffs.speedBoost ? 16000 : 14000;
            const DRAG_COEFF = 5.5;
            const ROLLING_RESISTANCE = 300;

            const currentSpeedMs = velocity.current.z;
            const speedAbs = Math.abs(currentSpeedMs);

            let engineForce = 0;
            if (speedAbs < 15) {
                engineForce = MAX_STATIC_FORCE * currentThrottle.current;
            } else {
                engineForce = (MAX_POWER_WATTS / (speedAbs + 0.1)) * currentThrottle.current;
            }

            const dragForce = 0.5 * 1.2 * DRAG_COEFF * speedAbs * speedAbs;
            const rollingForce = ROLLING_RESISTANCE * (1 + speedAbs * 0.01);
            const brakingForce = currentBrake.current * 25000;

            let netForce = engineForce - dragForce - rollingForce - brakingForce;

            const acceleration = netForce / MASS;
            velocity.current.z += acceleration * dt;

            if (velocity.current.z < 0) velocity.current.z = 0;

            // Gear Speed Caps (Updated 5-Gear System)
            // 1st: 0-40, 2nd: 40-70, 3rd: 70-100, 4th: 100-120, 5th: 120+
            const gearCaps = { 1: 40, 2: 70, 3: 100, 4: 120, 5: 200 };
            const baseMaxSpeed = gearCaps[gear as keyof typeof gearCaps] / 3.6;
            const maxSpeed = buffs.speedBoost ? baseMaxSpeed * 1.15 : baseMaxSpeed;

            if (velocity.current.z > maxSpeed) velocity.current.z = maxSpeed;

            // Police Chase Logic
            const nowMs = Date.now();
            const inPoliceCooldown = nowMs < policeCooldownUntilMs.current;
            if (speedKmh > 120 && !policeActive && !inPoliceCooldown) {
                setPoliceActive(true);
                setNotification("POLICE CHASE STARTED!");
                setTimeout(() => setNotification(null), 3000);
            }

            // Lose Police Mechanic
            if (policeActive && speedKmh > 138) {
                setPoliceActive(false);
                setShowBribeUI(false);
                setCanExitVehicle(false);
                // Cooldown so we don't instantly restart chase at the same speed.
                // Player must either slow down for a bit or outlast the cooldown.
                policeCooldownUntilMs.current = nowMs + 8000;
                setNotification("ESCAPED THE POLICE!");
                setTimeout(() => setNotification(null), 2500);
            }

            // Speed Camera Logic - matches random placement in Road.tsx
            const currentSegIndex = Math.floor(Math.abs(truckPos.current.z) / 200);
            const distInSegment = Math.abs(truckPos.current.z) % 200;
            
            // Use stable seeded random, salted by worldSeed
            const ws = worldSeedRef.current;
            const baseSeed = ws * 1000000 + currentSegIndex * 12345;
            const speedCameraSeed = baseSeed * 17 + 42;
            const hasSpeedCamera = seededRandom(speedCameraSeed) > 0.85; // ~15% chance per segment
            const speedCameraZ = 50 + seededRandom(speedCameraSeed + 2) * 100; // Position 50-150m in segment
            
            // Trigger flash when passing camera location while speeding (> 121 km/h)
            const isNearCamera = hasSpeedCamera && Math.abs(distInSegment - speedCameraZ) < 15;

            if (isNearCamera && speedKmh > 121) {
                // Only trigger if we haven't been fined recently (e.g. in the last 10 seconds)
                if (Date.now() - lastChallanTime.current > 10000) {
                    const currentDistanceKm = Math.abs(truckPos.current.z) / 1000;
                    
                    // Calculate fine based on speed over limit
                    const fineAmount = Math.max(500, Math.floor((speedKmh - 120) * 100));
                    setChallanMsg(`SPEED CAMERA! ${Math.round(speedKmh)} km/h - FINE: PKR ${fineAmount}`);
                    
                    // Update Black Points
                    blackPointsRef.current += 1;
                    onBlackPointsUpdate(blackPointsRef.current);

                    // Flash effect
                    setShowFlash(true);
                    setTimeout(() => setShowFlash(false), 200);
                    lastChallanTime.current = Date.now();
                    setTimeout(() => setChallanMsg(null), 4000);
                    
                    // Report to challan system
                    if (onChallan) {
                        onChallan(speedKmh, currentDistanceKm);
                    }
                }
            }

            const targetSteer = right - left;
            const steerResponsiveness = buffs.handlingBoost ? 4.0 : 2.0;
            const steerSpeed = steerResponsiveness / (1 + speedAbs * 0.05);
            steering.current = THREE.MathUtils.lerp(steering.current, targetSteer, dt * steerSpeed);

            velocity.current.x = steering.current * (speedAbs * 0.5 + 5);

            truckPos.current.z -= velocity.current.z * dt;
            truckPos.current.x += velocity.current.x * dt;

            // Road width is 30m, barriers at +/-16 on left side
            // Right side barrier is removed near service areas
            if (truckPos.current.x < -15.5) truckPos.current.x = -15.5;

            // Check if we're near a service area entry zone
            // When driving toward -Z, we approach zStart from above (positive side)
            const distFromStationStart = truckPos.current.z - serviceAreaBounds.current.zStart;
            const isNearServiceEntry = serviceAreaBounds.current.zStart < 0 &&
                distFromStationStart > -60 && distFromStationStart < 30;

            // Allow driving to the right (toward service area) when near service area entry
            if (isNearServiceEntry) {
                // Allow truck to drive toward service area (up to the entry point)
                if (truckPos.current.x > SERVICE_AREA_CENTER_X - 60) truckPos.current.x = SERVICE_AREA_CENTER_X - 60;
            } else {
                // Normal highway bounds
                if (truckPos.current.x > 15.5) truckPos.current.x = 15.5;
                if (truckPos.current.x < -15.5) truckPos.current.x = -15.5;
            }

            // Service Area Entry Detection - when truck drives into entry zone on right side
            // Now driving toward -Z, so distFromStationStart will be positive when approaching
            // Truck enters service area when it's far enough to the right (past the highway edge)
            if (serviceAreaBounds.current.zStart < 0 &&
                distFromStationStart > -50 && distFromStationStart < 10 &&
                truckPos.current.x > SERVICE_AREA_CENTER_X - 80
            ) {
                mode.current = 'SERVICE_AREA';
                velocity.current.multiplyScalar(0.8);
                setNotification("ENTERING SERVICE AREA");
                setTimeout(() => setNotification(null), 3000);
            }



            // Police Chase - Pull Over Logic
            // Player must pull over to RIGHT emergency lane (x > 8) now that services live on highway left.
            // Latch the exit prompt once conditions are met; only clear it when the player clearly drives away
            // or leaves the emergency lane to avoid flicker.
            if (policeActive) {
                const inRightEmergencyLane = truckPos.current.x > 8 && truckPos.current.x < 17;
                const stoppedEnough = speedKmh < 3;
                const definitelyMoving = speedKmh > 10;
                const clearlyNotPulledOver = truckPos.current.x < 7 || truckPos.current.x > 18;

                if (!canExitVehicle && stoppedEnough && inRightEmergencyLane) {
                    setCanExitVehicle(true);
                    setNotification("PULLED OVER. PRESS 'EXIT VEHICLE' TO TALK TO OFFICER");
                }

                if (canExitVehicle && (definitelyMoving || clearlyNotPulledOver)) {
                    setCanExitVehicle(false);
                }

                if (!canExitVehicle && frameCount.current % 60 === 0) {
                    if (truckPos.current.x < 8) {
                        setNotification("PULL OVER TO RIGHT SIDE OF ROAD!");
                    } else if (speedKmh >= 3) {
                        setNotification("STOP YOUR VEHICLE!");
                    }
                }
            }

        } else if (mode.current === 'ON_FOOT') {
            // ON FOOT LOGIC
            const moveSpeed = 5;
            // Re-read keys for clarity in this block, though they are available in scope
            const fwd = (keys.current['w'] || keys.current['arrowup']) ? 1 : 0;
            const back = (keys.current['s'] || keys.current['arrowdown']) ? 1 : 0;
            const left = (keys.current['a'] || keys.current['arrowleft']) ? 1 : 0;
            const right = (keys.current['d'] || keys.current['arrowright']) ? 1 : 0;

            if (fwd) playerPos.current.z -= moveSpeed * dt;
            if (back) playerPos.current.z += moveSpeed * dt;
            if (left) playerPos.current.x -= moveSpeed * dt;
            if (right) playerPos.current.x += moveSpeed * dt;

            // Dynamic bounds based on where player exited from
            if (exitedFrom.current === 'SERVICE_AREA') {
                // Service area bounds - allow walking around the whole station
                // ServiceArea center is at [SERVICE_AREA_CENTER_X, 0, zStart + 100]
                // Parking lot extends from -60 to +60 relative to center
                const serviceAreaCenterZ = serviceAreaBounds.current.zStart + 100;
                const minWalkX = SERVICE_AREA_CENTER_X - 60;
                const maxWalkX = SERVICE_AREA_CENTER_X + 60;
                if (playerPos.current.x < minWalkX) playerPos.current.x = minWalkX;
                if (playerPos.current.x > maxWalkX) playerPos.current.x = maxWalkX;
                if (playerPos.current.z > serviceAreaCenterZ + 88) playerPos.current.z = serviceAreaCenterZ + 88;
                if (playerPos.current.z < serviceAreaCenterZ - 88) playerPos.current.z = serviceAreaCenterZ - 88;
            } else {
                // Highway/Police stop bounds
                if (playerPos.current.x < -20) playerPos.current.x = -20;
                if (playerPos.current.x > 20) playerPos.current.x = 20;
            }

            // Imperatively update player model
            if (playerRef.current) {
                playerRef.current.position.copy(playerPos.current);
                // Rotate player to face movement direction
                if (fwd || back || left || right) {
                    const angle = Math.atan2(right - left, fwd - back);
                    playerRef.current.rotation.y = angle;
                }
            }

            // Camera follows player (Third Person - Behind player looking forward)
            if (cameraRef.current) {
                // Position camera behind player in the +Z direction (opposite of travel direction for -Z)
                const camOffset = new THREE.Vector3(0, 5, 8);
                const targetPos = playerPos.current.clone().add(camOffset);
                cameraRef.current.position.lerp(targetPos, dt * 5);
                cameraRef.current.lookAt(playerPos.current.clone().add(new THREE.Vector3(0, 2, 0))); // Look slightly above player
            }

            // Check distance to truck for re-entry or exit confirmation
            const distToTruck = playerPos.current.distanceTo(truckPos.current);
            if (distToTruck < 4) {
                if (!showEnterButton && !showExitButton) {
                    // Show exit button in service area, enter button elsewhere
                    // Also show Exit button if player has pulled over for police (canExitVehicle)
                    if (exitedFrom.current === 'SERVICE_AREA' || canExitVehicle) {
                        setShowExitButton(true);
                        // hide enter button to avoid confusion
                        if (showEnterButton) setShowEnterButton(false);
                    } else {
                        setShowEnterButton(true);
                    }
                }
            } else {
                if (showEnterButton) setShowEnterButton(false);
                if (showExitButton) setShowExitButton(false);
            }

            // Interaction with Police Officer (near the highlighted ring)
            if (policeActive) {
                // Police group base position is truckPos + [5, 0, -15]
                const officerX = truckPos.current.x + 5 - 2;
                const officerZ = truckPos.current.z - 15 + 2;
                const dx = playerPos.current.x - officerX;
                const dz = playerPos.current.z - officerZ;
                const distToOfficer = Math.sqrt(dx * dx + dz * dz);

                if (distToOfficer < 3.25) {
                    if (!showBribeUI) setShowBribeUI(true);
                } else if (distToOfficer > 3.75) {
                    // small hysteresis so it doesn't flicker when standing on the edge
                    if (showBribeUI) setShowBribeUI(false);
                }
            } else {
                if (showBribeUI) setShowBribeUI(false);
            }

        } else if (mode.current === 'SERVICE_AREA') {
            // SERVICE AREA MODE
            // Decay steering to fix stuck cargo sway
            steering.current = THREE.MathUtils.lerp(steering.current, 0, dt * 2);

            const turnRate = 2.5;
            const moveSpeed = fwd ? 10 : back ? -5 : 0;

            if (fwd || back) {
                truckRef.current!.rotation.y += (right - left) * turnRate * dt * (back ? -1 : 1);
            }

            // Simpler movement logic for parking
            velocity.current.z = THREE.MathUtils.lerp(velocity.current.z, Math.abs(moveSpeed), dt * 2);

            // Calculate forward vector based on rotation
            const forward = new THREE.Vector3(0, 0, 1).applyEuler(truckRef.current!.rotation);
            const moveVec = forward.multiplyScalar(moveSpeed * dt);

            truckPos.current.add(moveVec);
            velocity.current.z = moveSpeed; // hack for audio rpm
            currentThrottle.current = fwd ? 1 : 0;

            // Check if truck is in any parking spot
            let inParkingSpot = false;

            for (const spot of serviceParkingSpots.current) {
                // ServiceArea is at [135, 0, 100] relative to segment at zStart
                // Parking spots inside ServiceArea are relative to ServiceArea center
                // So global Z = zStart + 100 (ServiceArea offset) + spot.z
                const globalSpotZ = serviceAreaBounds.current.zStart + 100 + spot.z;
                const dx = Math.abs(truckPos.current.x - spot.x);
                const dz = Math.abs(truckPos.current.z - globalSpotZ);

                if (dx < spot.width / 2 && dz < spot.depth / 2) {
                    inParkingSpot = true;
                    break;
                }
            }

            // Show exit button only if in parking spot and stopped
            const isStopped = Math.abs(moveSpeed) < 0.5;
            if (inParkingSpot && isStopped) {
                if (!showExitButton) setShowExitButton(true);
                if (!isInParkingSpot) setIsInParkingSpot(true);
            } else {
                if (showExitButton) setShowExitButton(false);
                if (isInParkingSpot) setIsInParkingSpot(false);
            }

            // Refuel Logic - Check multiple pump locations
            // ServiceArea is at [135, 0, 100] relative to segment (zStart)
            // PSO Main Pumps: [0, 0, 20] relative to ServiceArea center
            // Truck Parking Area: [-35, 0, 40] relative to ServiceArea center
            const zStart = serviceAreaBounds.current.zStart;

            // Define fuel pump zones - Z = zStart + 100 (ServiceArea offset) + local Z
            const fuelZones = [
                { x: SERVICE_AREA_CENTER_X, z: zStart + 100 + 20, radius: 30, name: 'PSO MAIN PUMPS' },      // Main PSO pumps
                { x: SERVICE_AREA_CENTER_X + 30, z: zStart + 100 + 30, radius: 25, name: 'DIESEL ISLAND' },  // Secondary fuel island  
                { x: SERVICE_AREA_CENTER_X - 35, z: zStart + 100 + 40, radius: 20, name: 'TRUCK PARKING FUEL' }  // Near truck parking
            ];

            let nearPump = false;
            let closestPumpName = '';

            for (const pump of fuelZones) {
                const distToPump = Math.sqrt(
                    Math.pow(truckPos.current.x - pump.x, 2) +
                    Math.pow(truckPos.current.z - pump.z, 2)
                );

                if (distToPump < pump.radius) {
                    nearPump = true;
                    closestPumpName = pump.name;
                    break;
                }
            }

            if (nearPump && Math.abs(moveSpeed) < 1) {
                // Auto-refuel when stationary near pump (no need to press R)
                if (fuel.current < 100) {
                    setIsRefueling(true);
                    fuel.current = Math.min(100, fuel.current + 15 * dt);
                    if (frameCount.current % 30 === 0) {
                        setNotification(`REFUELING AT ${closestPumpName}...`);
                    }
                } else {
                    if (isRefueling) {
                        setNotification("TANK FULL!");
                        setTimeout(() => setNotification(null), 2000);
                    }
                    setIsRefueling(false);
                }
            } else {
                if (isRefueling) setIsRefueling(false);
            }


            // Shop Logic
            // Shop is at [0, 0, 10] relative to ServiceArea center (interaction zone at z=18)
            // ServiceArea is at zStart + 100, so shop is at zStart + 100 + 18
            const globalShopZ = serviceAreaBounds.current.zStart + 100 + 18;
            const shopRealX = SERVICE_AREA_CENTER_X;

            const distToShop = Math.sqrt(
                Math.pow(truckPos.current.x - shopRealX, 2) +
                Math.pow(truckPos.current.z - globalShopZ, 2)
            );

            if (distToShop < 20 && Math.abs(moveSpeed) < 1) {
                if (!showShop) setShowShop(true);
            } else if (distToShop > 25) {
                if (showShop) setShowShop(false);
            }

            // Boundary Collision (Service Center Walls)
            // ServiceArea center is at [135, 0, zStart + 100]
            // Parking lot is 120x180 centered at ServiceArea origin
            // So bounds are X: [75, 195], Z: [zStart + 100 - 90, zStart + 100 + 90] = [zStart + 10, zStart + 190]
            const serviceAreaCenterZ = serviceAreaBounds.current.zStart + 100;

            // Calculate relative Z from service area center
            // Entrance gap is at +Z side (toward highway, around Z = centerZ + 40 to centerZ + 91)
            // Exit gap is at -Z side (far from highway, around Z = centerZ - 91 to centerZ - 40)
            const relZFromCenter = truckPos.current.z - serviceAreaCenterZ;
            
            // Gaps in the left wall (toward highway) - entrance around relZ 15-40, exit around relZ -40 to -15
            const isInEntranceGap = relZFromCenter > -15 && relZFromCenter < 40;
            const isInExitGap = relZFromCenter < -50 && relZFromCenter > -91;
            const isGap = isInEntranceGap || isInExitGap;

            // Right wall (far from highway): SERVICE_AREA_CENTER_X + 61 = 196
            if (truckPos.current.x > SERVICE_AREA_CENTER_X + 58) truckPos.current.x = SERVICE_AREA_CENTER_X + 58;

            // Left wall (toward highway): SERVICE_AREA_CENTER_X - 61 = 74
            // Only enforce if NOT in a gap
            if (!isGap) {
                if (truckPos.current.x < SERVICE_AREA_CENTER_X - 58) truckPos.current.x = SERVICE_AREA_CENTER_X - 58;
            }

            // Z bounds: service area extends from centerZ - 91 to centerZ + 91
            if (truckPos.current.z > serviceAreaCenterZ + 88) truckPos.current.z = serviceAreaCenterZ + 88;
            if (truckPos.current.z < serviceAreaCenterZ - 88) truckPos.current.z = serviceAreaCenterZ - 88;

            // Exit Logic - Drive back onto highway through entrance gap
            // When truck is in entrance gap area and heading toward highway (x getting smaller)
            if (isInEntranceGap && truckPos.current.x < SERVICE_AREA_CENTER_X - 50) {
                mode.current = 'HIGHWAY';
                truckRef.current!.rotation.y = 0;
                // Set initial highway speed based on current velocity
                velocity.current.set(0, 0, Math.max(15, Math.abs(velocity.current.z) * 2));
                // Snap truck position to highway lane (right side of highway)
                truckPos.current.x = Math.min(truckPos.current.x, 10);
                setNotification("MERGING ONTO HIGHWAY");
                setTimeout(() => setNotification(null), 3000);
            }
        }


        // UPDATE AUDIO
        updateVehicleAudio(Math.abs(velocity.current.z * 3.6), currentThrottle.current);

        // SYNC MESH
        if (truckRef.current) {
            truckRef.current.position.copy(truckPos.current);
            if (mode.current === 'HIGHWAY') {
                truckRef.current.rotation.y = -velocity.current.x * 0.015;
            }
        }

        // CAMERA LOGIC
        if (cameraRef.current) {
            const isHighway = mode.current === 'HIGHWAY';

            if (isHighway) {
                if (cockpitView) {
                    // Cockpit view - fixed position inside the truck cabin, completely static
                    // Cabin is at z=-2.2 relative to truck, camera sits inside looking out windshield
                    // Position: inside cabin at driver eye level, slightly forward to see past dashboard
                    const cabinLocalPos = new THREE.Vector3(0, 3.0, -2.5); // Inside cabin, forward of dashboard
                    
                    // Apply truck's Y rotation to get world position
                    const truckRotY = truckRef.current?.rotation.y || 0;
                    cabinLocalPos.applyAxisAngle(new THREE.Vector3(0, 1, 0), truckRotY);
                    const camPos = truckPos.current.clone().add(cabinLocalPos);
                    
                    // Set position directly - no lerping for rock-solid stability
                    cameraRef.current.position.copy(camPos);
                    
                    // Look far ahead in the -Z direction (forward)
                    const lookTarget = truckPos.current.clone().add(
                        new THREE.Vector3(0, 2.0, -200).applyAxisAngle(new THREE.Vector3(0, 1, 0), truckRotY)
                    );
                    cameraRef.current.lookAt(lookTarget);
                } else {
                    // Third person view
                    const followDist = 14 + (speedKmh * 0.05);
                    const height = 5 + (speedKmh * 0.01);
                    const targetZ = truckPos.current.z + followDist;
                    const targetX = truckPos.current.x * 0.6;

                    cameraRef.current.position.x = THREE.MathUtils.lerp(cameraRef.current.position.x, targetX, dt * 5);
                    cameraRef.current.position.y = THREE.MathUtils.lerp(cameraRef.current.position.y, height, dt * 5);
                    cameraRef.current.position.z = THREE.MathUtils.lerp(cameraRef.current.position.z, targetZ, dt * 5);
                    cameraRef.current.lookAt(truckPos.current.x * 0.2, 2, truckPos.current.z - 30);
                }
            } else if (mode.current === 'SERVICE_AREA') {
                // Service Area: Tighter Follow Cam
                // Calculate ideal camera position behind the truck based on its rotation
                const offset = new THREE.Vector3(0, 4.5, -9); // Up and Behind relative to truck
                offset.applyEuler(truckRef.current!.rotation);
                const targetPos = truckPos.current.clone().add(offset);

                cameraRef.current.position.lerp(targetPos, dt * 4);

                // Look slightly ahead of the truck
                const lookOffset = new THREE.Vector3(0, 0, 10);
                lookOffset.applyEuler(truckRef.current!.rotation);
                const lookAtTarget = truckPos.current.clone().add(lookOffset);

                cameraRef.current.lookAt(lookAtTarget);
            }
        }

        // TRAFFIC LOGIC
        if (trafficGroupRef.current && mode.current === 'HIGHWAY') {
            trafficData.current.forEach((car, i) => {
                const mesh = trafficGroupRef.current!.children[i];
                if (!mesh) return;

                const carSpeedMs = (car.speed / 3.6);
                car.z -= carSpeedMs * dt;

                if (car.z > truckPos.current.z + 100) {
                    (car as any).respawnCount = ((car as any).respawnCount ?? 0) + 1;
                    const rng = createRng(hash32(worldSeedRef.current >>> 0, hash32(i >>> 0, ((car as any).respawnCount) >>> 0)));

                    car.z = truckPos.current.z - 800 - rng.float() * 400;
                    const lanes = [-8, -4, 4, 8];

                    // Respawn Logic
                    const newLane = lanes[rng.int(0, lanes.length - 1)];
                    const isSlow = Math.abs(newLane) === 8;

                    car.x = newLane;

                    // Adjust speed/type on respawn
                    if (car.type === 'rickshaw' || car.type === 'motorcycle') {
                        car.speed = 40 + rng.float() * 20;
                        if (!isSlow) car.x = rng.bool(0.5) ? 8 : -8; // Force slow lane
                    } else if (car.type === 'mehran') {
                        car.speed = 60 + rng.float() * 40;
                    } else {
                        car.speed = 80 + rng.float() * 40;
                    }
                }

                mesh.position.set(car.x, 0, car.z);

                // Simple Box Collision Detection
                const width = (car.type === 'motorcycle') ? 0.5 : (car.type === 'rickshaw') ? 1.5 : 2.5;
                if (Math.abs(car.z - truckPos.current.z) < 6 && Math.abs(car.x - truckPos.current.x) < (1.2 + width / 2)) {
                    velocity.current.z *= 0.8;
                    onStatsUpdate(frameCount.current);
                    truckPos.current.x += (truckPos.current.x - car.x) * 0.5;
                }

                // Traffic Recycling Optimization
                // If car is too far ahead (positive Z), move it behind (negative Z)
                if (car.z > truckPos.current.z + 200) {
                    (car as any).recycleCount = ((car as any).recycleCount ?? 0) + 1;
                    const rng = createRng(hash32(worldSeedRef.current >>> 0, hash32((i + 1000) >>> 0, ((car as any).recycleCount) >>> 0)));
                    car.z = truckPos.current.z - 600 - rng.float() * 200;
                    // Randomize properties again for variety
                    car.speed = 60 + rng.float() * 60;
                    // Keep lane/type same for predictability
                }
            });
        }

        totalDistance.current += Math.abs(velocity.current.z) * dt;
        if (fuel.current > 0) {
            const burnRate = buffs.fuelEfficiency ? 0.48 : 0.8;
            fuel.current -= (velocity.current.length() / 33) * burnRate * dt;
        }

        frameCount.current += 1;

        // Game Over Check for Black Points
        if (blackPointsRef.current >= 24) {
            velocity.current.set(0, 0, 0);
            setNotification("GAME OVER - TOO MANY BLACK POINTS!");
            // Reset after delay
            setTimeout(() => {
                blackPointsRef.current = 0;
                onBlackPointsUpdate(0);
                truckPos.current.z = 0;
                mode.current = 'HIGHWAY';
            }, 5000);
            return; // Don't process further updates
        }

        if (frameCount.current % 6 === 0) {
            const distKm = totalDistance.current / 1000;
            onSpeedUpdate(velocity.current.z * 3.6);
            onFuelUpdate(fuel.current);
            onDistUpdate(distKm);
            setDisplayDist(distKm);

            if (showDebug) {
                onDebugSnapshot?.({
                    seed: worldSeedRef.current,
                    mode: mode.current,
                    truckX: truckPos.current.x,
                    truckZ: truckPos.current.z,
                    speedKmh: velocity.current.z * 3.6,
                    fuelPct: fuel.current,
                    segments: roadSegments.length,
                    maxGenZ: maxGeneratedOffset.current,
                    serviceZStart: serviceAreaBounds.current.zStart,
                    serviceZEnd: serviceAreaBounds.current.zEnd,
                    lastStationDist: lastStationDist.current,
                    lastRiverDist: lastRiverDist.current,
                    policeActive,
                    canExitVehicle,
                });
            }
        }

        // View/generation distances
        const viewDistance = 1500;  // Generate segments this far ahead (increased to prevent gaps)
        const cullBehind = 400;     // Remove segments this far behind
        const cullAhead = 4000;     // Keep segments up to this far ahead (MUST cover initial generation range)
        
        // Generate new segments ahead of truck (batch generation on specific frames)
        // Truck moves toward -Z, so "ahead" means more negative Z values
        if (frameCount.current % 5 === 0) {
            let segmentsToAdd: { offset: number; type: 'HIGHWAY' | 'SERVICE_AREA' | 'RIVER' }[] = [];
            
            // Calculate how far ahead we need segments
            // Truck at z=X needs segments up to z = X - viewDistance (more negative)
            const targetOffset = truckPos.current.z - viewDistance;
            
            // Generate while we haven't reached far enough ahead
            while (maxGeneratedOffset.current > targetOffset) {
                const nextOffset = maxGeneratedOffset.current - 200;
                let nextType: 'HIGHWAY' | 'SERVICE_AREA' | 'RIVER' = 'HIGHWAY';

                // Seeded random for consistent generation (salted by worldSeed)
                const seed = Math.abs(nextOffset) * 0.001;
                const seedBase = worldSeedRef.current * 1000000 + seed;
                const seededRand = (salt: number) => seededRandom(seedBase + salt);
                
                // Service area with randomized distance (1.5km to 3.5km variation)
                const serviceAreaInterval = 1500 + seededRand(7) * 2000; // 1.5km to 3.5km
                
                // River/bridge every 4-8km (randomized)
                const riverInterval = 4000 + seededRand(13) * 4000; // 4km to 8km
                const distSinceLastRiver = Math.abs(Math.abs(nextOffset) - Math.abs(lastRiverDist.current));
                
                if (distSinceLastRiver > riverInterval && seededRand(17) > 0.3) {
                    nextType = 'RIVER';
                    lastRiverDist.current = nextOffset;
                } else if (Math.abs(Math.abs(nextOffset) - Math.abs(lastStationDist.current)) > serviceAreaInterval) {
                    nextType = 'SERVICE_AREA';
                    lastStationDist.current = nextOffset;
                    serviceAreaBounds.current = { zStart: nextOffset, zEnd: nextOffset - 200 };
                }

                maxGeneratedOffset.current = nextOffset;
                segmentsToAdd.push({ offset: nextOffset, type: nextType });
                
                // Safety break - don't generate more than 2km ahead of target
                if (maxGeneratedOffset.current < targetOffset - 2000) break;
            }
            
            // Only update state if we have segments to add
            if (segmentsToAdd.length > 0) {
                const currentTruckZ = truckPos.current.z;
                setRoadSegments(prev => {
                    const newSegments = [...prev, ...segmentsToAdd];
                    // Keep segments: behind truck (higher Z) up to cullBehind, ahead (lower Z) up to cullAhead
                    return newSegments.filter(seg => 
                        seg.offset < currentTruckZ + cullBehind && 
                        seg.offset > currentTruckZ - cullAhead
                    );
                });
            }
        }
        
        // Periodic cleanup of segments (every 30 frames)
        if (frameCount.current % 30 === 0) {
            const currentZ = truckPos.current.z;
            // Behind = higher Z values (up to +cullBehind from truck)
            // Ahead = lower Z values (down to -cullAhead from truck)
            setRoadSegments(prev => prev.filter(seg => 
                seg.offset < currentZ + cullBehind && 
                seg.offset > currentZ - cullAhead
            ));
        }
    });

    if (mode.current === 'POLICE_STATION') {
        return <PoliceStationScene isNight={isNight} onResumeHighway={() => {
            mode.current = 'HIGHWAY';
            // Return to exact position where truck was caught
            truckPos.current.copy(policeStopPosition.current);
            velocity.current.set(0, 0, 0);
            setCanExitVehicle(false); // Reset exit state
            setPoliceActive(false); // End police encounter
            setNotification("RELEASED ON BAIL - DRIVE CAREFULLY");
            setTimeout(() => setNotification(null), 3000);
        }} />;
    }

    return (
        <>
            <PerspectiveCamera ref={cameraRef} makeDefault position={[0, 5, -10]} fov={60} />
            <Environment isNight={isNight} worldSeed={worldSeed} />

            {showShop && <ShopUI onClose={() => setShowShop(false)} onBuyBuff={handleBuyBuff} />}
            {notification && <NotificationUI message={notification} />}
            {isRefueling && <NotificationUI message="REFUELING..." />}

            {/* Camera Flash Overlay */}
            {showFlash && (
                <Html fullscreen style={{ pointerEvents: 'none', zIndex: 100 }}>
                    <div className="w-full h-full bg-white opacity-80 mix-blend-screen animate-out fade-out duration-200" />
                </Html>
            )}

            {challanMsg && (
                <Html center>
                    <div className="bg-red-600/90 p-4 rounded-xl border-4 border-white shadow-2xl animate-bounce">
                        <h1 className="text-3xl font-black text-white uppercase tracking-tighter">CAMERA FLASH!</h1>
                        <p className="text-white font-bold text-center mt-1">{challanMsg}</p>
                        <p className="text-black font-black text-center text-xs mt-1 bg-white rounded px-1">BLACK POINTS: {blackPointsRef.current}/24</p>
                    </div>
                </Html>
            )}
            {policeActive && mode.current === 'HIGHWAY' && (
                <Html fullscreen style={{ pointerEvents: 'none' }}>
                    <div className="w-full h-full flex justify-center pt-32">
                        <div className="bg-blue-600/80 p-2 rounded animate-pulse h-fit">
                            <span className="text-white font-black text-lg">POLICE CHASE! PULL OVER RIGHT!</span>
                        </div>
                    </div>
                </Html>
            )}

            {/* Exit Vehicle Button - Highway (Police) or Service Center (Parking) */}
            {((canExitVehicle && mode.current === 'HIGHWAY') || (mode.current === 'SERVICE_AREA' && showExitButton)) && (
                <Html fullscreen style={{ pointerEvents: 'auto', zIndex: 100 }}>
                    <div className="w-full h-full flex flex-col items-center justify-center gap-4">
                        {/* Tooltip hint */}
                        {canExitVehicle && mode.current === 'HIGHWAY' && (
                            <div className="bg-yellow-500/90 px-4 py-2 rounded-lg border-2 border-yellow-700 shadow-lg">
                                <span className="text-black font-bold text-lg">🚨 VEHICLE STOPPED - EXIT TO TALK TO OFFICER</span>
                            </div>
                        )}
                        <button
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded border-2 border-white shadow-lg animate-bounce pointer-events-auto"
                            onClick={handleExitVehicle}
                        >
                            EXIT VEHICLE
                        </button>
                    </div>
                </Html>
            )}

            {/* Enter Vehicle Button */}
            {showEnterButton && mode.current === 'ON_FOOT' && (
                <Html fullscreen style={{ pointerEvents: 'auto', zIndex: 100 }}>
                    <div className="w-full h-full flex items-center justify-center">
                        <button
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded border-2 border-white shadow-lg animate-bounce pointer-events-auto"
                            onClick={handleEnterVehicle}
                        >
                            ENTER VEHICLE
                        </button>
                    </div>
                </Html>
            )}

            {/* Gear Display */}
            <Html position={[0, -2, 0]}>
                <div className="fixed bottom-20 right-10 flex flex-col items-center">
                    <div className="text-gray-500 font-bold text-xs uppercase mb-1">GEAR</div>
                    <div className="w-16 h-16 bg-gray-900 rounded-full border-4 border-gray-700 flex items-center justify-center shadow-xl">
                        <span className="text-4xl font-black text-white">{gear}</span>
                    </div>
                    <div className="text-[10px] text-gray-400 mt-1">Z (Down) / X (Up)</div>
                </div>
            </Html>

            {/* Map Toggle Button Removed - Moved to App.tsx */}

            {/* Service Area Status Messages */}
            {mode.current === 'SERVICE_AREA' && !showExitButton && !showShop && (
                <Html position={[0, 5, 0]} center>
                    <div className="bg-black/50 p-2 text-white font-bold">
                        {isInParkingSpot ? 'STOP COMPLETELY TO EXIT' : 'PARK IN MARKED TRUCK SPOT TO EXIT'}
                    </div>
                </Html>
            )}

            {/* Service Center Parking Highlighters */}
            {mode.current === 'SERVICE_AREA' && serviceParkingSpots.current.map((spot, i) => (
                <group key={`spot-${i}`} position={[spot.x, 0.1, serviceAreaBounds.current.zStart + 100 + spot.z]}>
                    <mesh>
                        <cylinderGeometry args={[4, 4, 0.5, 32]} />
                        <meshBasicMaterial color="#00ff00" transparent opacity={0.3} />
                    </mesh>
                    <mesh position={[0, 0.5, 0]}>
                        <ringGeometry args={[3.5, 4, 32]} />
                        <meshBasicMaterial color="#00ff00" side={THREE.DoubleSide} />
                    </mesh>
                    <Html position={[0, 2, 0]} center distanceFactor={20}>
                        <div className="text-green-400 font-bold bg-black/50 px-2 rounded whitespace-nowrap animate-pulse">
                            PARK HERE
                        </div>
                    </Html>
                </group>
            ))}

            {/* Refueling Marker */}
            {mode.current === 'SERVICE_AREA' && (
                <group position={[SERVICE_AREA_CENTER_X, 0.1, serviceAreaBounds.current.zStart + 100 + 20]}>
                    <mesh rotation={[-Math.PI / 2, 0, 0]}>
                        <ringGeometry args={[20, 22, 32]} />
                        <meshBasicMaterial color="yellow" transparent opacity={0.5} />
                    </mesh>
                    <Html position={[0, 2, 0]} center>
                        <div className="text-yellow-400 font-bold bg-black/50 px-2 rounded">FUEL STATION</div>
                    </Html>
                </group>
            )}

            <group ref={truckRef}>
                <Truck
                    position={[0, 0, 0]}
                    rotation={[0, 0, 0]}
                    slogan={slogan}
                    steeringRef={steering}
                    speedRef={{ current: velocity.current.z * 3.6 }}
                    isBraking={(currentBrake.current > 0.1) && mode.current === 'HIGHWAY'}
                    isNight={isNight}
                    isHorn={hornStartTime.current !== null || isHornTriggered}
                    cargoSway={-steering.current * 0.5}
                    headlightsOn={headlightsOn}
                />
            </group>

            {/* Black Points UI Removed - Moved to App.tsx */}




            {/* Bribery UI */}
            {showBribeUI && policeActive && mode.current === 'ON_FOOT' && (
                <Html center style={{ pointerEvents: 'auto', zIndex: 100 }}>
                    <div className="bg-gray-900 p-6 rounded-xl border-4 border-blue-600 shadow-2xl flex flex-col items-center gap-4">
                        <h2 className="text-2xl font-black text-white uppercase">OFFICER INTERACTION</h2>
                        <div className="flex gap-4">
                            <button
                                onClick={() => {
                                    // Bribe Logic
                                    if (Math.random() > 0.5) {
                                        // Success
                                        setPoliceActive(false);
                                        setShowBribeUI(false);
                                        setCanExitVehicle(false);
                                        setNotification("BRIBE ACCEPTED - YOU ARE FREE TO GO");
                                        setTimeout(() => setNotification(null), 3000);
                                    } else {
                                        // Fail
                                        setPoliceActive(false);
                                        setCanExitVehicle(false);
                                        mode.current = 'POLICE_STATION';
                                        policeStopPosition.current.copy(truckPos.current); // Store exact capture position
                                        blackPointsRef.current += 2;
                                        onBlackPointsUpdate(blackPointsRef.current);
                                        setNotification("BRIBE REJECTED! ARRESTED!");
                                        setShowBribeUI(false);
                                    }
                                }}
                                className="bg-yellow-600 hover:bg-yellow-700 text-black font-bold py-3 px-6 rounded border-2 border-yellow-400 shadow-lg"
                            >
                                BRIBE (5000 PKR)
                            </button>
                            <button
                                onClick={() => {
                                    setPoliceActive(false);
                                    setCanExitVehicle(false);
                                    mode.current = 'POLICE_STATION';
                                    policeStopPosition.current.copy(truckPos.current); // Store exact capture position
                                    blackPointsRef.current += 1;
                                    onBlackPointsUpdate(blackPointsRef.current);
                                    setNotification("SURRENDERED TO POLICE");
                                    setShowBribeUI(false);
                                }}
                                className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded border-2 border-red-400 shadow-lg"
                            >
                                SURRENDER
                            </button>
                        </div>
                    </div>
                </Html>
            )}

            {/* Player Character (On Foot) */}
            {mode.current === 'ON_FOOT' && (
                <group ref={playerRef} position={playerPos.current}>
                    <CharacterModel
                        position={new THREE.Vector3(0, 0, 0)}
                        isWalking={keys.current['w'] || keys.current['s'] || keys.current['a'] || keys.current['d'] || keys.current['arrowup'] || keys.current['arrowdown'] || keys.current['arrowleft'] || keys.current['arrowright']}
                        color="orange"
                    />
                </group>
            )}
            {/* Police Car Marker */}
            {policeActive && (
                <group position={truckPos.current.clone().add(new THREE.Vector3(5, 0, -15))}>
                    <PoliceCarModel rotation={[0, 0, 0]} />
                    <CharacterModel
                        position={new THREE.Vector3(-2, 0, 2)}
                        isWalking={false}
                        color="#003366" // Police Uniform Color
                    />
                    {/* Interaction Marker Ring */}
                    <mesh position={[-2, 0.1, 2]} rotation={[-Math.PI / 2, 0, 0]}>
                        <ringGeometry args={[1, 1.2, 32]} />
                        <meshBasicMaterial color="yellow" transparent opacity={0.5} />
                    </mesh>
                    <Html position={[-2, 3, 2]} center>
                        <div className="bg-blue-600 text-white px-2 py-1 rounded font-bold animate-bounce">
                            OFFICER
                        </div>
                    </Html>
                </group>
            )}

            <group ref={trafficGroupRef}>
                {initializedTraffic.current && trafficData.current.map((car, i) => (
                    <TrafficMesh key={i} type={car.type} color={car.color} isNight={isNight} />
                ))}
            </group>

            {roadSegments.map((seg) => (
                seg && typeof seg.offset === 'number' && !isNaN(seg.offset) ? (
                    <Road key={seg.offset} segment={seg} aiBillboards={aiBillboards} worldSeed={worldSeed} />
                ) : null
            ))}
        </>
    );
};

export const GameCanvas: React.FC<GameCanvasProps> = (props) => {
    const [showDebug, setShowDebug] = useState(false);
    const [debugSnap, setDebugSnap] = useState<DebugSnapshot | null>(null);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.repeat) return;
            if (e.key === 'F3' || e.key.toLowerCase() === 'f3') {
                e.preventDefault();
                setShowDebug(v => !v);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    return (
        <div className="relative w-full h-full">
            <Canvas className="w-full h-full" shadows dpr={[1, 1.5]} gl={{ toneMapping: THREE.ACESFilmicToneMapping, outputColorSpace: THREE.SRGBColorSpace }}>
                <Suspense fallback={<Loader />}>
                    <GameLoop {...props} showDebug={showDebug} onDebugSnapshot={setDebugSnap} />
                </Suspense>
            </Canvas>

            {/* Phase 0: Debug Overlay (F3) - DOM overlay (never culled by 3D scene) */}
            {showDebug && debugSnap && (
                <div className="pointer-events-none fixed top-3 left-3 z-[9999] bg-black/70 text-white text-xs font-mono p-3 rounded-lg border border-white/20 space-y-1 max-w-[360px]">
                    <div className="font-black text-sm">DEBUG (F3)</div>
                    <div>seed: {debugSnap.seed}</div>
                    <div>mode: {debugSnap.mode}</div>
                    <div>truck: x {debugSnap.truckX.toFixed(2)} z {debugSnap.truckZ.toFixed(1)}</div>
                    <div>speed(km/h): {debugSnap.speedKmh.toFixed(1)}</div>
                    <div>fuel: {debugSnap.fuelPct.toFixed(1)}%</div>
                    <div>segments: {debugSnap.segments} maxGenZ: {debugSnap.maxGenZ.toFixed(0)}</div>
                    <div>service zStart: {debugSnap.serviceZStart.toFixed(0)} zEnd: {debugSnap.serviceZEnd.toFixed(0)}</div>
                    <div>lastStationDist: {debugSnap.lastStationDist.toFixed(0)} lastRiverDist: {debugSnap.lastRiverDist.toFixed(0)}</div>
                    <div>policeActive: {String(debugSnap.policeActive)} canExitVehicle: {String(debugSnap.canExitVehicle)}</div>
                </div>
            )}
        </div>
    );
};
