import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';

interface TruckProps {
    position: [number, number, number];
    rotation: [number, number, number];
    slogan: string;
    steeringRef: React.MutableRefObject<number>;
    speedRef: React.MutableRefObject<number>;
    isBraking: boolean;
    isNight: boolean;
    isHorn: boolean;
    cargoSway: number;
    headlightsOn?: boolean; // Manual headlights toggle
}

export const Truck: React.FC<TruckProps> = ({ position, rotation, slogan, steeringRef, speedRef, isBraking, isNight, isHorn, cargoSway, headlightsOn = false }) => {
    const chassisRef = useRef<THREE.Group>(null);
    const cabinRef = useRef<THREE.Group>(null);
    const cargoRef = useRef<THREE.Group>(null);

    const chainRefs = useRef<THREE.Object3D[]>([]);
    
    // Headlights are on if it's night OR manually toggled on
    const lightsActive = isNight || headlightsOn;

    useFrame((state) => {
        if (chassisRef.current && cabinRef.current && cargoRef.current) {
            let speed = speedRef.current;
            if (isNaN(speed)) speed = 0;

            const rumbleBase = Math.sin(state.clock.elapsedTime * (5 + speed * 0.05)) * 0.001 * speed;
            const hornRumble = isHorn ? Math.sin(state.clock.elapsedTime * 60) * 0.08 : 0;

            chassisRef.current.position.y = rumbleBase + hornRumble;

            const tilt = steeringRef.current || 0;
            const targetRoll = tilt * 0.05;

            const currentRotZ = cabinRef.current.rotation.z || 0;
            cabinRef.current.rotation.z = THREE.MathUtils.lerp(currentRotZ, targetRoll, 0.05);

            const currentCargoRotZ = cargoRef.current.rotation.z || 0;
            cargoRef.current.rotation.z = THREE.MathUtils.lerp(currentCargoRotZ, cargoSway * 1.0, 0.03);

            let targetPitch = 0;
            if (isBraking) targetPitch = -0.05;
            else if (speed > 5) targetPitch = 0.02;

            const currentRotX = chassisRef.current.rotation.x || 0;
            chassisRef.current.rotation.x = THREE.MathUtils.lerp(currentRotX, targetPitch, 0.02);

            chainRefs.current.forEach((chain, i) => {
                if (chain) {
                    const sway = Math.sin(state.clock.elapsedTime * 10 + i) * (0.05 + speed * 0.002);
                    const centrifugal = -tilt * 0.8;
                    chain.rotation.z = THREE.MathUtils.lerp(chain.rotation.z, centrifugal + sway, 0.1);
                    chain.rotation.x = THREE.MathUtils.lerp(chain.rotation.x, -(speed * 0.01), 0.1);
                }
            });
        }
    });

    // Procedural Geometry Generation for Bedford Profile
    const cabinShape = useMemo(() => {
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(2.2, 0);
        shape.lineTo(2.2, 0.8);
        shape.quadraticCurveTo(2.2, 1.4, 1.5, 1.6);
        shape.lineTo(1.0, 2.2);
        shape.quadraticCurveTo(0.5, 2.3, 0, 2.3);
        shape.lineTo(0, 0);
        return shape;
    }, []);

    const extrudeSettings = {
        steps: 1,
        depth: 2.2,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.1,
        bevelSegments: 3
    };

    const wheelPositions: [number, number, number][] = [
        [-1.2, 0.55, 2.2], [1.2, 0.55, 2.2],
        [-1.2, 0.55, -2], [1.2, 0.55, -2],
        [-1.2, 0.55, -0.8], [1.2, 0.55, -0.8]
    ];

    return (
        <group position={position} rotation={rotation}>
            {/* Chassis group - NO rotation, cabin faces -Z (forward) */}
            <group ref={chassisRef}>

                {/* Chassis Frame */}
                <mesh position={[0.6, 0.6, 0]}>
                    <boxGeometry args={[0.15, 0.2, 7.5]} />
                    <meshStandardMaterial color="#111" roughness={0.7} />
                </mesh>
                <mesh position={[-0.6, 0.6, 0]}>
                    <boxGeometry args={[0.15, 0.2, 7.5]} />
                    <meshStandardMaterial color="#111" roughness={0.7} />
                </mesh>

                {/* Wheels with Colored Hubs */}
                {wheelPositions.map((pos, i) => (
                    <group key={i} position={pos} rotation={[0, 0, Math.PI / 2]}>
                        <mesh castShadow>
                            <cylinderGeometry args={[0.55, 0.55, 0.5, 32]} />
                            <meshStandardMaterial color="#151515" roughness={0.9} />
                        </mesh>
                        <mesh position={[0, 0.05, 0]}>
                            <cylinderGeometry args={[0.35, 0.35, 0.45, 16]} />
                            <meshStandardMaterial color="#cccccc" roughness={0.3} metalness={0.8} />
                        </mesh>
                        {/* Decorative Hubcap */}
                        <mesh position={[0, 0.26, 0]}>
                            <cylinderGeometry args={[0.1, 0.1, 0.1]} />
                            <meshStandardMaterial color={i % 2 === 0 ? '#e60000' : '#008800'} roughness={0.3} metalness={0.1} />
                        </mesh>
                    </group>
                ))}

                {/* Mudflaps at back of truck */}
                <group position={[0, 0.3, 2.8]}>
                    <mesh position={[0.8, 0, 0]}>
                        <boxGeometry args={[0.6, 0.6, 0.05]} />
                        <meshStandardMaterial color="#111" />
                    </mesh>
                    <mesh position={[-0.8, 0, 0]}>
                        <boxGeometry args={[0.6, 0.6, 0.05]} />
                        <meshStandardMaterial color="#111" />
                    </mesh>
                    {/* Decoration on Mudflaps */}
                    <mesh position={[0.8, -0.1, 0.03]}>
                        <planeGeometry args={[0.4, 0.2]} />
                        <meshStandardMaterial color="#ffcc00" roughness={0.4} metalness={0.1} />
                    </mesh>
                    <mesh position={[-0.8, -0.1, 0.03]}>
                        <planeGeometry args={[0.4, 0.2]} />
                        <meshStandardMaterial color="#ffcc00" roughness={0.4} metalness={0.1} />
                    </mesh>
                </group>

                {/* === SMOOTH CABIN === at front of truck (-Z) */}
                <group ref={cabinRef} position={[0, 0.8, -2.2]}>
                    {/* Rotated to align profile facing forward (-Z) */}
                    <group rotation={[0, Math.PI / 2, 0]} position={[-1.1, 0, 0.4]}>
                        <mesh castShadow receiveShadow rotation={[0, 0, 0]}>
                            <extrudeGeometry args={[cabinShape, extrudeSettings]} />
                            <meshStandardMaterial color="#700101" roughness={0.3} metalness={0.1} />
                        </mesh>
                    </group>

                    {/* Side Decorative Panels on Cabin */}
                    <mesh position={[1.19, 0.5, -1.0]} rotation={[0, 0, 0]}>
                        <boxGeometry args={[0.1, 1.5, 1.8]} />
                        <meshStandardMaterial color="#ffcc00" roughness={0.4} metalness={0.1} />
                    </mesh>
                    <mesh position={[-1.19, 0.5, -1.0]} rotation={[0, 0, 0]}>
                        <boxGeometry args={[0.1, 1.5, 1.8]} />
                        <meshStandardMaterial color="#ffcc00" roughness={0.4} metalness={0.1} />
                    </mesh>

                    {/* Grille & Lights - at front of cabin facing -Z */}
                    <mesh position={[0, 0.3, -1.9]} rotation={[0.1, 0, 0]}>
                        <boxGeometry args={[2.1, 0.6, 0.2]} />
                        <meshStandardMaterial color="#cccccc" roughness={0.1} metalness={1.0} />
                    </mesh>

                    <mesh position={[-0.8, 0.2, -2]} rotation={[-Math.PI / 2, 0, 0]}>
                        <cylinderGeometry args={[0.2, 0.2, 0.1, 16]} />
                        {lightsActive ? (
                            <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={5} />
                        ) : (
                            <meshStandardMaterial color="#888" roughness={0.2} />
                        )}
                    </mesh>
                    <mesh position={[0.8, 0.2, -2]} rotation={[-Math.PI / 2, 0, 0]}>
                        <cylinderGeometry args={[0.2, 0.2, 0.1, 16]} />
                        {lightsActive ? (
                            <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={5} />
                        ) : (
                            <meshStandardMaterial color="#888" roughness={0.2} />
                        )}
                    </mesh>
                    
                    {/* Headlight beams (SpotLights) - pointing forward (-Z) */}
                    {lightsActive && (
                        <>
                            <spotLight
                                position={[-0.8, 0.2, -6.0]}
                                target-position={[-0.8, 0.0, -100]}
                                angle={-5.9}
                                penumbra={1.5}
                                intensity={50}
                                distance={450}
                                color="#fffae0"
                                castShadow={false}
                            />
                            <spotLight
                                position={[0.8, 0.2, -6.0]}
                                target-position={[0.8, 0.0, -100]}
                                angle={-5.9}
                                penumbra={1.5}
                                intensity={50}
                                distance={450}
                                color="#fffae0"
                                castShadow={false}
                            />
                        </>
                    )}

                    {/* Windshield - faces +Z (toward cargo, but camera looks through from inside) */}
                    <mesh position={[0, 2.1, -1.0]} rotation={[0.4, 0, 0]}>
                        <boxGeometry args={[2.0, 0.8, 0.1]} />
                        <meshStandardMaterial color="#334455" roughness={0.1} metalness={0.3} transparent opacity={0.2} />
                    </mesh>

                    {/* Wipers */}
                    <group position={[0, 1.4, -1.06]} rotation={[0.4, 0, 0]}>
                        <mesh position={[-0.5, -0.3, -1.06]} rotation={[0, 0, 0.1]}>
                            <boxGeometry args={[0.05, 0.6, 0.02]} />
                            <meshStandardMaterial color="#111" />
                        </mesh>
                        <mesh position={[0.5, -0.3, -1.06]} rotation={[0, 0, 0.1]}>
                            <boxGeometry args={[0.05, 0.6, 0.02]} />
                            <meshStandardMaterial color="#111" />
                        </mesh>
                    </group>

                    {/* Side Mirrors - at front of cabin */}
                    <group position={[1.2, 1.4, -1.5]} rotation={[0, 0.2, 0]}>
                        <mesh>
                            <boxGeometry args={[0.1, 0.4, 0.2]} />
                            <meshStandardMaterial color="#cccccc" roughness={0.1} metalness={1.0} />
                        </mesh>
                        <mesh position={[-0.06, 0, 0]}>
                            <planeGeometry args={[0.01, 0.35, 0.15]} />
                            <meshStandardMaterial color="#aaf" metalness={1} roughness={0} />
                        </mesh>
                        {/* Bracket */}
                        <mesh position={[-0.2, -0.2, 0]} rotation={[0, 0, 0.5]}>
                            <cylinderGeometry args={[0.02, 0.02, 0.4]} />
                            <meshStandardMaterial color="#cccccc" roughness={0.1} metalness={1.0} />
                        </mesh>
                    </group>
                    <group position={[-1.2, 1.4, -1.5]} rotation={[0, -0.2, 0]}>
                        <mesh>
                            <boxGeometry args={[0.1, 0.4, 0.2]} />
                            <meshStandardMaterial color="#cccccc" roughness={0.1} metalness={1.0} />
                        </mesh>
                        <mesh position={[0.06, 0, 0]}>
                            <planeGeometry args={[0.01, 0.35, 0.15]} />
                            <meshStandardMaterial color="#aaf" metalness={1} roughness={0} />
                        </mesh>
                        {/* Bracket */}
                        <mesh position={[0.2, -0.2, 0]} rotation={[0, 0, -0.5]}>
                            <cylinderGeometry args={[0.02, 0.02, 0.4]} />
                            <meshStandardMaterial color="#cccccc" roughness={0.1} metalness={1.0} />
                        </mesh>
                    </group>

                    {/* THE CROWN (Taj) - at back of cabin, facing +Z */}
                    <group position={[0, 2.4, -0.5]} rotation={[0.2, Math.PI, 0]}>
                        <mesh rotation={[0, 0, Math.PI / 2]}>
                            <cylinderGeometry args={[1.5, 0.8, 0.1, 16, 1, false, 0, Math.PI]} />
                            <meshStandardMaterial color="#008800" roughness={0.3} metalness={0.1} />
                        </mesh>
                        {/* Layers of Taj */}
                        <mesh position={[0, 0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
                            <cylinderGeometry args={[1.3, 0.7, 0.1, 16, 1, false, 0, Math.PI]} />
                            <meshStandardMaterial color="#e60000" roughness={0.3} metalness={0.1} />
                        </mesh>
                        {[-0.6, -0.3, 0, 0.3, 0.6].map((x, i) => (
                            <mesh key={i} position={[x * 2, 0.6, 0]} rotation={[0, 0, -x]}>
                                <boxGeometry args={[0.1, 0.8, 0.05]} />
                                <meshStandardMaterial color="#0ff" emissive="#0ff" emissiveIntensity={0.5} />
                            </mesh>
                        ))}
                    </group>
                </group>

                {/* === CARGO BED === at back of truck (+Z) */}
                <group ref={cargoRef} position={[0, 2.0, 1]}>
                    {/* Main Box */}
                    <mesh castShadow receiveShadow position={[0, 0.4, 0]}>
                        <boxGeometry args={[2.5, 3.0, 5.5]} />
                        <meshStandardMaterial color="#822700ff" roughness={0.9} />
                    </mesh>

                    {/* Prow/Lut (Overhang) - connects to cabin at -Z side */}
                    <mesh position={[0, 1.6, -3.2]}>
                        <boxGeometry args={[2.5, 0.8, 1.5]} />
                        <meshStandardMaterial color="#3b3b3b" roughness={0.3} metalness={0.1} />
                    </mesh>

                    {/* Rear Gate & Poetry - at back of cargo (+Z) */}
                    <group position={[0, 0.4, 2.76]}>
                        <mesh>
                            <boxGeometry args={[2.4, 2.8, 0.1]} />
                            <meshStandardMaterial color="#363636ff" roughness={0.3} metalness={0.1} />
                        </mesh>

                        {/* Brake/Tail Lights - facing +Z (toward following traffic) */}
                        <mesh position={[-1.0, -1.2, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
                            <cylinderGeometry args={[0.12, 0.12, 0.05, 16]} />
                            {isBraking ? (
                                <meshStandardMaterial color="#f00" emissive="#f00" emissiveIntensity={5} />
                            ) : (
                                <meshStandardMaterial color="#500" roughness={0.4} />
                            )}
                        </mesh>
                        <mesh position={[1.0, -1.2, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
                            <cylinderGeometry args={[0.12, 0.12, 0.05, 16]} />
                            {isBraking ? (
                                <meshStandardMaterial color="#f00" emissive="#f00" emissiveIntensity={5} />
                            ) : (
                                <meshStandardMaterial color="#500" roughness={0.4} />
                            )}
                        </mesh>
                        {/* Upper brake lights */}
                        <mesh position={[-1.0, 1.2, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
                            <cylinderGeometry args={[0.08, 0.08, 0.05, 16]} />
                            {isBraking ? (
                                <meshStandardMaterial color="#f00" emissive="#f00" emissiveIntensity={5} />
                            ) : (
                                <meshStandardMaterial color="#500" roughness={0.4} />
                            )}
                        </mesh>
                        <mesh position={[1.0, 1.2, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
                            <cylinderGeometry args={[0.08, 0.08, 0.05, 16]} />
                            {isBraking ? (
                                <meshStandardMaterial color="#f00" emissive="#f00" emissiveIntensity={5} />
                            ) : (
                                <meshStandardMaterial color="#500" roughness={0.4} />
                            )}
                        </mesh>

                        {/* Slate */}
                        <mesh position={[0, 0.5, 0.08]}>
                            <planeGeometry args={[2.0, 1.2]} />
                            <meshStandardMaterial color="#111" roughness={0.9} />
                        </mesh>

                        {/* Poetry Text - On rear gate, facing +Z (toward following traffic) */}
                        <Text
                            position={[0, 0.6, 0.12]}
                            rotation={[0, 0, 0]}
                            fontSize={0.30}
                            maxWidth={1.9}
                            textAlign="center"
                            color="#FFFF00"
                            outlineWidth={0.02}
                            outlineColor="#000000"
                            anchorX="center"
                            anchorY="middle"
                            font="https://fonts.gstatic.com/s/roboto/v30/KFOmCnqEu92Fr1Mu4mxP.ttf"
                        >
                            {slogan ? slogan.replace('/', '\n') : "LOADING..."}
                        </Text>

                        {/* Chains */}
                        {[-1, -0.6, -0.2, 0.2, 0.6, 1].map((x, i) => (
                            <group
                                key={i}
                                position={[x, -1.4, 0]}
                                ref={(el) => { if (el) chainRefs.current[i] = el; }}
                            >
                                <mesh position={[0, -0.25, 0]}>
                                    <cylinderGeometry args={[0.02, 0.02, 0.5]} />
                                    <meshStandardMaterial color="#cccccc" roughness={0.1} metalness={1.0} />
                                </mesh>
                                <mesh position={[0, -0.5, 0]}>
                                    <sphereGeometry args={[0.06]} />
                                    <meshStandardMaterial color="#e60000" roughness={0.3} metalness={0.1} />
                                </mesh>
                            </group>
                        ))}
                    </group>
                </group>

            </group>
        </group>
    );
};