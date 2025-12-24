import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Object3D } from 'three';
import { RoadSegmentData, M1_LANDMARKS } from '../types';
import { seededRandom } from '../utils/random';
import { createRng, hash32 } from '../utils/rng';
import { Text, shaderMaterial, Image, useGLTF } from '@react-three/drei';
import { extend } from '@react-three/fiber';
import { ProceduralVegetation } from './TerrainElements';

interface RoadProps {
    segment: RoadSegmentData;
    aiBillboards: string[];
    worldSeed: number;
}

// ... (AsphaltMaterial & WheatMaterial shaders remain the same)
// ... (shader declarations remain the same)



// === Custom Asphalt Shader ===
const AsphaltMaterial = shaderMaterial(
    {
        time: 0,
        color: new THREE.Color('#2a2a2a'),
        uGlobalZ: 0,
        uLength: 200
    },
    `
    varying vec2 vUv;
    varying vec3 vWorldPosition;
void main() {
    vUv = uv;
      vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`,
    `
    uniform float time;
    uniform vec3 color;
    uniform float uGlobalZ;
    uniform float uLength;
    varying vec2 vUv;
    varying vec3 vWorldPosition;

    float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

    float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
      float worldZ = vWorldPosition.z;
      float grain = noise(vec2(vUv.x * 100.0, worldZ * 0.5));
      float patches = noise(vec2(vUv.x * 5.0, worldZ * 0.05));
      float oil = noise(vec2(vUv.x * 2.0 + 10.0, worldZ * 0.02 + 5.0));
      
      vec3 finalColor = color;
    finalColor *= (0.8 + 0.3 * grain);
    finalColor = mix(finalColor, finalColor * 1.2, smoothstep(0.4, 0.6, patches));
    finalColor = mix(finalColor, finalColor * 0.7, smoothstep(0.6, 0.8, oil));

    gl_FragColor = vec4(finalColor, 1.0);

    // Lane Markers
    float laneWidth = 0.01; // Thinner lines
    
    // Center Line (Dashed)
    float centerDist = abs(vUv.x - 0.5);
    float centerLine = smoothstep(laneWidth + 0.005, laneWidth, centerDist);
    float dash = step(0.5, fract(worldZ * 0.05)); // 20m repeat
    centerLine *= dash;
    
    // Side Lines (Solid)
    float sideDistLeft = abs(vUv.x - 0.02);
    float sideDistRight = abs(vUv.x - 0.98);
    float sideLine = smoothstep(laneWidth + 0.005, laneWidth, sideDistLeft) + smoothstep(laneWidth + 0.005, laneWidth, sideDistRight);
    
    vec3 markerColor = vec3(0.9, 0.9, 0.9); // Off-white
    vec3 sideColor = vec3(1.0, 0.8, 0.0); // Yellowish
    
    finalColor = mix(finalColor, markerColor, centerLine);
    finalColor = mix(finalColor, sideColor, sideLine);
    
    gl_FragColor = vec4(finalColor, 1.0);
}
`
);

const WheatMaterial = shaderMaterial(
    {
        time: 0,
        colorBase: new THREE.Color('#e0c068'),
        colorTip: new THREE.Color('#ffebb0'),
        uLayer: 0,
    },
    `
      varying vec2 vUv;
      varying vec3 vPos;
      uniform float time;
      uniform float uLayer;

void main() {
    vUv = uv;
    vPos = position;
        vec3 pos = position;
        float wind = sin(time * 1.5 + pos.x * 0.1 + pos.z * 0.1) * 0.5;
        float windGust = sin(time * 0.8 + pos.x * 0.05) * 1.0;
        float sway = (wind + windGust) * (uLayer * uLayer) * 2.0;
    pos.x += sway;
    pos.z += sway * 0.5;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`,
    `
      uniform vec3 colorBase;
      uniform vec3 colorTip;
      uniform float uLayer;
      varying vec2 vUv;
      
      float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
        float n = hash(vUv * vec2(200.0, 200.0));
        float threshold = 0.2 + (uLayer * 0.75);
    if (n < threshold) discard;
        vec3 color = mix(colorBase, colorTip, uLayer);
    if (uLayer < 0.2) color *= 0.7;
    gl_FragColor = vec4(color, 1.0);
}
`
);

extend({ AsphaltMaterial, WheatMaterial });

declare module "@react-three/fiber" {
    interface ThreeElements {
        asphaltMaterial: any;
        wheatMaterial: any;
    }
}



// === Components ===

const SideBarrier = ({ position, length }: { position: [number, number, number], length: number }) => {
    return (
        <group position={position}>
            <mesh position={[0, 0.6, length / 2]} castShadow receiveShadow>
                <boxGeometry args={[0.5, 1.2, length]} />
                <meshStandardMaterial color="#b0b0b0" roughness={0.8} />
            </mesh>
        </group>
    )
}

const CatEyes = ({ position, length }: { position: [number, number, number], length: number }) => {
    return (
        <group position={position}>
            {Array.from({ length: Math.floor(length / 10) }).map((_, i) => (
                <mesh key={i} position={[0, 0.08, i * 10 + 5]}>
                    <boxGeometry args={[0.15, 0.05, 0.15]} />
                    <meshStandardMaterial color="white" emissive="white" emissiveIntensity={2} />
                </mesh>
            ))}
        </group>
    )
}

const WheatField = ({ position, width, length, seed, color = "#d4b85e" }: { position: [number, number, number], width: number, length: number, seed: number, layers?: number, color?: string }) => {
    const wheatRef = useRef<THREE.InstancedMesh>(null);
    const headRef = useRef<THREE.InstancedMesh>(null);
    
    // MUCH denser wheat - 4200+ stalks per field (40% increase)
    const wheatCount = Math.min(4200, Math.floor((width * length) / 2));
    
    // Generate wheat stalk positions using grid with jitter to avoid overlap
    const wheatData = useMemo(() => {
        const items = [];
        const spacing = Math.sqrt((width * length) / wheatCount); // Average spacing
        const cols = Math.floor(width / spacing);
        const rows = Math.floor(length / spacing);

        let idx = 0;
        
        for (let col = 0; col < cols; col++) {
            for (let row = 0; row < rows; row++) {
                const rng = createRng(hash32(seed >>> 0, idx >>> 0));
                // Grid position with random jitter
                const baseX = (col / cols - 0.5) * width;
                const baseZ = (row / rows - 0.5) * length;
                const jitterX = (rng.float() - 0.5) * spacing * 0.8;
                const jitterZ = (rng.float() - 0.5) * spacing * 0.8;
                
                const x = baseX + jitterX;
                const z = baseZ + jitterZ;
                const height = 0.6 + rng.float() * 0.5; // 0.6-1.1m tall
                const rot = rng.float() * Math.PI * 2;
                const tilt = (rng.float() - 0.5) * 0.25;
                const stalkShade = 0.6 + rng.float() * 0.3;
                const headTint = rng.float();
                items.push({ x, z, height, rot, tilt, stalkShade, headTint });
                idx++;
            }
        }
        return items;
    }, [width, length, wheatCount, seed]);
    
    useLayoutEffect(() => {
        const tempObject = new Object3D();
        
        wheatData.forEach((w, i) => {
            // Stalk
            tempObject.position.set(w.x, w.height / 2, w.z);
            tempObject.rotation.set(w.tilt, w.rot, 0);
            tempObject.scale.set(1, w.height, 1);
            tempObject.updateMatrix();
            if (wheatRef.current) {
                wheatRef.current.setMatrixAt(i, tempObject.matrix);
                // Vary stalk color
                const stalkColor = new THREE.Color(color).multiplyScalar(w.stalkShade);
                wheatRef.current.setColorAt(i, stalkColor);
            }
            
            // Wheat head (grain)
            tempObject.position.set(w.x, w.height + 0.1, w.z);
            tempObject.rotation.set(w.tilt + 0.1, w.rot, 0);
            tempObject.scale.set(1, 1, 1);
            tempObject.updateMatrix();
            if (headRef.current) {
                headRef.current.setMatrixAt(i, tempObject.matrix);
                // Vary head color - golden yellow
                const headColor = new THREE.Color("#e8c547").lerp(new THREE.Color("#d4a84b"), w.headTint);
                headRef.current.setColorAt(i, headColor);
            }
        });
        
        if (wheatRef.current) {
            wheatRef.current.instanceMatrix.needsUpdate = true;
            if (wheatRef.current.instanceColor) wheatRef.current.instanceColor.needsUpdate = true;
        }
        if (headRef.current) {
            headRef.current.instanceMatrix.needsUpdate = true;
            if (headRef.current.instanceColor) headRef.current.instanceColor.needsUpdate = true;
        }
    }, [wheatData, color]);
    
    // Animate wheat swaying
    useFrame((state) => {
        if (wheatRef.current && headRef.current) {
            const tempObject = new Object3D();
            const time = state.clock.elapsedTime;
            
            wheatData.forEach((w, i) => {
                const windSway = Math.sin(time * 1.5 + w.x * 0.1 + w.z * 0.1) * 0.05;
                
                // Update stalk
                tempObject.position.set(w.x, w.height / 2, w.z);
                tempObject.rotation.set(w.tilt + windSway, w.rot, windSway * 0.5);
                tempObject.scale.set(1, w.height, 1);
                tempObject.updateMatrix();
                wheatRef.current!.setMatrixAt(i, tempObject.matrix);
                
                // Update head
                tempObject.position.set(w.x + windSway * 0.3, w.height + 0.1, w.z);
                tempObject.rotation.set(w.tilt + windSway * 1.5 + 0.1, w.rot, windSway);
                tempObject.scale.set(1, 1, 1);
                tempObject.updateMatrix();
                headRef.current!.setMatrixAt(i, tempObject.matrix);
            });
            
            wheatRef.current.instanceMatrix.needsUpdate = true;
            headRef.current.instanceMatrix.needsUpdate = true;
        }
    });
    
    return (
        <group position={position}>
            {/* Ground base */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
                <planeGeometry args={[width, length]} />
                <meshStandardMaterial color="#8B7355" roughness={1} />
            </mesh>
            
            {/* Wheat stalks - thin cylinders */}
            <instancedMesh ref={wheatRef} args={[undefined, undefined, wheatCount]}>
                <cylinderGeometry args={[0.01, 0.015, 1, 4]} />
                <meshStandardMaterial />
            </instancedMesh>
            
            {/* Wheat heads - elongated spheres */}
            <instancedMesh ref={headRef} args={[undefined, undefined, wheatCount]}>
                <capsuleGeometry args={[0.03, 0.12, 4, 6]} />
                <meshStandardMaterial />
            </instancedMesh>
        </group>
    )
}

// SpeedLimitSign moved to sign section below

const SpeedRadar = ({ position }: { position: [number, number, number] }) => {
    return (
        <group position={position}>
            {/* Pole */}
            <mesh position={[0, 1.5, 0]} castShadow>
                <cylinderGeometry args={[0.15, 0.15, 3]} />
                <meshStandardMaterial color="#333" />
            </mesh>
            {/* Camera Box */}
            <mesh position={[0, 3, 0]}>
                <boxGeometry args={[0.6, 0.8, 0.4]} />
                <meshStandardMaterial color="#ddd" />
            </mesh>
            {/* Lens - faces toward approaching traffic (+Z) */}
            <mesh position={[0, 3.2, 0.21]}>
                <circleGeometry args={[0.15, 16]} />
                <meshBasicMaterial color="#111" />
            </mesh>
            {/* Flash Unit */}
            <mesh position={[0, 2.8, 0.21]}>
                <boxGeometry args={[0.3, 0.2, 0.05]} />
                <meshBasicMaterial color="#ffffaa" />
            </mesh>
        </group>
    )
}

// === UPDATED SERVICE STATION AREA ===
const ServiceArea = ({ position }: { position: [number, number, number] }) => {
    const ringRef = useRef<THREE.Mesh>(null);
    useFrame((state) => {
        if (ringRef.current) {
            ringRef.current.rotation.z += 0.01;
            const s = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.1;
            ringRef.current.scale.set(s, s, 1);
        }
    });

    return (
        <group position={position}>
            {/* ========== CURVED SERVICE ROAD FROM HIGHWAY ========== */}
            {/* The service road curves smoothly from highway (at -120 X relative) to station entrance */}
            {/* Curved road segments - creates a natural flowing curve */}
            
            {/* Segment 1: Start from highway edge, angled slightly */}
            <mesh rotation={[-Math.PI / 2, 0, Math.PI * 0.08]} position={[-95, 0.04, 60]} receiveShadow>
                <planeGeometry args={[55, 18]} />
                <meshStandardMaterial color="#333" roughness={0.9} />
            </mesh>
            
            {/* Segment 2: Middle curve section */}
            <mesh rotation={[-Math.PI / 2, 0, Math.PI * 0.15]} position={[-70, 0.04, 35]} receiveShadow>
                <planeGeometry args={[45, 18]} />
                <meshStandardMaterial color="#333" roughness={0.9} />
            </mesh>
            
            {/* Segment 3: Final approach to entrance - straightens out */}
            <mesh rotation={[-Math.PI / 2, 0, Math.PI * 0.05]} position={[-55, 0.04, 10]} receiveShadow>
                <planeGeometry args={[30, 20]} />
                <meshStandardMaterial color="#333" roughness={0.9} />
            </mesh>
            
            {/* Curved lane markings - yellow center line following the curve */}
            <mesh rotation={[-Math.PI / 2, 0, Math.PI * 0.08]} position={[-95, 0.05, 60]}>
                <planeGeometry args={[53, 0.3]} />
                <meshBasicMaterial color="#ffff00" />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, Math.PI * 0.15]} position={[-70, 0.05, 35]}>
                <planeGeometry args={[43, 0.3]} />
                <meshBasicMaterial color="#ffff00" />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, Math.PI * 0.05]} position={[-55, 0.05, 10]}>
                <planeGeometry args={[28, 0.3]} />
                <meshBasicMaterial color="#ffff00" />
            </mesh>
            
            {/* Edge markings for curved road */}
            <mesh rotation={[-Math.PI / 2, 0, Math.PI * 0.08]} position={[-95, 0.05, 68]}>
                <planeGeometry args={[55, 0.4]} />
                <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, Math.PI * 0.08]} position={[-95, 0.05, 52]}>
                <planeGeometry args={[55, 0.4]} />
                <meshBasicMaterial color="#ffffff" />
            </mesh>

            {/* ========== MAIN PARKING LOT ========== */}
            {/* Main Asphalt Parking Lot */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} receiveShadow>
                <planeGeometry args={[120, 180]} />
                <meshStandardMaterial color="#333" roughness={0.9} />
            </mesh>

            {/* Perimeter Curb */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
                <planeGeometry args={[122, 182]} />
                <meshStandardMaterial color="#888" />
            </mesh>

            {/* ========== BOUNDARY WALLS ========== */}
            <group>
                {/* Back Wall (far from highway, toward -Z) */}
                <mesh position={[0, 1.9, -91]} castShadow>
                    <boxGeometry args={[122, 4, 1]} />
                    <meshStandardMaterial color="#a0522d" roughness={0.8} />
                </mesh>
                
                {/* Right Wall (solid - away from highway, toward +X) */}
                <mesh position={[61, 1.9, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
                    <boxGeometry args={[182, 4, 1]} />
                    <meshStandardMaterial color="#a0522d" roughness={0.8} />
                </mesh>
                
                {/* Front Wall (toward highway +Z, with gap for entrance) */}
                {/* Front wall left part */}
                <mesh position={[-20, 1.9, 91]} castShadow>
                    <boxGeometry args={[40, 4, 1]} />
                    <meshStandardMaterial color="#a0522d" roughness={0.8} />
                </mesh>
                {/* Front wall right part */}
                <mesh position={[40, 1.9, 91]} castShadow>
                    <boxGeometry args={[40, 4, 1]} />
                    <meshStandardMaterial color="#a0522d" roughness={0.8} />
                </mesh>

                {/* Left Wall - WITH ENTRANCE GAP (facing highway/service road, toward -X) */}
                {/* Left wall part 1 (Back portion, toward -Z) */}
                <mesh position={[-61, 1.9, -53]} rotation={[0, Math.PI / 2, 0]} castShadow>
                    <boxGeometry args={[76, 4, 1]} />
                    <meshStandardMaterial color="#a0522d" roughness={0.8} />
                </mesh>
                {/* Left wall part 2 (Front portion, toward +Z) - shorter to align with curved road */}
                <mesh position={[-61, 1.9, 65]} rotation={[0, Math.PI / 2, 0]} castShadow>
                    <boxGeometry args={[52, 4, 1]} />
                    <meshStandardMaterial color="#a0522d" roughness={0.8} />
                </mesh>

                {/* ========== ENTRANCE AREA ========== */}
                {/* Entrance asphalt (connects curved service road to parking lot) */}
                <mesh position={[-50, 0.06, -10]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[25, 40]} />
                    <meshStandardMaterial color="#333" roughness={0.9} />
                </mesh>

                {/* Entrance Yellow Stripes */}
                <mesh position={[-55, 0.07, 8]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[15, 1]} />
                    <meshBasicMaterial color="#ffff00" />
                </mesh>
                <mesh position={[-55, 0.07, -28]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[15, 1]} />
                    <meshBasicMaterial color="#ffff00" />
                </mesh>
                
                {/* Entrance Sign */}
                <group position={[-61, 0, 38]}>
                    <mesh position={[0, 3, 0]}>
                        <cylinderGeometry args={[0.2, 0.2, 6]} />
                        <meshStandardMaterial color="#333" />
                    </mesh>
                    <mesh position={[0, 5.5, 0]} rotation={[0, Math.PI / 2, 0]}>
                        <boxGeometry args={[8, 2, 0.2]} />
                        <meshStandardMaterial color="#003366" />
                    </mesh>
                    <Text position={[0, 5.5, 0.2]} rotation={[0, Math.PI / 2, 0]} fontSize={0.8} color="white">
                        ENTRANCE →
                    </Text>
                </group>
            </group>

            {/* Main Building (Tuck Shop & Restaurant) */}
            <group position={[0, 0, -60]}>
                {/* Main Block */}
                <mesh position={[0, 5, 0]} castShadow>
                    <boxGeometry args={[50, 10, 20]} />
                    <meshStandardMaterial color="#f0f0f0" />
                </mesh>
                {/* Entrance Awning */}
                <mesh position={[0, 4, 12]}>
                    <boxGeometry args={[20, 1, 6]} />
                    <meshStandardMaterial color="#003366" />
                </mesh>
                {/* Pillars */}
                <mesh position={[-8, 2, 14]}><cylinderGeometry args={[0.5, 0.5, 4]} /><meshStandardMaterial color="#ccc" /></mesh>
                <mesh position={[8, 2, 14]}><cylinderGeometry args={[0.5, 0.5, 4]} /><meshStandardMaterial color="#ccc" /></mesh>

                {/* Signage - faces toward highway (toward +Z camera) */}
                <mesh position={[0, 8, 10.1]}>
                    <planeGeometry args={[40, 4]} />
                    <meshStandardMaterial color="#003366" />
                </mesh>
                <Text position={[0, 8, 10.2]} fontSize={2} color="white" font="https://fonts.gstatic.com/s/roboto/v18/KFOmCnqEu92Fr1Mu4mxM.woff">
                    SERVICE AREA & RESTAURANT
                </Text>

                {/* Shop Door */}
                <mesh position={[0, 2.5, 10.1]}>
                    <planeGeometry args={[6, 5]} />
                    <meshStandardMaterial color="#111" />
                </mesh>

                {/* Shop Interior - Aisles */}
                <group position={[0, 0, 0]}>
                    {/* Aisle 1 */}
                    <mesh position={[-15, 2.5, 0]}>
                        <boxGeometry args={[2, 5, 15]} />
                        <meshStandardMaterial color="#8B4513" />
                    </mesh>
                    {/* Aisle 2 */}
                    <mesh position={[-5, 2.5, 0]}>
                        <boxGeometry args={[2, 5, 15]} />
                        <meshStandardMaterial color="#8B4513" />
                    </mesh>
                    {/* Aisle 3 */}
                    <mesh position={[5, 2.5, 0]}>
                        <boxGeometry args={[2, 5, 15]} />
                        <meshStandardMaterial color="#8B4513" />
                    </mesh>
                    {/* Counter */}
                    <mesh position={[15, 2, 0]}>
                        <boxGeometry args={[4, 2, 10]} />
                        <meshStandardMaterial color="#ccc" />
                    </mesh>
                </group>

                {/* Interaction Zone */}
                <group position={[0, 0.1, 18]}>
                    <mesh rotation={[-Math.PI / 2, 0, 0]} ref={ringRef}>
                        <ringGeometry args={[3, 3.5, 32]} />
                        <meshBasicMaterial color="#00ff00" transparent opacity={0.6} />
                    </mesh>
                    <Text position={[0, 2, 0]} fontSize={0.8} color="#00ff00" outlineWidth={0.05} outlineColor="black">
                        SHOP HERE
                    </Text>
                </group>
            </group>

            {/* PSO Fuel Pumps */}
            <group position={[0, 0, 20]}>
                {/* Canopy */}
                <mesh position={[0, 8, 0]}>
                    <boxGeometry args={[40, 1, 15]} />
                    <meshStandardMaterial color="#009900" /> {/* PSO Green */}
                </mesh>
                {/* Pillars */}
                <mesh position={[-15, 4, 0]}><cylinderGeometry args={[0.5, 0.5, 8]} /><meshStandardMaterial color="#ccc" /></mesh>
                <mesh position={[15, 4, 0]}><cylinderGeometry args={[0.5, 0.5, 8]} /><meshStandardMaterial color="#ccc" /></mesh>

                {/* Pumps */}
                <mesh position={[-8, 1.5, 0]}>
                    <boxGeometry args={[2, 3, 1]} />
                    <meshStandardMaterial color="white" />
                </mesh>
                <mesh position={[8, 1.5, 0]}>
                    <boxGeometry args={[2, 3, 1]} />
                    <meshStandardMaterial color="white" />
                </mesh>
                <mesh position={[0, 1.5, 0]}>
                    <boxGeometry args={[2, 3, 1]} />
                    <meshStandardMaterial color="white" />
                </mesh>

                {/* PSO Sign - faces toward highway */}
                <group position={[0, 9, 8]}>
                    <mesh>
                        <boxGeometry args={[10, 3, 0.5]} />
                        <meshStandardMaterial color="white" />
                    </mesh>
                    <Text position={[0, 0, 0.3]} fontSize={2} color="#009900" font="https://fonts.gstatic.com/s/roboto/v18/KFOmCnqEu92Fr1Mu4mxM.woff">
                        PSO
                    </Text>
                </group>
            </group>

            {/* Masjid (Mosque) - Moved to side */}
            <group position={[-40, 0, -40]}>
                <mesh position={[0, 4, 0]} castShadow>
                    <boxGeometry args={[15, 8, 15]} />
                    <meshStandardMaterial color="white" />
                </mesh>
                <mesh position={[0, 8, 0]} castShadow>
                    <sphereGeometry args={[5]} />
                    <meshStandardMaterial color="white" />
                </mesh>
                {/* Minarets */}
                <mesh position={[7, 8, 7]} castShadow><cylinderGeometry args={[0.8, 0.8, 16]} /><meshStandardMaterial color="white" /></mesh>
                <mesh position={[-7, 8, 7]} castShadow><cylinderGeometry args={[0.8, 0.8, 16]} /><meshStandardMaterial color="white" /></mesh>
                <mesh position={[7, 8, -7]} castShadow><cylinderGeometry args={[0.8, 0.8, 16]} /><meshStandardMaterial color="white" /></mesh>
                <mesh position={[-7, 8, -7]} castShadow><cylinderGeometry args={[0.8, 0.8, 16]} /><meshStandardMaterial color="white" /></mesh>
            </group>

            {/* Restrooms Block */}
            <group position={[40, 0, -50]}>
                <mesh position={[0, 3, 0]} castShadow>
                    <boxGeometry args={[20, 6, 10]} />
                    <meshStandardMaterial color="#e0e0e0" />
                </mesh>
                <Text position={[0, 4, 5.1]} fontSize={1} color="black">RESTROOMS</Text>
                <mesh position={[-5, 1.5, 5.1]}><planeGeometry args={[2, 3]} /><meshStandardMaterial color="#333" /></mesh>
                <mesh position={[5, 1.5, 5.1]}><planeGeometry args={[2, 3]} /><meshStandardMaterial color="#333" /></mesh>
            </group>

            {/* Fuel Pumps Island */}
            <group position={[30, 0, 30]}>
                <mesh position={[0, 6, 0]} castShadow>
                    <boxGeometry args={[24, 1, 12]} />
                    <meshStandardMaterial color="#006600" />
                </mesh>
                <mesh position={[-10, 3, 0]}><cylinderGeometry args={[0.5, 0.5, 6]} /><meshStandardMaterial color="#ccc" /></mesh>
                <mesh position={[10, 3, 0]}><cylinderGeometry args={[0.5, 0.5, 6]} /><meshStandardMaterial color="#ccc" /></mesh>

                {[-6, 0, 6].map((x, i) => (
                    <group key={i} position={[x, 0, 0]}>
                        <mesh position={[0, 1.5, 0]} castShadow>
                            <boxGeometry args={[1.5, 3, 1]} />
                            <meshStandardMaterial color="#f0f0f0" />
                        </mesh>
                        <Text position={[0, 2.5, 0.52]} fontSize={0.3} color="yellow">DIESEL</Text>
                    </group>
                ))}
            </group>

            {/* Truck Parking Area */}
            <group position={[-35, 0, 40]}>
                {/* Parking Lines */}
                {[-1, 0, 1].map(i => (
                    <group key={i} position={[0, 0, i * 15]}>
                        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
                            <planeGeometry args={[12, 8]} />
                            <meshBasicMaterial color="black" />
                        </mesh>
                        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
                            <planeGeometry args={[12.2, 8.2]} />
                            <meshBasicMaterial color="white" />
                        </mesh>
                        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]}>
                            <planeGeometry args={[11.8, 7.8]} />
                            <meshBasicMaterial color="#333" />
                        </mesh>
                        <Text position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={1.5} color="yellow">TRUCK</Text>
                    </group>
                ))}
            </group>

            {/* Car Parking Lines */}
            <group position={[0, 0, 0]}>
                {[-2, -1, 0, 1, 2].map(i => (
                    <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[i * 8, 0.07, -10]}>
                        <planeGeometry args={[0.2, 10]} />
                        <meshBasicMaterial color="white" />
                    </mesh>
                ))}
            </group>


            {/* Decorative Greenery */}
            {[[-50, 10], [-50, -10], [50, 10], [50, -10], [0, -30]].map((pos, i) => (
                <group key={i} position={[pos[0], 0, pos[1]]}>
                    <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                        <circleGeometry args={[3, 32]} />
                        <meshStandardMaterial color="#2d4c1e" />
                    </mesh>
                    <mesh position={[0, 2, 0]}>
                        <cylinderGeometry args={[0.2, 0.4, 4]} />
                        <meshStandardMaterial color="#5d4037" />
                    </mesh>
                    <mesh position={[0, 5, 0]}>
                        <sphereGeometry args={[2.5, 8, 8]} />
                        <meshStandardMaterial color="#1a472a" roughness={0.9} />
                    </mesh>
                </group>
            ))}

            {/* Street Lights */}
            {[[-55, -80], [55, -80], [-55, 0], [55, 0], [-55, 80], [55, 80]].map((pos, i) => (
                <group key={i} position={[pos[0], 0, pos[1]]}>
                    <mesh position={[0, 6, 0]}><cylinderGeometry args={[0.2, 0.2, 12]} /><meshStandardMaterial color="#555" /></mesh>
                    <mesh position={[2, 11, 0]}><boxGeometry args={[4, 0.5, 1]} /><meshStandardMaterial color="#555" /></mesh>
                    <pointLight position={[3, 10, 0]} intensity={5} distance={40} color="#ffaa00" />
                </group>
            ))}

            {/* Access Road to Highway */}
            <mesh rotation={[-Math.PI / 2, 0, Math.PI / 6]} position={[65, 0.04, 100]}>
                <planeGeometry args={[8, 60]} />
                <meshStandardMaterial color="#2a2a2a" roughness={0.9} />
            </mesh>

            {/* Service Area Entrance Sign - faces approaching traffic from highway (+Z) */}
            <group position={[60, 0, 160]}>
                <mesh position={[0, 5, 0]}>
                    <cylinderGeometry args={[0.3, 0.3, 10]} />
                    <meshStandardMaterial color="#666" />
                </mesh>
                <mesh position={[0, 9, 0]}>
                    <boxGeometry args={[8, 3, 0.3]} />
                    <meshStandardMaterial color="#003366" />
                </mesh>
                <Text position={[0, 9, 0.2]} fontSize={0.8} color="white">
                    SERVICE AREA
                </Text>
                <Text position={[0, 8, 0.2]} fontSize={0.4} color="yellow">
                    FUEL • FOOD • REST
                </Text>
            </group>
        </group>
    )
}

// ... (Billboard, HighwaySign, PoliceCar, Minar, RockFormation, Vegetation remain the same)

// Re-declare these for file completeness if they were in previous file content
const Billboard = ({ position, texture, text, color, side = 1 }: { position: [number, number, number], texture?: string, text: string, color: string, side?: number }) => {
    // Rotate billboard to face traffic (coming from +Z direction)
    // If on right side (side=1), face left. If on left side (side=-1), face right
    const faceRoad = side > 0 ? Math.PI : 0;
    
    return (
        <group position={position} rotation={[0, faceRoad, 0]}>
            {/* Pole */}
            <mesh position={[0, 4, 0]} castShadow>
                <cylinderGeometry args={[0.3, 0.3, 8]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            {/* Board */}
            <mesh position={[0, 6.5, -0.2]}>
                <boxGeometry args={[8, 4.5, 0.2]} />
                <meshStandardMaterial color="white" />
            </mesh>
            {/* Content */}
            {texture ? (
                <Image url={texture} position={[0, 6.5, 0.31]} scale={[7.8, 4.3]} transparent />
            ) : (
                <Text
                    position={[0, 6.5, 0.31]}
                    fontSize={0.8}
                    color={color || "black"}
                    maxWidth={7}
                    textAlign="center"
                    anchorX="center"
                    anchorY="middle"
                >
                    {text}
                </Text>
            )}
        </group>
    )
}

const SpeedCamera = ({ position, onFlash }: { position: [number, number, number], onFlash?: () => void }) => {
    // Modern speed camera design based on reference image
    // Gray/silver post with black camera housing and white display panel
    return (
        <group position={position}>
            {/* Main vertical pole - thick gray post */}
            <mesh position={[0, 3, 0]} castShadow>
                <boxGeometry args={[0.4, 6, 0.4]} />
                <meshStandardMaterial color="#6b6b6b" metalness={0.4} roughness={0.6} />
            </mesh>
            
            {/* Camera housing - black box on top facing traffic */}
            <group position={[0, 5.5, -0.4]}>
                {/* Outer frame - gray border */}
                <mesh>
                    <boxGeometry args={[1.4, 1.4, 0.15]} />
                    <meshStandardMaterial color="#888888" metalness={0.3} />
                </mesh>
                {/* Inner black camera area */}
                <mesh position={[0, 0, 0.08]}>
                    <boxGeometry args={[1.1, 1.1, 0.05]} />
                    <meshStandardMaterial color="#1a1a1a" />
                </mesh>
                {/* Camera lens - center */}
                <mesh position={[0, 0, 0.12]}>
                    <boxGeometry args={[0.5, 0.4, 0.08]} />
                    <meshStandardMaterial color="#333333" />
                </mesh>
            </group>
            
            {/* White display panel below camera - shows speed info */}
            <mesh position={[0, 4, 0.25]}>
                <boxGeometry args={[1.2, 0.8, 0.1]} />
                <meshStandardMaterial color="#f5f5f5" />
            </mesh>
            
            {/* Speed limit display text area */}
            <mesh position={[0, 4, 0.31]}>
                <boxGeometry args={[0.9, 0.5, 0.02]} />
                <meshStandardMaterial color="#333" />
            </mesh>
            
            {/* Flash unit on top */}
            <mesh position={[0, 6.3, 0.2]}>
                <boxGeometry args={[0.8, 0.3, 0.3]} />
                <meshStandardMaterial color="#dddddd" />
            </mesh>
        </group>
    )
}

// Simple geometry-based Road Cone (more performant than GLB for many instances)
const RoadCone = ({ position }: { position: [number, number, number] }) => {
    return (
        <group position={position}>
            <mesh position={[0, 0.3, 0]}>
                <cylinderGeometry args={[0.1, 0.25, 0.6, 8]} />
                <meshStandardMaterial color="#ff6600" />
            </mesh>
            {/* White stripe */}
            <mesh position={[0, 0.4, 0]}>
                <cylinderGeometry args={[0.12, 0.15, 0.15, 8]} />
                <meshStandardMaterial color="#fff" />
            </mesh>
            <mesh position={[0, 0.05, 0]}>
                <boxGeometry args={[0.35, 0.08, 0.35]} />
                <meshStandardMaterial color="#222" />
            </mesh>
        </group>
    )
}

// Simple geometry-based Traffic Barrier
const TrafficBarrier = ({ position, rotation = [0, 0, 0] }: { position: [number, number, number], rotation?: [number, number, number] }) => {
    return (
        <group position={position} rotation={rotation}>
            {/* Main barrier body - orange/white stripes */}
            <mesh position={[0, 0.5, 0]}>
                <boxGeometry args={[2, 0.8, 0.3]} />
                <meshStandardMaterial color="#ff6600" />
            </mesh>
            {/* White stripe */}
            <mesh position={[0, 0.5, 0.16]}>
                <boxGeometry args={[1.8, 0.25, 0.02]} />
                <meshStandardMaterial color="#fff" />
            </mesh>
            {/* Legs */}
            <mesh position={[-0.7, 0.15, 0]}>
                <boxGeometry args={[0.1, 0.3, 0.4]} />
                <meshStandardMaterial color="#333" />
            </mesh>
            <mesh position={[0.7, 0.15, 0]}>
                <boxGeometry args={[0.1, 0.3, 0.4]} />
                <meshStandardMaterial color="#333" />
            </mesh>
        </group>
    )
}

// Speed Radar Warning Sign
const SpeedRadarSign = ({ position }: { position: [number, number, number] }) => {
    return (
        <group position={position}>
            {/* Pole */}
            <mesh position={[0, 2, 0]} castShadow>
                <cylinderGeometry args={[0.1, 0.1, 4]} />
                <meshStandardMaterial color="#666" metalness={0.5} roughness={0.3} />
            </mesh>
            {/* Sign board - yellow diamond */}
            <mesh position={[0, 3.8, 0]} rotation={[0, 0, Math.PI / 4]}>
                <boxGeometry args={[1.2, 1.2, 0.1]} />
                <meshStandardMaterial color="#ffcc00" />
            </mesh>
            {/* Camera/Radar icon (simplified) */}
            <mesh position={[0, 3.8, 0.06]}>
                <boxGeometry args={[0.4, 0.3, 0.05]} />
                <meshStandardMaterial color="#111" />
            </mesh>
            <mesh position={[0.25, 3.8, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.08, 0.1, 0.1, 8]} />
                <meshStandardMaterial color="#333" />
            </mesh>
            {/* "SPEED CHECK" text below */}
            <Text
                position={[0, 3.2, 0.06]}
                fontSize={0.15}
                color="#111"
                anchorX="center"
                anchorY="middle"
            >
                SPEED CHECK
            </Text>
        </group>
    );
};

// Construction Zone - covers one lane for this segment (200m), with cones and barriers
const ConstructionZone = ({ position, lane = 1, isStart = false }: { position: [number, number, number], lane?: number, isStart?: boolean }) => {
    // Lane positions: Left lane = -7.6, Center = 0, Right = 7.6
    const laneX = lane === 0 ? -7.6 : lane === 1 ? 0 : 7.6;
    const length = 200; // Each segment is 200m
    
    return (
        <group position={position}>
            {/* Warning signs only at the start of construction zone */}
            {isStart && (
                <>
                    {/* Speed radar warning sign before construction zone */}
                    <SpeedRadarSign position={[laneX + 8, 0, -30]} />
                    
                    {/* "CONSTRUCTION ZONE" sign */}
                    <group position={[laneX + 10, 0, -15]}>
                        <mesh position={[0, 2.5, 0]} castShadow>
                            <cylinderGeometry args={[0.08, 0.08, 5]} />
                            <meshStandardMaterial color="#888" />
                        </mesh>
                        <mesh position={[0, 4.5, 0]}>
                            <boxGeometry args={[2.5, 0.8, 0.1]} />
                            <meshStandardMaterial color="#ff6600" />
                        </mesh>
                        <Text
                            position={[0, 4.5, 0.06]}
                            fontSize={0.2}
                            color="#fff"
                            anchorX="center"
                            anchorY="middle"
                            fontWeight="bold"
                        >
                            CONSTRUCTION ZONE
                        </Text>
                    </group>
                    
                    {/* Reduce Speed sign */}
                    <group position={[laneX - 8, 0, -10]}>
                        <mesh position={[0, 2, 0]} castShadow>
                            <cylinderGeometry args={[0.08, 0.08, 4]} />
                            <meshStandardMaterial color="#888" />
                        </mesh>
                        <mesh position={[0, 3.8, 0]}>
                            <circleGeometry args={[0.6, 32]} />
                            <meshStandardMaterial color="#fff" />
                        </mesh>
                        <mesh position={[0, 3.8, 0.02]}>
                            <ringGeometry args={[0.45, 0.58, 32]} />
                            <meshStandardMaterial color="#cc0000" />
                        </mesh>
                        <Text
                            position={[0, 3.8, 0.03]}
                            fontSize={0.3}
                            color="#111"
                            anchorX="center"
                            anchorY="middle"
                            fontWeight="bold"
                        >
                            60
                        </Text>
                    </group>
                    
                    {/* Entry barrier */}
                    <TrafficBarrier position={[laneX, 0, 5]} rotation={[0, Math.PI / 2, 0]} />
                </>
            )}
            
            {/* Cones along the lane edges - every 25m */}
            {[25, 50, 75, 100, 125, 150, 175].map((z) => (
                <React.Fragment key={z}>
                    <RoadCone position={[laneX - 3, 0, z]} />
                    <RoadCone position={[laneX + 3, 0, z]} />
                </React.Fragment>
            ))}
            
            {/* Middle barrier */}
            <TrafficBarrier position={[laneX, 0, 100]} rotation={[0, Math.PI / 2, 0]} />
            
            {/* Orange/white striped marking on road to indicate closed lane */}
            {Array.from({ length: 12 }).map((_, i) => (
                <mesh key={`stripe${i}`} rotation={[-Math.PI / 2, 0, Math.PI / 6]} position={[laneX, 0.17, i * 16 + 10]}>
                    <planeGeometry args={[5, 1]} />
                    <meshStandardMaterial color={i % 2 === 0 ? '#ff6600' : '#fff'} />
                </mesh>
            ))}
        </group>
    );
};

interface RoadSignProps {
    position: [number, number, number];
    text: string;
    subText: string;
    text2?: string;
    subText2?: string;
    text3?: string;
    subText3?: string;
    boardCount?: number;
}

const RoadSign = ({ position, text, subText, text2 = "", subText2 = "", text3 = "", subText3 = "", boardCount = 1 }: RoadSignProps) => {
    // Increased height by 30% (pillars from 9 to 11.7, beam from 7.5 to 9.75)
    const pillarHeight = 11.7;
    const beamHeight = 9.75;
    const boardHeight = 8.5;
    
    return (
        <group position={position}>
            {/* Pillars moved outside barriers (width/2 + 3 = 18) */}
            <mesh position={[-18, pillarHeight / 2, 0]} castShadow>
                <cylinderGeometry args={[0.5, 0.5, pillarHeight]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            <mesh position={[18, pillarHeight / 2, 0]} castShadow>
                <cylinderGeometry args={[0.5, 0.5, pillarHeight]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            {/* Horizontal beam - wider to span pillars */}
            <mesh position={[0, beamHeight, 0]}>
                <boxGeometry args={[38, 0.6, 0.6]} />
                <meshStandardMaterial color="#444" />
            </mesh>
            
            {/* Single board (centered) */}
            {boardCount === 1 && (
                <group position={[0, boardHeight, 0.4]}>
                    <mesh>
                        <boxGeometry args={[16, 3.5, 0.1]} />
                        <meshStandardMaterial color="#006400" roughness={0.4} />
                    </mesh>
                    <Text position={[0, 0.7, 0.1]} fontSize={1.1} color="white" anchorX="center" anchorY="middle" outlineWidth={0.02} outlineColor="black">
                        {text}
                    </Text>
                    <Text position={[0, -0.5, 0.1]} fontSize={0.7} color="white" anchorX="center" anchorY="middle" outlineWidth={0.02} outlineColor="black">
                        {subText}
                    </Text>
                </group>
            )}
            
            {/* Two boards (left and right) */}
            {boardCount === 2 && (
                <>
                    <group position={[-8, boardHeight, 0.4]}>
                        <mesh>
                            <boxGeometry args={[12, 3.5, 0.1]} />
                            <meshStandardMaterial color="#006400" roughness={0.4} />
                        </mesh>
                        <Text position={[0, 0.7, 0.1]} fontSize={0.9} color="white" anchorX="center">
                            {text}
                        </Text>
                        <Text position={[0, -0.5, 0.1]} fontSize={0.6} color="yellow" anchorX="center">
                            {subText}
                        </Text>
                    </group>
                    <group position={[8, boardHeight, 0.4]}>
                        <mesh>
                            <boxGeometry args={[12, 3.5, 0.1]} />
                            <meshStandardMaterial color="#003366" roughness={0.4} />
                        </mesh>
                        <Text position={[0, 0.5, 0.1]} fontSize={0.7} color="white" anchorX="center">
                            {text2 || "M-1 MOTORWAY"}
                        </Text>
                        <Text position={[0, -0.5, 0.1]} fontSize={0.5} color="yellow" anchorX="center">
                            {subText2 || "DRIVE SAFELY"}
                        </Text>
                    </group>
                </>
            )}
            
            {/* Three boards */}
            {boardCount === 3 && (
                <>
                    <group position={[-12, boardHeight, 0.4]}>
                        <mesh>
                            <boxGeometry args={[10, 3.5, 0.1]} />
                            <meshStandardMaterial color="#006400" roughness={0.4} />
                        </mesh>
                        <Text position={[0, 0.7, 0.1]} fontSize={0.7} color="white" anchorX="center">
                            {text}
                        </Text>
                        <Text position={[0, -0.5, 0.1]} fontSize={0.5} color="yellow" anchorX="center">
                            {subText}
                        </Text>
                    </group>
                    <group position={[0, boardHeight, 0.4]}>
                        <mesh>
                            <boxGeometry args={[10, 3.5, 0.1]} />
                            <meshStandardMaterial color="#003366" roughness={0.4} />
                        </mesh>
                        <Text position={[0, 0.5, 0.1]} fontSize={0.6} color="white" anchorX="center">
                            {text2 || "SPEED LIMIT"}
                        </Text>
                        <Text position={[0, -0.5, 0.1]} fontSize={0.6} color="white" anchorX="center">
                            {subText2 || "120 KM/H"}
                        </Text>
                    </group>
                    <group position={[12, boardHeight, 0.4]}>
                        <mesh>
                            <boxGeometry args={[10, 3.5, 0.1]} />
                            <meshStandardMaterial color="#660000" roughness={0.4} />
                        </mesh>
                        <Text position={[0, 0.5, 0.1]} fontSize={0.6} color="white" anchorX="center">
                            {text3 || "EMERGENCY"}
                        </Text>
                        <Text position={[0, -0.5, 0.1]} fontSize={0.6} color="yellow" anchorX="center">
                            {subText3 || "DIAL 130"}
                        </Text>
                    </group>
                </>
            )}
        </group>
    );
};

// Lane Destination Sign (shows destinations for each lane) - 30% taller
const LaneDestinationSign = ({ position, leftDest, centerDest, rightDest, leftKm, centerKm, rightKm }: { 
    position: [number, number, number], 
    leftDest: string, 
    centerDest: string, 
    rightDest: string,
    leftKm: number,
    centerKm: number,
    rightKm: number
}) => {
    const pillarHeight = 11.7;
    const beamHeight = 10.4;
    const boardHeight = 7.8;
    
    return (
        <group position={position}>
            {/* Pillars */}
            <mesh position={[-18, pillarHeight / 2, 0]} castShadow>
                <cylinderGeometry args={[0.5, 0.5, pillarHeight]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            <mesh position={[18, pillarHeight / 2, 0]} castShadow>
                <cylinderGeometry args={[0.5, 0.5, pillarHeight]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            {/* Horizontal beam */}
            <mesh position={[0, beamHeight, 0]}>
                <boxGeometry args={[38, 0.6, 0.6]} />
                <meshStandardMaterial color="#444" />
            </mesh>
            
            {/* Three lane signs */}
            {/* Left Lane */}
            <group position={[-10, boardHeight, 0.4]}>
                <mesh>
                    <boxGeometry args={[8, 4, 0.1]} />
                    <meshStandardMaterial color="#006400" roughness={0.4} />
                </mesh>
                <Text position={[0, 1, 0.1]} fontSize={0.7} color="white" anchorX="center">
                    {leftDest}
                </Text>
                <Text position={[0, 0, 0.1]} fontSize={0.5} color="yellow" anchorX="center">
                    {leftKm} KM
                </Text>
                <Text position={[0, -1.2, 0.1]} fontSize={1} color="white" anchorX="center">
                    ↓
                </Text>
            </group>
            
            {/* Center Lane */}
            <group position={[0, boardHeight, 0.4]}>
                <mesh>
                    <boxGeometry args={[8, 4, 0.1]} />
                    <meshStandardMaterial color="#006400" roughness={0.4} />
                </mesh>
                <Text position={[0, 1, 0.1]} fontSize={0.7} color="white" anchorX="center">
                    {centerDest}
                </Text>
                <Text position={[0, 0, 0.1]} fontSize={0.5} color="yellow" anchorX="center">
                    {centerKm} KM
                </Text>
                <Text position={[0, -1.2, 0.1]} fontSize={1} color="white" anchorX="center">
                    ↓
                </Text>
            </group>
            
            {/* Right Lane */}
            <group position={[10, boardHeight, 0.4]}>
                <mesh>
                    <boxGeometry args={[8, 4, 0.1]} />
                    <meshStandardMaterial color="#006400" roughness={0.4} />
                </mesh>
                <Text position={[0, 1, 0.1]} fontSize={0.7} color="white" anchorX="center">
                    {rightDest}
                </Text>
                <Text position={[0, 0, 0.1]} fontSize={0.5} color="yellow" anchorX="center">
                    {rightKm} KM
                </Text>
                <Text position={[0, -1.2, 0.1]} fontSize={1} color="white" anchorX="center">
                    ↓
                </Text>
            </group>
        </group>
    );
};

// Speed Limit Sign (Small roadside sign)
// SpeedLimitSign - 30% taller
const SpeedLimitSign = ({ position, limit }: { position: [number, number, number], limit: number }) => {
    const poleHeight = 5.2;
    const signHeight = 4.55;
    
    return (
        <group position={position}>
            {/* Pole - slightly offset back so it doesn't intersect with sign face */}
            <mesh position={[0, poleHeight / 2, -0.1]}>
                <cylinderGeometry args={[0.08, 0.1, poleHeight]} />
                <meshStandardMaterial color="#666666" metalness={0.3} roughness={0.7} />
            </mesh>
            {/* White circular background */}
            <mesh position={[0, signHeight, 0]}>
                <circleGeometry args={[0.85, 32]} />
                <meshStandardMaterial color="white" />
            </mesh>
            {/* Red ring border */}
            <mesh position={[0, signHeight, 0.01]}>
                <ringGeometry args={[0.65, 0.82, 32]} />
                <meshBasicMaterial color="#cc0000" />
            </mesh>
            {/* Speed number */}
            <Text 
                position={[0, signHeight, 0.02]} 
                fontSize={0.55} 
                color="black" 
                anchorX="center" 
                anchorY="middle" 
                fontWeight="bold"
            >
                {limit}
            </Text>
        </group>
    );
};

const PoliceCar = ({ position, rotation }: { position: [number, number, number], rotation: [number, number, number] }) => {
    return (
        <group position={position} rotation={rotation}>
            <mesh position={[0, 0.5, 0]} castShadow>
                <boxGeometry args={[1.8, 0.8, 4.2]} />
                <meshStandardMaterial color="white" />
            </mesh>
            {/* ... (Detailed Police Car geometry) */}
            <mesh position={[0, 1.1, -0.2]}>
                <boxGeometry args={[1.6, 0.7, 2]} />
                <meshStandardMaterial color="white" />
            </mesh>
            <mesh position={[0, 1.1, -0.2]}>
                <boxGeometry args={[1.62, 0.6, 1.8]} />
                <meshStandardMaterial color="#222" />
            </mesh>
            <mesh position={[0, 0.91, 1.2]} rotation={[-0.1, 0, 0]}>
                <planeGeometry args={[1.4, 1.2]} />
                <meshStandardMaterial color="#FFD700" />
            </mesh>
            <mesh position={[0, 0.91, -1.6]} rotation={[0.1, 0, 0]}>
                <planeGeometry args={[1.4, 1.0]} />
                <meshStandardMaterial color="#FFD700" />
            </mesh>
            <mesh position={[0, 1.5, 0]}>
                <boxGeometry args={[1.2, 0.15, 0.3]} />
                <meshStandardMaterial color="#333" />
            </mesh>
            <mesh position={[-0.4, 1.5, 0]}>
                <boxGeometry args={[0.4, 0.16, 0.31]} />
                <meshStandardMaterial color="blue" emissive="blue" emissiveIntensity={2} />
            </mesh>
            <mesh position={[0.4, 1.5, 0]}>
                <boxGeometry args={[0.4, 0.16, 0.31]} />
                <meshStandardMaterial color="red" emissive="red" emissiveIntensity={2} />
            </mesh>
        </group>
    )
}

const Minar = ({ position }: { position: [number, number, number] }) => (
    <group position={position}>
        <mesh position={[0, 10, 0]} castShadow>
            <cylinderGeometry args={[1, 3, 20]} />
            <meshStandardMaterial color="#f0f0f0" />
        </mesh>
        <mesh position={[0, 20, 0]}>
            <sphereGeometry args={[2]} />
            <meshStandardMaterial color="white" />
        </mesh>
        <mesh position={[0, 2, 0]}>
            <cylinderGeometry args={[4, 5, 4, 6]} />
            <meshStandardMaterial color="#004400" />
        </mesh>
    </group>
)

const RockFormation = ({ position, seed }: { position: [number, number, number], seed: number }) => {
    const rocks = useMemo(() => {
        const arr = [];
        for (let i = 0; i < 5; i++) {
            arr.push({
                x: (seededRandom(seed + i) - 0.5) * 20,
                y: seededRandom(seed + i * 2) * 5,
                z: (seededRandom(seed + i * 3) - 0.5) * 20,
                scale: 2 + seededRandom(seed + i * 4) * 4
            })
        }
        return arr;
    }, [seed]);

    return (
        <group position={position}>
            {rocks.map((r, i) => (
                <mesh key={i} position={[r.x, r.y, r.z]}>
                    <dodecahedronGeometry args={[r.scale]} />
                    {/* Improved Road Shader - darker asphalt with noise */}
                    <meshStandardMaterial color="#333333" roughness={0.8} metalness={0.1} />
                </mesh>
            ))}
        </group>
    )
}

const ElectricPole = ({ position }: { position: [number, number, number] }) => {
    return (
        <group position={position}>
            <mesh position={[0, 4, 0]} castShadow>
                <cylinderGeometry args={[0.15, 0.15, 8]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            <mesh position={[0, 7, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.05, 0.05, 3]} />
                <meshStandardMaterial color="#444" />
            </mesh>
            {/* Insulators */}
            <mesh position={[-1.2, 7.2, 0]}>
                <cylinderGeometry args={[0.05, 0.05, 0.3]} />
                <meshStandardMaterial color="#fff" />
            </mesh>
            <mesh position={[1.2, 7.2, 0]}>
                <cylinderGeometry args={[0.05, 0.05, 0.3]} />
                <meshStandardMaterial color="#fff" />
            </mesh>
            <mesh position={[0, 7.2, 0]}>
                <cylinderGeometry args={[0.05, 0.05, 0.3]} />
                <meshStandardMaterial color="#fff" />
            </mesh>
        </group>
    )
}

const RoadsideVendor = ({ position, seed }: { position: [number, number, number], seed: number }) => {
    const type = Math.floor(seededRandom(seed) * 3);
    const color = ["#ff0000", "#00ff00", "#0000ff"][type];
    // Vendor faces AWAY from road (180 degrees turned) - front counter faces the building/away from traffic
    // This shows the back to the road - rotated 180 degrees as requested
    const faceAwayFromRoad = position[0] > 0 ? -Math.PI / 2 : Math.PI / 2;

    return (
        <group position={position} rotation={[0, faceAwayFromRoad, 0]}>
            {/* Base Platform */}
            <mesh position={[0, 0.2, 0]} castShadow>
                <boxGeometry args={[4, 0.4, 3]} />
                <meshStandardMaterial color="#5d4037" />
            </mesh>

            {/* Stall Structure */}
            <mesh position={[0, 1.5, -1]} castShadow>
                <boxGeometry args={[3.5, 2.5, 0.2]} />
                <meshStandardMaterial color="#8d6e63" />
            </mesh>

            {/* Roof */}
            <mesh position={[0, 2.8, 0]} rotation={[0.1, 0, 0]}>
                <boxGeometry args={[3.8, 0.1, 3.5]} />
                <meshStandardMaterial color={type === 0 ? "#e53935" : type === 1 ? "#43a047" : "#1e88e5"} />
            </mesh>

            {/* Pillars */}
            <mesh position={[-1.8, 1.4, 1.4]}>
                <cylinderGeometry args={[0.05, 0.05, 2.8]} />
                <meshStandardMaterial color="#3e2723" />
            </mesh>
            <mesh position={[1.8, 1.4, 1.4]}>
                <cylinderGeometry args={[0.05, 0.05, 2.8]} />
                <meshStandardMaterial color="#3e2723" />
            </mesh>

            {/* Items based on type */}
            {type === 0 && ( // Tea Stall
                <group position={[0, 0.6, 0.5]}>
                    <mesh position={[0, 0, 0]}>
                        <boxGeometry args={[3, 0.8, 1]} />
                        <meshStandardMaterial color="#a1887f" />
                    </mesh>
                    {/* Kettle */}
                    <mesh position={[0.5, 0.6, 0]}>
                        <sphereGeometry args={[0.3]} />
                        <meshStandardMaterial color="silver" metalness={0.8} roughness={0.2} />
                    </mesh>
                    {/* Cups */}
                    <mesh position={[-0.5, 0.5, 0.2]}>
                        <cylinderGeometry args={[0.05, 0.04, 0.1]} />
                        <meshStandardMaterial color="white" />
                    </mesh>
                </group>
            )}

            {type === 1 && ( // Fruit Cart
                <group position={[0, 0.6, 0.5]}>
                    <mesh position={[0, 0, 0]}>
                        <boxGeometry args={[3, 0.6, 1.5]} />
                        <meshStandardMaterial color="#795548" />
                    </mesh>
                    {/* Oranges */}
                    <mesh position={[-0.8, 0.4, 0]}>
                        <sphereGeometry args={[0.2]} />
                        <meshStandardMaterial color="orange" />
                    </mesh>
                    {/* Melons */}
                    <mesh position={[0, 0.5, 0]}>
                        <sphereGeometry args={[0.3]} />
                        <meshStandardMaterial color="#c6ff00" />
                    </mesh>
                    {/* Apples */}
                    <mesh position={[0.8, 0.4, 0]}>
                        <sphereGeometry args={[0.2]} />
                        <meshStandardMaterial color="red" />
                    </mesh>
                </group>
            )}

            {type === 2 && ( // Tire Shop
                <group position={[0, 0, 0]}>
                    {/* Stack of tires */}
                    <mesh position={[-1, 0.5, 1]} rotation={[Math.PI / 2, 0, 0]}>
                        <torusGeometry args={[0.4, 0.15, 8, 16]} />
                        <meshStandardMaterial color="#111" />
                    </mesh>
                    <mesh position={[-1, 0.8, 1]} rotation={[Math.PI / 2, 0, 0]}>
                        <torusGeometry args={[0.4, 0.15, 8, 16]} />
                        <meshStandardMaterial color="#111" />
                    </mesh>
                    <mesh position={[1, 0.6, 0.5]} rotation={[0, 0.5, 0]}>
                        <torusGeometry args={[0.4, 0.15, 8, 16]} />
                        <meshStandardMaterial color="#111" />
                    </mesh>
                </group>
            )}

            <Text position={[0, 3.2, 0]} fontSize={0.5} color="white" outlineWidth={0.05} outlineColor="black" anchorX="center" anchorY="middle">
                {type === 0 ? "QUETTA CHAI" : type === 1 ? "FRESH FRUIT" : "TIRE SHOP"}
            </Text>
        </group>
    )
}

// Biome Helper
const getBiomeColors = (offsetZ: number) => {
    const biomeIndex = Math.floor(Math.abs(offsetZ) / 2000) % 3;
    if (biomeIndex === 1) { // Dense Pine (Dark/Cold)
        return {
            grass: "#1b5e20",
            treeDark: "#003300",
            treeLight: "#1a472a",
            wheat: "#556b2f",
            ground: "#1a231a"
        };
    } else if (biomeIndex === 2) { // Sparse Oak (Dry/Warm)
        return {
            grass: "#8bc34a",
            treeDark: "#33691e",
            treeLight: "#689f38",
            wheat: "#d4e157",
            ground: "#5d4037"
        };
    }
    // Mixed (Standard)
    return {
        grass: "#4caf50",
        treeDark: "#1b5e20",
        treeLight: "#2e7d32",
        wheat: "#d4b85e",
        ground: "#2d4c1e"
    };
};

// Geometry-based Animals (no GLB models)
const GeometryCow = ({ position, rotation }: { position: [number, number, number], rotation: number }) => {
    return (
        <group position={position} rotation={[0, rotation, 0]} scale={0.8}>
            {/* Body */}
            <mesh position={[0, 0.7, 0]}>
                <boxGeometry args={[0.8, 0.7, 1.4]} />
                <meshStandardMaterial color="#8B4513" />
            </mesh>
            {/* Head */}
            <mesh position={[0, 0.9, 0.8]}>
                <boxGeometry args={[0.4, 0.4, 0.5]} />
                <meshStandardMaterial color="#8B4513" />
            </mesh>
            {/* Snout */}
            <mesh position={[0, 0.8, 1.1]}>
                <boxGeometry args={[0.25, 0.2, 0.15]} />
                <meshStandardMaterial color="#DEB887" />
            </mesh>
            {/* Ears */}
            <mesh position={[-0.25, 1.05, 0.7]}>
                <boxGeometry args={[0.15, 0.1, 0.1]} />
                <meshStandardMaterial color="#8B4513" />
            </mesh>
            <mesh position={[0.25, 1.05, 0.7]}>
                <boxGeometry args={[0.15, 0.1, 0.1]} />
                <meshStandardMaterial color="#8B4513" />
            </mesh>
            {/* Legs */}
            <mesh position={[-0.25, 0.25, 0.4]}>
                <boxGeometry args={[0.15, 0.5, 0.15]} />
                <meshStandardMaterial color="#5D3A1A" />
            </mesh>
            <mesh position={[0.25, 0.25, 0.4]}>
                <boxGeometry args={[0.15, 0.5, 0.15]} />
                <meshStandardMaterial color="#5D3A1A" />
            </mesh>
            <mesh position={[-0.25, 0.25, -0.4]}>
                <boxGeometry args={[0.15, 0.5, 0.15]} />
                <meshStandardMaterial color="#5D3A1A" />
            </mesh>
            <mesh position={[0.25, 0.25, -0.4]}>
                <boxGeometry args={[0.15, 0.5, 0.15]} />
                <meshStandardMaterial color="#5D3A1A" />
            </mesh>
            {/* Spots */}
            <mesh position={[0.3, 0.8, 0.2]}>
                <boxGeometry args={[0.25, 0.25, 0.01]} />
                <meshStandardMaterial color="white" />
            </mesh>
            <mesh position={[-0.2, 0.6, -0.3]}>
                <boxGeometry args={[0.2, 0.2, 0.01]} />
                <meshStandardMaterial color="white" />
            </mesh>
        </group>
    );
};

const GeometrySheep = ({ position, rotation }: { position: [number, number, number], rotation: number }) => {
    return (
        <group position={position} rotation={[0, rotation, 0]} scale={0.6}>
            {/* Fluffy body */}
            <mesh position={[0, 0.5, 0]}>
                <sphereGeometry args={[0.5, 8, 8]} />
                <meshStandardMaterial color="#F5F5DC" />
            </mesh>
            {/* Head */}
            <mesh position={[0, 0.6, 0.5]}>
                <boxGeometry args={[0.25, 0.25, 0.3]} />
                <meshStandardMaterial color="#2F2F2F" />
            </mesh>
            {/* Ears */}
            <mesh position={[-0.18, 0.7, 0.4]} rotation={[0, 0, -0.3]}>
                <boxGeometry args={[0.12, 0.08, 0.05]} />
                <meshStandardMaterial color="#2F2F2F" />
            </mesh>
            <mesh position={[0.18, 0.7, 0.4]} rotation={[0, 0, 0.3]}>
                <boxGeometry args={[0.12, 0.08, 0.05]} />
                <meshStandardMaterial color="#2F2F2F" />
            </mesh>
            {/* Legs */}
            <mesh position={[-0.2, 0.15, 0.2]}>
                <cylinderGeometry args={[0.05, 0.05, 0.3]} />
                <meshStandardMaterial color="#2F2F2F" />
            </mesh>
            <mesh position={[0.2, 0.15, 0.2]}>
                <cylinderGeometry args={[0.05, 0.05, 0.3]} />
                <meshStandardMaterial color="#2F2F2F" />
            </mesh>
            <mesh position={[-0.2, 0.15, -0.2]}>
                <cylinderGeometry args={[0.05, 0.05, 0.3]} />
                <meshStandardMaterial color="#2F2F2F" />
            </mesh>
            <mesh position={[0.2, 0.15, -0.2]}>
                <cylinderGeometry args={[0.05, 0.05, 0.3]} />
                <meshStandardMaterial color="#2F2F2F" />
            </mesh>
        </group>
    );
};

const Animals = ({ offsetZ, width }: { offsetZ: number, width: number }) => {
    const animals = useMemo(() => {
        const items: { type: string, x: number, z: number, rot: number }[] = [];
        const seed = Math.floor(offsetZ / 200);
        const biomeIndex = Math.floor(Math.abs(offsetZ) / 2000) % 3;
        const count = biomeIndex === 1 ? 2 : 8; // More animals

        for (let i = 0; i < count; i++) {
            if (seededRandom(seed + i) > 0.3) {
                const type = seededRandom(seed + i * 2) > 0.5 ? 'cow' : 'sheep';
                const side = seededRandom(seed + i * 3) > 0.5 ? 1 : -1;
                // Spawn in fields 20-60m from road edge (closer to road)
                const x = side * (width / 2 + 20 + seededRandom(seed + i * 4) * 40);
                const z = seededRandom(seed + i * 5) * 200;
                const rot = seededRandom(seed + i * 6) * Math.PI * 2;
                items.push({ type, x, z, rot });
            }
        }
        return items;
    }, [offsetZ, width]);

    return (
        <group>
            {animals.map((anim, i) => (
                anim.type === 'cow' 
                    ? <GeometryCow key={i} position={[anim.x, 0, anim.z]} rotation={anim.rot} />
                    : <GeometrySheep key={i} position={[anim.x, 0, anim.z]} rotation={anim.rot} />
            ))}
        </group>
    );
};

const Bridge = ({ length, width }: { length: number, width: number }) => {
    const waterRef = useRef<THREE.Mesh>(null);
    
    // Animate water flow
    useFrame((state) => {
        if (waterRef.current) {
            const material = waterRef.current.material as THREE.MeshStandardMaterial;
            if (material.map) {
                material.map.offset.y = state.clock.elapsedTime * 0.1;
            }
        }
    });
    
    // Truss structure generator
    const TrussSection = ({ side, zPos }: { side: number, zPos: number }) => (
        <group position={[side * (width / 2 + 1.5), 0, zPos]}>
            {/* Vertical posts */}
            <mesh position={[0, 3, 0]}>
                <boxGeometry args={[0.3, 6, 0.3]} />
                <meshStandardMaterial color="#708090" metalness={0.8} roughness={0.3} />
            </mesh>
            {/* Diagonal cross braces */}
            <mesh position={[0, 3, 5]} rotation={[0.5, 0, 0]}>
                <boxGeometry args={[0.15, 0.15, 12]} />
                <meshStandardMaterial color="#708090" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[0, 3, -5]} rotation={[-0.5, 0, 0]}>
                <boxGeometry args={[0.15, 0.15, 12]} />
                <meshStandardMaterial color="#708090" metalness={0.8} roughness={0.3} />
            </mesh>
        </group>
    );
    
    return (
        <group>
            {/* Bridge Surface */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, length / 2]} receiveShadow>
                <planeGeometry args={[width, length]} />
                <meshStandardMaterial color="#444" roughness={0.8} />
            </mesh>
            
            {/* Road markings on bridge */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.15, 0.21, length / 2]}>
                <planeGeometry args={[0.12, length]} />
                <meshBasicMaterial color="#ffcc00" />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.15, 0.21, length / 2]}>
                <planeGeometry args={[0.12, length]} />
                <meshBasicMaterial color="#ffcc00" />
            </mesh>

            {/* Steel Truss Structure - Left side */}
            {/* Top horizontal beam */}
            <mesh position={[-(width / 2 + 1.5), 6, length / 2]}>
                <boxGeometry args={[0.4, 0.4, length]} />
                <meshStandardMaterial color="#708090" metalness={0.8} roughness={0.3} />
            </mesh>
            {/* Bottom horizontal beam */}
            <mesh position={[-(width / 2 + 1.5), 0.5, length / 2]}>
                <boxGeometry args={[0.5, 0.5, length]} />
                <meshStandardMaterial color="#708090" metalness={0.8} roughness={0.3} />
            </mesh>
            
            {/* Steel Truss Structure - Right side */}
            <mesh position={[(width / 2 + 1.5), 6, length / 2]}>
                <boxGeometry args={[0.4, 0.4, length]} />
                <meshStandardMaterial color="#708090" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[(width / 2 + 1.5), 0.5, length / 2]}>
                <boxGeometry args={[0.5, 0.5, length]} />
                <meshStandardMaterial color="#708090" metalness={0.8} roughness={0.3} />
            </mesh>
            
            {/* Vertical truss posts with cross bracing */}
            {Array.from({ length: 11 }).map((_, i) => (
                <React.Fragment key={i}>
                    <TrussSection side={-1} zPos={i * (length / 10)} />
                    <TrussSection side={1} zPos={i * (length / 10)} />
                </React.Fragment>
            ))}
            
            {/* Cross beams connecting both sides at top */}
            {Array.from({ length: 6 }).map((_, i) => (
                <mesh key={`cb${i}`} position={[0, 6.2, i * (length / 5)]}>
                    <boxGeometry args={[width + 3, 0.3, 0.3]} />
                    <meshStandardMaterial color="#708090" metalness={0.8} roughness={0.3} />
                </mesh>
            ))}

            {/* Concrete Support Pillars */}
            {[0.25, 0.5, 0.75].map((p, i) => (
                <group key={i} position={[0, -5, length * p]}>
                    <mesh position={[width / 2 - 3, 0, 0]}>
                        <boxGeometry args={[2, 10, 3]} />
                        <meshStandardMaterial color="#666" roughness={0.9} />
                    </mesh>
                    <mesh position={[-width / 2 + 3, 0, 0]}>
                        <boxGeometry args={[2, 10, 3]} />
                        <meshStandardMaterial color="#666" roughness={0.9} />
                    </mesh>
                </group>
            ))}

            {/* River banks */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[width * 2, -3, length / 2]}>
                <planeGeometry args={[width * 2, length + 20]} />
                <meshStandardMaterial color="#8B7355" roughness={1} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-width * 2, -3, length / 2]}>
                <planeGeometry args={[width * 2, length + 20]} />
                <meshStandardMaterial color="#8B7355" roughness={1} />
            </mesh>

            {/* Flowing Water */}
            <mesh ref={waterRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -4, length / 2]}>
                <planeGeometry args={[width * 3, length + 20]} />
                <meshStandardMaterial 
                    color="#2d5a7b" 
                    roughness={0.1} 
                    metalness={0.3} 
                    transparent 
                    opacity={0.85}
                />
            </mesh>
            
            {/* Water ripples/waves effect */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -3.9, length / 2]}>
                <planeGeometry args={[width * 3, length + 20]} />
                <meshStandardMaterial 
                    color="#4a8ab5" 
                    roughness={0.2} 
                    transparent 
                    opacity={0.3}
                />
            </mesh>
        </group>
    );
};

const Vegetation = ({ offsetZ, width, colors }: { offsetZ: number, width: number, colors: any }) => {
    // Refs for InstancedMeshes
    const pineTrunkMesh = useRef<THREE.InstancedMesh>(null);
    const pineLeavesMesh = useRef<THREE.InstancedMesh>(null);
    const oakTrunkMesh = useRef<THREE.InstancedMesh>(null);
    const oakLeavesMesh = useRef<THREE.InstancedMesh>(null);
    const grassMesh = useRef<THREE.InstancedMesh>(null);
    const rockMesh = useRef<THREE.InstancedMesh>(null);
    const hillMesh = useRef<THREE.InstancedMesh>(null);
    const flowerMesh = useRef<THREE.InstancedMesh>(null);

    const { items, counts, hills } = useMemo(() => {
        const _items: any[] = [];
        const _hills: any[] = [];
        const biomeIndex = Math.floor(Math.abs(offsetZ) / 2000) % 3;

        let treeCount = 100;
        let pineChance = 0.5;
        let oakChance = 0.5;
        let rockChance = 0.15;

        if (biomeIndex === 1) { // Dense Pine Forest
            treeCount = 200;
            pineChance = 0.85;
            oakChance = 0.1;
            rockChance = 0.2;
        } else if (biomeIndex === 2) { // Sparse Oak/Dry
            treeCount = 60;
            pineChance = 0.15;
            oakChance = 0.7;
            rockChance = 0.3;
        }

        const seedBase = offsetZ * 0.1;

        let pineCount = 0;
        let oakCount = 0;
        let grassCount = 0;
        let rockCount = 0;
        
        // Generate random hills (gentle mounds)
        const hillCount = 3 + Math.floor(seededRandom(seedBase + 9999) * 4); // 3-6 hills
        for (let h = 0; h < hillCount; h++) {
            const side = seededRandom(seedBase + h * 100) > 0.5 ? 1 : -1;
            const x = side * (width / 2 + 40 + seededRandom(seedBase + h * 101) * 80);
            const z = seededRandom(seedBase + h * 102) * 200;
            const scaleX = 15 + seededRandom(seedBase + h * 103) * 25; // 15-40m wide
            const scaleY = 1.5 + seededRandom(seedBase + h * 104) * 3; // 1.5-4.5m tall (gentle)
            const scaleZ = 15 + seededRandom(seedBase + h * 105) * 25;
            _hills.push({ x, z, scaleX, scaleY, scaleZ });
        }

        // Trees and Rocks Loop
        for (let i = 0; i < treeCount; i++) {
            const r1 = seededRandom(seedBase + i * 1.1);
            const side = r1 > 0.5 ? 1 : -1;
            const distFromRoad = 20 + seededRandom(seedBase + i) * 100;
            const x = side * (width / 2 + distFromRoad);
            const z = seededRandom(seedBase + i * 3.3) * 200;
            const scale = 0.6 + seededRandom(seedBase + i * 4) * 1.5;

            const typeRand = seededRandom(seedBase + i * 2);
            let type = 'oak';

            if (typeRand > (1 - rockChance)) { type = 'rock'; rockCount++; }
            else {
                const treeTypeRand = seededRandom(seedBase + i * 6);
                if (treeTypeRand < pineChance) { type = 'pine'; pineCount++; }
                else { type = 'oak'; oakCount++; }
            }

            const colorVar = seededRandom(seedBase + i * 5);
            _items.push({ x, z, scale, type, colorVar });
        }

        // MUCH DENSER Grass - grid-based with patches to avoid overlap
        // Create grass patches spread across the terrain
        const patchCount = 360; // 80% more patches for denser grass
        const bladesPerPatch = 12; // More blades per patch for density
        
        for (let p = 0; p < patchCount; p++) {
            const r1 = seededRandom(seedBase + p * 1.1 + 1000);
            const side = r1 > 0.5 ? 1 : -1;
            
            // Distribute patches more evenly using grid-like placement
            const gridX = (p % 10) / 10;
            const gridZ = Math.floor(p / 10) / 20;
            
            const baseDistFromRoad = 18 + gridX * 80; // 18-98m from road
            const patchX = side * (width / 2 + baseDistFromRoad + (seededRandom(seedBase + p * 7) - 0.5) * 10);
            const patchZ = gridZ * 200 + (seededRandom(seedBase + p * 8) - 0.5) * 15;
            const patchScale = 0.5 + seededRandom(seedBase + p * 4 + 4000) * 0.6;
            
            // Add multiple blades per patch (clump)
            for (let b = 0; b < bladesPerPatch; b++) {
                // Offset each blade within the patch - tighter clustering
                const bladeOffsetX = (seededRandom(seedBase + p * 100 + b * 10) - 0.5) * 1.2;
                const bladeOffsetZ = (seededRandom(seedBase + p * 100 + b * 11) - 0.5) * 1.2;
                const bladeScale = patchScale * (0.6 + seededRandom(seedBase + p * 100 + b * 12) * 0.8);
                
                grassCount++;
                const colorVar = seededRandom(seedBase + p * 5 + b + 5000);
                _items.push({ 
                    x: patchX + bladeOffsetX, 
                    z: patchZ + bladeOffsetZ, 
                    scale: bladeScale, 
                    type: 'grass', 
                    colorVar,
                    bladeIndex: b
                });
            }
        }

        // Generate flowers scattered among the grass
        let flowerCount = 0;
        const flowerPatchCount = 100; // Scattered flower patches
        const flowerColors = ['#ff6b9d', '#ffb347', '#87ceeb', '#dda0dd', '#f0e68c', '#ff6347', '#98d8c8'];
        
        for (let f = 0; f < flowerPatchCount; f++) {
            if (seededRandom(seedBase + f * 7000) > 0.3) { // 70% chance to spawn
                const side = seededRandom(seedBase + f * 7001) > 0.5 ? 1 : -1;
                const distFromRoad = 20 + seededRandom(seedBase + f * 7002) * 75; // 20-95m from road
                const x = side * (width / 2 + distFromRoad);
                const z = seededRandom(seedBase + f * 7003) * 200;
                const scale = 0.3 + seededRandom(seedBase + f * 7004) * 0.4;
                const colorIndex = Math.floor(seededRandom(seedBase + f * 7005) * flowerColors.length);
                
                flowerCount++;
                _items.push({
                    x,
                    z,
                    scale,
                    type: 'flower',
                    colorVar: colorIndex / flowerColors.length,
                    flowerColor: flowerColors[colorIndex]
                });
            }
        }

        return { items: _items, counts: { pine: pineCount, oak: oakCount, grass: grassCount, rock: rockCount, flower: flowerCount }, hills: _hills };
    }, [width, offsetZ]);

    useLayoutEffect(() => {
        const tempObject = new Object3D();

        let pineIdx = 0;
        let oakIdx = 0;
        let grassIdx = 0;
        let rockIdx = 0;
        let flowerIdx = 0;

        items.forEach((t) => {
            tempObject.position.set(t.x, 0, t.z);
            tempObject.rotation.set(0, 0, 0);
            tempObject.scale.set(t.scale, t.scale, t.scale);

            if (t.type === 'pine') {
                // Pine Trunk
                tempObject.position.set(t.x, 1 * t.scale, t.z);
                tempObject.scale.set(t.scale * 0.8, t.scale, t.scale * 0.8);
                tempObject.updateMatrix();
                if (pineTrunkMesh.current) pineTrunkMesh.current.setMatrixAt(pineIdx, tempObject.matrix);

                // Pine Leaves (Cone)
                tempObject.position.set(t.x, 3.5 * t.scale, t.z);
                tempObject.scale.set(t.scale, t.scale, t.scale);
                tempObject.updateMatrix();
                if (pineLeavesMesh.current) {
                    pineLeavesMesh.current.setMatrixAt(pineIdx, tempObject.matrix);
                    // Blend biome color with variation
                    const base = new THREE.Color(colors.treeDark);
                    const varColor = new THREE.Color(t.colorVar > 0.5 ? "#1b5e20" : "#2e7d32");
                    base.lerp(varColor, 0.5);
                    pineLeavesMesh.current.setColorAt(pineIdx, base);
                }
                pineIdx++;
            } else if (t.type === 'oak') {
                // Oak Trunk
                tempObject.position.set(t.x, 1 * t.scale, t.z);
                tempObject.scale.set(t.scale * 1.2, t.scale, t.scale * 1.2);
                tempObject.updateMatrix();
                if (oakTrunkMesh.current) oakTrunkMesh.current.setMatrixAt(oakIdx, tempObject.matrix);

                // Oak Leaves (Blob/Dodecahedron)
                tempObject.position.set(t.x, 3 * t.scale, t.z);
                tempObject.scale.set(t.scale * 1.5, t.scale * 1.5, t.scale * 1.5);
                tempObject.rotation.set(seededRandom(t.x) * Math.PI, seededRandom(t.z) * Math.PI, 0);
                tempObject.updateMatrix();
                if (oakLeavesMesh.current) {
                    oakLeavesMesh.current.setMatrixAt(oakIdx, tempObject.matrix);
                    const base = new THREE.Color(colors.treeLight);
                    const varColor = new THREE.Color(t.colorVar > 0.7 ? "#4caf50" : "#81c784");
                    base.lerp(varColor, 0.5);
                    oakLeavesMesh.current.setColorAt(oakIdx, base);
                }
                oakIdx++;
            } else if (t.type === 'grass') {
                // Grass blades - tall skinny rectangles arranged in clumps
                // Each blade in a clump has different rotation to fan out
                const bladeIdx = (t as any).bladeIndex || 0;
                const fanAngle = (bladeIdx / 8) * Math.PI * 2; // Spread blades around
                const tiltOutward = 0.1 + (bladeIdx % 3) * 0.15; // Outer blades tilt more
                
                tempObject.position.set(t.x, 0.35 * t.scale, t.z);
                // Fan pattern: blades spread outward from center, slight random variation
                const randomTilt = (seededRandom(t.x + t.z + bladeIdx) - 0.5) * 0.2;
                tempObject.rotation.set(
                    tiltOutward + randomTilt, // Tilt outward 
                    fanAngle + (seededRandom(t.x * t.z + bladeIdx) - 0.5) * 0.5, // Y rotation with variety
                    0
                );
                tempObject.scale.set(t.scale * 0.6, t.scale * 1.8, t.scale * 0.15); // Tall thin blade
                tempObject.updateMatrix();
                if (grassMesh.current) {
                    grassMesh.current.setMatrixAt(grassIdx, tempObject.matrix);
                    // Vary grass color - darker at base, lighter at tips implied by varied greens
                    const base = new THREE.Color(colors.grass);
                    const varColors = ["#1a4d1a", "#2d5a1e", "#3d7a2e", "#4a8c32", "#5a9c42"];
                    const varColor = new THREE.Color(varColors[Math.floor(t.colorVar * varColors.length)]);
                    base.lerp(varColor, 0.5);
                    grassMesh.current.setColorAt(grassIdx, base);
                }
                grassIdx++;
            } else if (t.type === 'rock') {
                tempObject.position.set(t.x, 0.4 * t.scale, t.z);
                tempObject.rotation.set(t.colorVar * 0.5, t.colorVar * Math.PI, 0);
                tempObject.scale.set(t.scale * 1.2, t.scale * 0.8, t.scale);
                tempObject.updateMatrix();
                if (rockMesh.current) rockMesh.current.setMatrixAt(rockIdx, tempObject.matrix);
                rockIdx++;
            } else if (t.type === 'flower') {
                tempObject.position.set(t.x, 0.15 * t.scale, t.z);
                tempObject.rotation.set(0, t.colorVar * Math.PI * 2, 0);
                tempObject.scale.set(t.scale, t.scale, t.scale);
                tempObject.updateMatrix();
                if (flowerMesh.current) {
                    flowerMesh.current.setMatrixAt(flowerIdx, tempObject.matrix);
                    flowerMesh.current.setColorAt(flowerIdx, new THREE.Color(t.flowerColor));
                }
                flowerIdx++;
            }
        });

        if (pineTrunkMesh.current) pineTrunkMesh.current.instanceMatrix.needsUpdate = true;
        if (pineLeavesMesh.current) {
            pineLeavesMesh.current.instanceMatrix.needsUpdate = true;
            if (pineLeavesMesh.current.instanceColor) pineLeavesMesh.current.instanceColor.needsUpdate = true;
        }
        if (oakTrunkMesh.current) oakTrunkMesh.current.instanceMatrix.needsUpdate = true;
        if (oakLeavesMesh.current) {
            oakLeavesMesh.current.instanceMatrix.needsUpdate = true;
            if (oakLeavesMesh.current.instanceColor) oakLeavesMesh.current.instanceColor.needsUpdate = true;
        }
        if (grassMesh.current) {
            grassMesh.current.instanceMatrix.needsUpdate = true;
            if (grassMesh.current.instanceColor) grassMesh.current.instanceColor.needsUpdate = true;
        }
        if (rockMesh.current) rockMesh.current.instanceMatrix.needsUpdate = true;
        if (flowerMesh.current) {
            flowerMesh.current.instanceMatrix.needsUpdate = true;
            if (flowerMesh.current.instanceColor) flowerMesh.current.instanceColor.needsUpdate = true;
        }

    }, [items, colors]);

    return (
        <group>
            {/* Gentle Hills */}
            {hills.map((hill: any, i: number) => (
                <mesh 
                    key={`hill${i}`} 
                    position={[hill.x, 0, hill.z]} 
                    scale={[hill.scaleX, hill.scaleY, hill.scaleZ]}
                >
                    <sphereGeometry args={[1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                    <meshStandardMaterial color={colors.grass} roughness={1} />
                </mesh>
            ))}
            
            {/* Pine Trees */}
            {counts.pine > 0 && (
                <>
                    <instancedMesh ref={pineTrunkMesh} args={[undefined, undefined, counts.pine]} castShadow>
                        <cylinderGeometry args={[0.2, 0.4, 2]} />
                        <meshStandardMaterial color="#3e2723" />
                    </instancedMesh>
                    <instancedMesh ref={pineLeavesMesh} args={[undefined, undefined, counts.pine]} castShadow>
                        <coneGeometry args={[1.5, 4, 8]} />
                        <meshStandardMaterial />
                    </instancedMesh>
                </>
            )}

            {/* Oak Trees */}
            {counts.oak > 0 && (
                <>
                    <instancedMesh ref={oakTrunkMesh} args={[undefined, undefined, counts.oak]} castShadow>
                        <cylinderGeometry args={[0.3, 0.5, 2]} />
                        <meshStandardMaterial color="#4e342e" />
                    </instancedMesh>
                    <instancedMesh ref={oakLeavesMesh} args={[undefined, undefined, counts.oak]} castShadow>
                        <dodecahedronGeometry args={[1.2, 0]} />
                        <meshStandardMaterial color="#4caf50" />
                    </instancedMesh>
                </>
            )}

            {/* Grass - Tall skinny rectangles (grass blades) in dense clumps */}
            {counts.grass > 0 && (
                <instancedMesh ref={grassMesh} args={[undefined, undefined, counts.grass]} receiveShadow>
                    <boxGeometry args={[0.06, 0.7, 0.015]} />
                    <meshStandardMaterial />
                </instancedMesh>
            )}

            {/* Rocks */}
            {counts.rock > 0 && (
                <instancedMesh ref={rockMesh} args={[undefined, undefined, counts.rock]} castShadow>
                    <dodecahedronGeometry args={[1, 0]} />
                    <meshStandardMaterial color="#5a5a5a" roughness={0.9} />
                </instancedMesh>
            )}

            {/* Flowers - colorful wildflowers */}
            {counts.flower > 0 && (
                <instancedMesh ref={flowerMesh} args={[undefined, undefined, counts.flower]} castShadow>
                    <coneGeometry args={[0.15, 0.1, 6]} />
                    <meshStandardMaterial />
                </instancedMesh>
            )}
        </group>
    )
}

// Animal models now use geometry - no GLTF preloads needed

const Reflectors = ({ length, width }: { length: number, width: number }) => {
    const count = Math.floor(length / 5);
    return (
        <group>
            {/* Lane divider reflectors (white) - between lanes */}
            {Array.from({ length: count }).map((_, i) => (
                <React.Fragment key={`lane${i}`}>
                    <mesh position={[-3.8, 0.18, i * 5]} rotation={[-Math.PI / 2, 0, 0]}>
                        <boxGeometry args={[0.12, 0.12, 0.05]} />
                        <meshStandardMaterial color="white" emissive="white" emissiveIntensity={1.5} />
                    </mesh>
                    <mesh position={[3.8, 0.18, i * 5]} rotation={[-Math.PI / 2, 0, 0]}>
                        <boxGeometry args={[0.12, 0.12, 0.05]} />
                        <meshStandardMaterial color="white" emissive="white" emissiveIntensity={1.5} />
                    </mesh>
                </React.Fragment>
            ))}
            {/* Emergency lane edge reflectors (yellow/amber) */}
            {Array.from({ length: Math.floor(count / 2) }).map((_, i) => (
                <React.Fragment key={`e${i}`}>
                    <mesh position={[-(width / 2 - 3.6), 0.18, i * 10]} rotation={[-Math.PI / 2, 0, 0]}>
                        <boxGeometry args={[0.1, 0.1, 0.05]} />
                        <meshStandardMaterial color="#ffaa00" emissive="#ffaa00" emissiveIntensity={1.2} />
                    </mesh>
                    <mesh position={[(width / 2 - 3.6), 0.18, i * 10]} rotation={[-Math.PI / 2, 0, 0]}>
                        <boxGeometry args={[0.1, 0.1, 0.05]} />
                        <meshStandardMaterial color="#ffaa00" emissive="#ffaa00" emissiveIntensity={1.2} />
                    </mesh>
                </React.Fragment>
            ))}
            {/* Road edge reflectors (red) */}
            {Array.from({ length: Math.floor(count / 2) }).map((_, i) => (
                <React.Fragment key={`r${i}`}>
                    <mesh position={[-(width / 2 + 0.5), 0.18, i * 10 + 5]} rotation={[-Math.PI / 2, 0, 0]}>
                        <boxGeometry args={[0.1, 0.1, 0.05]} />
                        <meshStandardMaterial color="#ff3333" emissive="#ff3333" emissiveIntensity={1} />
                    </mesh>
                    <mesh position={[(width / 2 + 0.5), 0.18, i * 10 + 5]} rotation={[-Math.PI / 2, 0, 0]}>
                        <boxGeometry args={[0.1, 0.1, 0.05]} />
                        <meshStandardMaterial color="#ff3333" emissive="#ff3333" emissiveIntensity={1} />
                    </mesh>
                </React.Fragment>
            ))}
        </group>
    )
}

const Barriers = ({ length, width, skipRight = false, skipLeft = false }: { length: number, width: number, skipRight?: boolean, skipLeft?: boolean }) => {
    return (
        <group>
            {/* Left Barrier */}
            {!skipLeft && (
                <mesh position={[-(width / 2 + 1), 0.5, length / 2]}>
                    <boxGeometry args={[0.5, 1, length]} />
                    <meshStandardMaterial color="#ccc" />
                </mesh>
            )}
            {/* Right Barrier */}
            {!skipRight && (
                <mesh position={[width / 2 + 1, 0.5, length / 2]}>
                    <boxGeometry args={[0.5, 1, length]} />
                    <meshStandardMaterial color="#ccc" />
                </mesh>
            )}
        </group>
    )
}

export const Road = React.memo(({ segment, aiBillboards, worldSeed }: RoadProps) => {
    const { offset, type } = segment;
    if (isNaN(offset)) return null;
    const length = 200;
    const width = 30; // 3 driving lanes + 2 emergency lanes (one-way road)
    const safeOffset = Math.max(0, offset);
    const seed = Math.floor(safeOffset / 200);
    const segSeed = hash32((worldSeed ?? 1) >>> 0, seed >>> 0);

    const biomeColors = getBiomeColors(offset);

    // River/Bridge Logic: Now controlled by segment type from GameCanvas
    const isRiver = type === 'RIVER';

    const isServiceArea = type === 'SERVICE_AREA';
    
    // Truly random vendor placement - use noise-based probability
    const vendorSeed = segSeed * 31 + 17;
    const vendorChance = seededRandom(vendorSeed);
    const hasVendor = !isServiceArea && !isRiver && vendorChance > 0.78; // ~22% chance
    const vendorSide = seededRandom(vendorSeed + 1) > 0.5 ? 1 : -1;
    const vendorZ = 30 + seededRandom(vendorSeed + 2) * 140; // Random Z position

    // Randomize Wheat Fields: Only appear every 1-2km in random chunks on one or both sides
    const kmMark = Math.floor(offset / 1000);
    const hasWheatFieldLeft = !isServiceArea && !isRiver && (kmMark % 2 === 0) && seededRandom(segSeed + 20) > 0.5;
    const hasWheatFieldRight = !isServiceArea && !isRiver && (kmMark % 3 === 0) && seededRandom(segSeed + 21) > 0.4;

    // === IMPROVED SIGNAGE SYSTEM ===
    // Signs appear randomly with noise-based probability, not at fixed intervals
    const signSeed = segSeed * 13.7 + offset * 0.0091 + 99.3;
    const signChance = seededRandom(signSeed);
    const isSignLocation = !isServiceArea && !isRiver && signChance > 0.55; // ~45% chance per segment - more signs!
    
    // Determine sign type: green destination signs are most common
    const signTypeRoll = seededRandom(signSeed + 51.7);
    const isLaneDestSign = signTypeRoll < 0.5; // 50% lane destination (green overhead)
    const isSpeedLimitSign = signTypeRoll >= 0.5 && signTypeRoll < 0.65; // 15% speed limit
    const isRegularSign = signTypeRoll >= 0.65; // 35% regular multi-board sign
    
    // Sign position within segment - random Z
    const signZ = 60 + seededRandom(signSeed + 5) * 100;
    
    // Determine number of boards for regular signs (1, 2, or 3)
    const boardCountRoll = seededRandom(seed + 58);
    const boardCount = boardCountRoll < 0.4 ? 1 : boardCountRoll < 0.75 ? 2 : 3; // 40% single, 35% double, 25% triple
    
    let signText = "";
    let signSub = "";
    let signText2 = "";
    let signSub2 = "";
    let signText3 = "";
    let signSub3 = "";

    // Current km position
    const currentKm = Math.abs(offset / 1000);
    
    // Find upcoming landmarks with accurate distances
    const upcomingLandmarks = M1_LANDMARKS
        .filter(l => l.distance > currentKm)
        .sort((a, b) => a.distance - b.distance);
    const nearestLandmark = upcomingLandmarks.length > 0 ? upcomingLandmarks[0] : null;
    const secondLandmark = upcomingLandmarks.length > 1 ? upcomingLandmarks[1] : null;
    const thirdLandmark = upcomingLandmarks.length > 2 ? upcomingLandmarks[2] : null;

    // Lane destinations (M1 cities)
    const laneDestinations = {
        left: "LAHORE",
        center: nearestLandmark?.name || "PESHAWAR",
        right: "EXIT"
    };
    const laneDistances = {
        left: 367, // Lahore is at end of M1
        center: nearestLandmark ? Math.max(1, Math.floor(nearestLandmark.distance - currentKm)) : 100,
        right: Math.floor(seededRandom(seed + 60) * 5) + 1 // 1-5km to next exit
    };

    if (isRegularSign && nearestLandmark) {
        const signVariety = Math.floor(seededRandom(seed + 52) * 10);
        const distToLandmark = Math.max(1, Math.floor(nearestLandmark.distance - currentKm));
        
        // First board - nearest landmark
        signText = nearestLandmark.name;
        signSub = `${distToLandmark} KM`;
        
        // Second board - second landmark or generic message
        if (secondLandmark) {
            const dist2 = Math.max(1, Math.floor(secondLandmark.distance - currentKm));
            signText2 = secondLandmark.name;
            signSub2 = `${dist2} KM`;
        } else {
            signText2 = "PESHAWAR";
            signSub2 = `${Math.max(1, Math.floor(155 - currentKm))} KM`;
        }
        
        // Third board - third landmark or service info
        if (thirdLandmark) {
            const dist3 = Math.max(1, Math.floor(thirdLandmark.distance - currentKm));
            signText3 = thirdLandmark.name;
            signSub3 = `${dist3} KM`;
        } else {
            const infoMessages = [
                ["SERVICE AREA", `${Math.floor(seededRandom(seed + 53) * 8) + 2} KM`],
                ["REST AREA", `${Math.floor(seededRandom(seed + 54) * 10) + 2} KM`],
                ["EMERGENCY", "DIAL 130"],
                ["SPEED LIMIT", "120 KM/H"]
            ];
            const infoIdx = Math.floor(seededRandom(seed + 59) * infoMessages.length);
            signText3 = infoMessages[infoIdx][0];
            signSub3 = infoMessages[infoIdx][1];
        }
    } else if (isRegularSign) {
        // Fallback when no landmark found
        signText = "M-1 MOTORWAY";
        signSub = "DRIVE SAFELY";
        signText2 = "PESHAWAR";
        signSub2 = `${Math.max(1, Math.floor(155 - currentKm))} KM`;
        signText3 = "EMERGENCY";
        signSub3 = "DIAL 130";
    }

    const policeSeed = seed * 17.3 + offset * 0.0071 + 15.7;
    const hasPolice = !isServiceArea && !isRiver && seededRandom(policeSeed) > 0.65;
    // Use different seed calculation for true left/right distribution
    const policeSideRaw = seededRandom(policeSeed * 2.3 + 41.7);
    const policeSide = policeSideRaw > 0.5 ? 1 : -1;
    const policeZ = 30 + seededRandom(policeSeed + 3.1) * 140; // Random Z position

    // Electric Poles
    const hasElectricPole = !isServiceArea && !isRiver && (offset % 50 === 0); // Every 50m roughly (since segments are 200m, this logic needs to be per segment)
    // Actually, segments are 200m long. We can place 4 poles per segment.
    const poles = [];
    if (!isServiceArea && !isRiver) {
        for (let i = 0; i < 4; i++) {
            poles.push(<ElectricPole key={i} position={[width / 2 + 2, 0, i * 50]} />);
        }
    }

    let landmark = null;
    if (!isServiceArea && !isRiver) {
        const landmarkRoll = Math.floor(seededRandom(seed + 3) * 10);
        // Removed Minar - only show rock formations occasionally
        if (landmarkRoll === 2 || landmarkRoll === 3) landmark = <RockFormation position={[45, 0, 100]} seed={seed} />;
    }

    // Speed Camera - truly random placement (roughly every 3-8 km on average)
    const speedCameraSeed = seed * 17 + 42; // Different seed for cameras
    const hasSpeedCamera = !isServiceArea && !isRiver && seededRandom(speedCameraSeed) > 0.85; // ~15% chance per segment
    const speedCameraSide = seededRandom(speedCameraSeed + 1) > 0.5 ? 1 : -1;
    const speedCameraZ = 50 + seededRandom(speedCameraSeed + 2) * 100; // Random position 50-150m within segment

    // Billboard with more variety - truly random spawn (only on highway, not service/river)
    const billboardSeed = seed * 23.7 + offset * 0.013 + 7.3;
    const billboardChance = seededRandom(billboardSeed);
    const hasBillboardNew = !isServiceArea && !isRiver && billboardChance > 0.75; // ~25% chance
    // Use offset-based alternation plus randomness for true left/right distribution
    const billboardSideRaw = seededRandom(billboardSeed * 3.7 + 19.1);
    const billboardSideNew = billboardSideRaw > 0.5 ? 1 : -1;
    const billboardZ = 20 + seededRandom(billboardSeed + 2.9) * 160; // Random Z position 20-180m
    
    // Commercial ads only - no safety messages (those go on road signs)
    const adTexts = [
        "ZONG 4G - PAKISTAN'S NO.1", 
        "JAZZ - SUPERNET 4G", 
        "UFONE - TUM HI TO HO", 
        "TELENOR - EASY PAISA",
        "ASKARI BANK - YOUR BANK",
        "HBL - JAHAN KHWAB WAHAN RAAH",
        "UBL - YOUR PARTNER",
        "NESTLE PURE LIFE",
        "PEPSI - YEH DIL MAANGE MORE",
        "COCA-COLA - OPEN HAPPINESS",
        "OLPERS - KHALIS AUR TAAZGI",
        "TAPAL DANEDAR - JAGO TEA SHOP",
        "LIPTON - CHAI YUN BHI",
        "TOYOTA PAKISTAN",
        "HONDA ATLAS",
        "SUZUKI - WAY OF LIFE",
        "SHELL - V-POWER",
        "PSO - PREMIUM FUEL",
        "LUCKY CEMENT - BUILDING PAKISTAN",
        "HABIB METRO - YOUR METRO BANK"
    ];
    const adColors = ["#e6007e", "#ff0000", "#ff9900", "#0099cc", "#003399", "#006600", "#cc0000", "#003399", "#0033cc", "#ff0000", "#0066cc", "#660033", "#ff6600", "#cc0000", "#cc0000", "#003366", "#ffcc00", "#006633", "#003399", "#cc6600"];
    const adIdx = Math.floor(seededRandom(billboardSeed + 3) * adTexts.length);
    const adText = adTexts[adIdx];
    const adColor = adColors[adIdx % adColors.length];
    const billboardTexture = aiBillboards.length > 0 ? aiBillboards[Math.floor(seededRandom(billboardSeed + 4) * aiBillboards.length)] : undefined;

    const segmentIndex = Math.floor(offset / 200);

    return (
        <group position={[0, 0, offset]}>
            {isRiver ? (
                <Bridge length={length} width={width} />
            ) : (
                <>
                    {/* Main Road Surface - 30m wide: ONE-WAY with 3 driving lanes + 2 emergency lanes */}
                    {/* Layout: [3m emergency][5m lane][5m lane][5m lane][3m emergency] = ~21m driving + margins */}
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, length / 2]} receiveShadow>
                        <planeGeometry args={[width, length]} />
                        <meshStandardMaterial color="#2a2a2a" roughness={0.95} />
                    </mesh>
                    
                    {/* Road grain/texture overlay */}
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.155, length / 2]}>
                        <planeGeometry args={[width, length]} />
                        <meshStandardMaterial color="#1a1a1a" roughness={1} transparent opacity={0.3} />
                    </mesh>
                    
                    {/* LEFT Yellow Emergency Lane (3.5m wide) */}
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-width/2 + 1.75, 0.16, length / 2]}>
                        <planeGeometry args={[3.5, length]} />
                        <meshStandardMaterial color="#3a3a3a" roughness={0.9} />
                    </mesh>
                    {/* Left emergency yellow solid line */}
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-width/2 + 3.6, 0.165, length / 2]}>
                        <planeGeometry args={[0.2, length]} />
                        <meshBasicMaterial color="#ffcc00" />
                    </mesh>
                    
                    {/* RIGHT Yellow Emergency Lane (3.5m wide) */}
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[width/2 - 1.75, 0.16, length / 2]}>
                        <planeGeometry args={[3.5, length]} />
                        <meshStandardMaterial color="#3a3a3a" roughness={0.9} />
                    </mesh>
                    {/* Right emergency yellow solid line */}
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[width/2 - 3.6, 0.165, length / 2]}>
                        <planeGeometry args={[0.2, length]} />
                        <meshBasicMaterial color="#ffcc00" />
                    </mesh>
                    
                    {/* White dashed lane markings for 3 lanes */}
                    {/* Lanes are between -11.4m and +11.4m (22.8m / 3 = ~7.6m per lane) */}
                    {/* Lane divider 1: at -3.8m */}
                    {Array.from({ length: 10 }).map((_, i) => (
                        <mesh key={`l1${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[-3.8, 0.165, i * 20 + 5]}>
                            <planeGeometry args={[0.2, 10]} />
                            <meshBasicMaterial color="white" />
                        </mesh>
                    ))}
                    {/* Lane divider 2: at +3.8m */}
                    {Array.from({ length: 10 }).map((_, i) => (
                        <mesh key={`l2${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[3.8, 0.165, i * 20 + 5]}>
                            <planeGeometry args={[0.2, 10]} />
                            <meshBasicMaterial color="white" />
                        </mesh>
                    ))}

                    <Reflectors length={length} width={width} />
                    <Barriers length={length} width={width} skipRight={isServiceArea} />

                    {/* Shoulders */}
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, length / 2]} receiveShadow>
                        <planeGeometry args={[width + 12, length]} />
                        <meshStandardMaterial color={biomeColors.ground} roughness={1} />
                    </mesh>
                </>
            )}

            {/* Electric Poles */}
            {poles}

            {!isServiceArea && !isRiver ? (
                <>
                    {/* Wheat fields in random chunks */}
                    {hasWheatFieldRight && (
                        <WheatField position={[width / 2 + 45, 0, length / 2]} width={60} length={length} seed={hash32(segSeed, 101)} color={biomeColors.wheat} />
                    )}
                    {hasWheatFieldLeft && (
                        <WheatField position={[-(width / 2 + 45), 0, length / 2]} width={60} length={length} seed={hash32(segSeed, 102)} color={biomeColors.wheat} />
                    )}

                    <ProceduralVegetation offsetZ={offset} width={width} colors={biomeColors} worldSeed={worldSeed} />
                    <Animals offsetZ={offset} width={width} />

                    {/* Billboard with random position and side */}
                    {hasBillboardNew && (
                        <Billboard
                            position={[billboardSideNew * (width / 2 + 5), 0, billboardZ]}
                            texture={billboardTexture}
                            text={adText}
                            color={adColor}
                            side={billboardSideNew}
                        />
                    )}

                    {hasVendor && (
                        <RoadsideVendor position={[vendorSide * (width / 2 + 8), 0, vendorZ]} seed={seed} />
                    )}

                    {/* Improved Sign System - varied positions */}
                    {isSignLocation && isRegularSign && (
                        <RoadSign 
                            position={[0, 0, signZ]} 
                            text={signText} 
                            subText={signSub}
                            text2={signText2}
                            subText2={signSub2}
                            text3={signText3}
                            subText3={signSub3}
                            boardCount={boardCount}
                        />
                    )}
                    
                    {isSignLocation && isLaneDestSign && (
                        <LaneDestinationSign 
                            position={[0, 0, signZ]}
                            leftDest={laneDestinations.left}
                            centerDest={laneDestinations.center}
                            rightDest={laneDestinations.right}
                            leftKm={laneDistances.left}
                            centerKm={laneDistances.center}
                            rightKm={laneDistances.right}
                        />
                    )}
                    
                    {isSignLocation && isSpeedLimitSign && (
                        <SpeedLimitSign position={[width / 2 + 3, 0, signZ]} limit={120} />
                    )}

                    {/* Speed Camera - random placement */}
                    {hasSpeedCamera && (
                        <SpeedCamera position={[speedCameraSide * (width / 2 + 2), 0, speedCameraZ]} />
                    )}

                    {hasPolice && (
                        <PoliceCar position={[policeSide * (width / 2 + 4), 0, policeZ]} rotation={[0, policeSide === 1 ? -Math.PI / 2 : Math.PI / 2, 0]} />
                    )}

                    {landmark}
                </>
            ) : null}

            {isServiceArea && (
                <>
                    {/* Service Road Exit Ramp from Highway - Curved approach */}
                    {/* First segment: exits from highway at an angle */}
                    <mesh rotation={[-Math.PI / 2, 0, -Math.PI * 0.12]} position={[width/2 + 15, 0.04, 130]} receiveShadow>
                        <planeGeometry args={[35, 18]} />
                        <meshStandardMaterial color="#333" roughness={0.9} />
                    </mesh>
                    {/* Second segment: curves toward service area */}
                    <mesh rotation={[-Math.PI / 2, 0, -Math.PI * 0.06]} position={[width/2 + 30, 0.04, 110]} receiveShadow>
                        <planeGeometry args={[40, 18]} />
                        <meshStandardMaterial color="#333" roughness={0.9} />
                    </mesh>
                    
                    {/* Exit ramp lane markings following the curve */}
                    <mesh rotation={[-Math.PI / 2, 0, -Math.PI * 0.12]} position={[width/2 + 15, 0.05, 130]}>
                        <planeGeometry args={[33, 0.3]} />
                        <meshBasicMaterial color="#ffff00" />
                    </mesh>
                    <mesh rotation={[-Math.PI / 2, 0, -Math.PI * 0.06]} position={[width/2 + 30, 0.05, 110]}>
                        <planeGeometry args={[38, 0.3]} />
                        <meshBasicMaterial color="#ffff00" />
                    </mesh>
                    
                    {/* Exit ramp edge markings */}
                    <mesh rotation={[-Math.PI / 2, 0, -Math.PI * 0.12]} position={[width/2 + 15, 0.05, 138]}>
                        <planeGeometry args={[35, 0.5]} />
                        <meshBasicMaterial color="#ffffff" />
                    </mesh>
                    <mesh rotation={[-Math.PI / 2, 0, -Math.PI * 0.12]} position={[width/2 + 15, 0.05, 122]}>
                        <planeGeometry args={[35, 0.5]} />
                        <meshBasicMaterial color="#ffffff" />
                    </mesh>
                    
                    {/* Service Area Sign - positioned before the curve */}
                    <group position={[width/2 + 3, 0, 150]}>
                        <mesh position={[0, 3, 0]}>
                            <cylinderGeometry args={[0.15, 0.15, 6]} />
                            <meshStandardMaterial color="#333" />
                        </mesh>
                        <mesh position={[0, 5.5, 0]}>
                            <boxGeometry args={[6, 3, 0.2]} />
                            <meshStandardMaterial color="#003366" />
                        </mesh>
                        <Text position={[0, 6, 0.15]} fontSize={0.6} color="white">
                            SERVICE AREA
                        </Text>
                        <Text position={[0, 5, 0.15]} fontSize={0.5} color="#ffff00">
                            → EXIT
                        </Text>
                    </group>
                    
                    <ServiceArea position={[(width/2 + 120), 0, 100]} />
                </>
            )}
        </group>
    )
});
