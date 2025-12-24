import React, { useMemo, useRef, useLayoutEffect } from 'react';
import * as THREE from 'three';
import { Object3D } from 'three';
import { Text } from '@react-three/drei';
import { TerrainElement, Hill, BiomeType, generateTerrain } from '../utils/terrainGenerator';
import { createRng, hash32 } from '../utils/rng';

// ============ INDIVIDUAL ELEMENT COMPONENTS ============

// Pakistani Roadside Shrine (Mazaar/Dargah)
export const Shrine = ({ position, rotation, scale, variant }: { 
    position: [number, number, number]; 
    rotation: number;
    scale: number;
    variant: number;
}) => {
    const colors = ['#00aa00', '#ffffff', '#ffcc00'][variant % 3];
    
    return (
        <group position={position} rotation={[0, rotation, 0]} scale={scale}>
            {/* Base platform */}
            <mesh position={[0, 0.3, 0]} castShadow>
                <boxGeometry args={[4, 0.6, 4]} />
                <meshStandardMaterial color="#e0e0e0" />
            </mesh>
            
            {/* Main structure */}
            <mesh position={[0, 2, 0]} castShadow>
                <boxGeometry args={[3, 3, 3]} />
                <meshStandardMaterial color="#f5f5f5" />
            </mesh>
            
            {/* Dome */}
            <mesh position={[0, 4, 0]} castShadow>
                <sphereGeometry args={[1.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color={colors} />
            </mesh>
            
            {/* Finial */}
            <mesh position={[0, 5.2, 0]}>
                <sphereGeometry args={[0.2, 8, 8]} />
                <meshStandardMaterial color="#ffd700" metalness={0.8} />
            </mesh>
            
            {/* Flags */}
            <mesh position={[1.8, 3, 0]} rotation={[0, 0, 0.2]}>
                <planeGeometry args={[0.8, 1.2]} />
                <meshStandardMaterial color={colors} side={THREE.DoubleSide} />
            </mesh>
            
            {/* Entrance */}
            <mesh position={[0, 1.2, 1.51]}>
                <planeGeometry args={[1.2, 2]} />
                <meshStandardMaterial color="#333" />
            </mesh>
        </group>
    );
};

// Chai Dhaba (Roadside Tea Stall)
export const Dhaba = ({ position, rotation, scale, variant }: {
    position: [number, number, number];
    rotation: number;
    scale: number;
    variant: number;
}) => {
    const roofColors = ['#cc0000', '#0066cc', '#009900'][variant % 3];
    const names = ['QUETTA CHAI', 'HIGHWAY DHABA', 'TRUCK STOP'][variant % 3];
    
    return (
        <group position={position} rotation={[0, rotation, 0]} scale={scale}>
            {/* Main structure */}
            <mesh position={[0, 1.5, 0]} castShadow>
                <boxGeometry args={[6, 3, 4]} />
                <meshStandardMaterial color="#d4a574" />
            </mesh>
            
            {/* Tin roof */}
            <mesh position={[0, 3.3, 0]} rotation={[0, 0, 0.1]} castShadow>
                <boxGeometry args={[7, 0.1, 5]} />
                <meshStandardMaterial color={roofColors} metalness={0.6} roughness={0.4} />
            </mesh>
            
            {/* Awning */}
            <mesh position={[0, 2.5, 2.5]} rotation={[-0.3, 0, 0]}>
                <boxGeometry args={[6, 0.05, 2]} />
                <meshStandardMaterial color="#f5f5dc" />
            </mesh>
            
            {/* Counter */}
            <mesh position={[0, 0.6, 2]}>
                <boxGeometry args={[4, 1.2, 0.8]} />
                <meshStandardMaterial color="#8b4513" />
            </mesh>
            
            {/* Charpai (bed) */}
            <mesh position={[-4, 0.3, 0]}>
                <boxGeometry args={[2, 0.4, 1.2]} />
                <meshStandardMaterial color="#5d3a1a" />
            </mesh>
            
            {/* Sign board */}
            <mesh position={[0, 4, 0]}>
                <boxGeometry args={[4, 1, 0.1]} />
                <meshStandardMaterial color="#ffffff" />
            </mesh>
            <Text 
                position={[0, 4, 0.1]} 
                fontSize={0.4} 
                color="#cc0000"
                anchorX="center"
                anchorY="middle"
            >
                {names}
            </Text>
        </group>
    );
};

// Water Tank (common in Pakistani countryside)
export const WaterTank = ({ position, scale }: {
    position: [number, number, number];
    scale: number;
}) => {
    return (
        <group position={position} scale={scale}>
            {/* Tower legs */}
            {[[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].map(([x, z], i) => (
                <mesh key={i} position={[x, 3, z]} castShadow>
                    <cylinderGeometry args={[0.2, 0.3, 6]} />
                    <meshStandardMaterial color="#666" metalness={0.5} />
                </mesh>
            ))}
            
            {/* Cross braces */}
            <mesh position={[0, 2, 0]} rotation={[0, Math.PI / 4, 0]}>
                <boxGeometry args={[4.5, 0.1, 0.1]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            <mesh position={[0, 4, 0]} rotation={[0, -Math.PI / 4, 0]}>
                <boxGeometry args={[4.5, 0.1, 0.1]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            
            {/* Tank */}
            <mesh position={[0, 6.5, 0]} castShadow>
                <cylinderGeometry args={[2, 2, 3, 16]} />
                <meshStandardMaterial color="#333" />
            </mesh>
            
            {/* Tank lid */}
            <mesh position={[0, 8.1, 0]}>
                <cylinderGeometry args={[2.1, 2.1, 0.2, 16]} />
                <meshStandardMaterial color="#222" />
            </mesh>
        </group>
    );
};

// Electric Pylon
export const Pylon = ({ position, scale }: {
    position: [number, number, number];
    scale: number;
}) => {
    return (
        <group position={position} scale={scale}>
            {/* Main pole */}
            <mesh position={[0, 6, 0]} castShadow>
                <cylinderGeometry args={[0.15, 0.25, 12]} />
                <meshStandardMaterial color="#5a5a5a" metalness={0.4} />
            </mesh>
            
            {/* Cross arm */}
            <mesh position={[0, 10, 0]}>
                <boxGeometry args={[4, 0.15, 0.15]} />
                <meshStandardMaterial color="#5a5a5a" />
            </mesh>
            
            {/* Insulators */}
            {[-1.5, 0, 1.5].map((x, i) => (
                <mesh key={i} position={[x, 10.3, 0]}>
                    <cylinderGeometry args={[0.08, 0.1, 0.4]} />
                    <meshStandardMaterial color="#4a3728" />
                </mesh>
            ))}
            
            {/* Wires (simplified) */}
            {[-1.5, 0, 1.5].map((x, i) => (
                <mesh key={`w${i}`} position={[x, 10.5, 30]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.02, 0.02, 60]} />
                    <meshStandardMaterial color="#1a1a1a" />
                </mesh>
            ))}
        </group>
    );
};

// Windmill (traditional or modern)
export const Windmill = ({ position, rotation, scale, variant }: {
    position: [number, number, number];
    rotation: number;
    scale: number;
    variant: number;
}) => {
    const bladeRef = useRef<THREE.Group>(null);
    
    return (
        <group position={position} rotation={[0, rotation, 0]} scale={scale}>
            {/* Tower */}
            <mesh position={[0, 8, 0]} castShadow>
                <cylinderGeometry args={[0.5, 1, 16]} />
                <meshStandardMaterial color="#e0e0e0" />
            </mesh>
            
            {/* Nacelle */}
            <mesh position={[0, 16, 1]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.8, 0.8, 3]} />
                <meshStandardMaterial color="#f0f0f0" />
            </mesh>
            
            {/* Hub */}
            <mesh position={[0, 16, 2.8]}>
                <sphereGeometry args={[0.5, 8, 8]} />
                <meshStandardMaterial color="#ccc" />
            </mesh>
            
            {/* Blades */}
            <group ref={bladeRef} position={[0, 16, 3]}>
                {[0, 1, 2].map(i => (
                    <mesh key={i} position={[0, 0, 0]} rotation={[0, 0, (i * Math.PI * 2) / 3]}>
                        <boxGeometry args={[0.3, 8, 0.1]} />
                        <meshStandardMaterial color="#f5f5f5" />
                    </mesh>
                ))}
            </group>
        </group>
    );
};

// Haystack
export const Haystack = ({ position, rotation, scale }: {
    position: [number, number, number];
    rotation: number;
    scale: number;
}) => {
    return (
        <group position={position} rotation={[0, rotation, 0]} scale={scale}>
            <mesh position={[0, 1, 0]} castShadow>
                <coneGeometry args={[1.5, 2, 8]} />
                <meshStandardMaterial color="#d4a84b" roughness={1} />
            </mesh>
            <mesh position={[0, 0.2, 0]} castShadow>
                <cylinderGeometry args={[1.5, 1.8, 0.4, 8]} />
                <meshStandardMaterial color="#c49a3b" roughness={1} />
            </mesh>
        </group>
    );
};

// Traditional Well
export const Well = ({ position, scale }: {
    position: [number, number, number];
    scale: number;
}) => {
    return (
        <group position={position} scale={scale}>
            {/* Stone base */}
            <mesh position={[0, 0.5, 0]} castShadow>
                <cylinderGeometry args={[1.2, 1.4, 1, 12]} />
                <meshStandardMaterial color="#8b7355" roughness={0.9} />
            </mesh>
            
            {/* Well opening */}
            <mesh position={[0, 1.05, 0]}>
                <torusGeometry args={[0.8, 0.15, 8, 16]} />
                <meshStandardMaterial color="#666" />
            </mesh>
            
            {/* Support posts */}
            <mesh position={[-0.8, 1.8, 0]}>
                <cylinderGeometry args={[0.1, 0.1, 2.5]} />
                <meshStandardMaterial color="#5d4037" />
            </mesh>
            <mesh position={[0.8, 1.8, 0]}>
                <cylinderGeometry args={[0.1, 0.1, 2.5]} />
                <meshStandardMaterial color="#5d4037" />
            </mesh>
            
            {/* Cross beam */}
            <mesh position={[0, 3, 0]}>
                <boxGeometry args={[2, 0.15, 0.15]} />
                <meshStandardMaterial color="#5d4037" />
            </mesh>
            
            {/* Pulley */}
            <mesh position={[0, 2.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.2, 0.05, 8, 16]} />
                <meshStandardMaterial color="#444" metalness={0.6} />
            </mesh>
            
            {/* Bucket */}
            <mesh position={[0, 1.5, 0]}>
                <cylinderGeometry args={[0.15, 0.2, 0.4, 8]} />
                <meshStandardMaterial color="#8b4513" />
            </mesh>
        </group>
    );
};

// Parked Truck (broken down or resting)
export const ParkedTruck = ({ position, rotation, scale, variant }: {
    position: [number, number, number];
    rotation: number;
    scale: number;
    variant: number;
}) => {
    const colors = ['#cc0000', '#0066cc', '#ffcc00'][variant % 3];
    
    return (
        <group position={position} rotation={[0, rotation, 0]} scale={scale}>
            {/* Cab */}
            <mesh position={[0, 1.2, -1.5]} castShadow>
                <boxGeometry args={[2.2, 2, 2]} />
                <meshStandardMaterial color={colors} />
            </mesh>
            
            {/* Windshield */}
            <mesh position={[0, 1.5, -2.51]}>
                <planeGeometry args={[1.8, 1]} />
                <meshStandardMaterial color="#1a3a5c" metalness={0.9} transparent opacity={0.7} />
            </mesh>
            
            {/* Cargo area */}
            <mesh position={[0, 1.5, 1.5]} castShadow>
                <boxGeometry args={[2.4, 2.5, 5]} />
                <meshStandardMaterial color="#2a5298" />
            </mesh>
            
            {/* Wheels */}
            {[[-1, -2], [1, -2], [-1, 0.5], [1, 0.5], [-1, 3], [1, 3]].map(([x, z], i) => (
                <mesh key={i} position={[x, 0.4, z]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.4, 0.4, 0.3, 12]} />
                    <meshStandardMaterial color="#1a1a1a" />
                </mesh>
            ))}
            
            {/* Decorative art on sides */}
            <mesh position={[1.21, 1.5, 1.5]}>
                <planeGeometry args={[4.8, 2.2]} />
                <meshStandardMaterial color="#ffcc00" />
            </mesh>
        </group>
    );
};

// Tractor
export const Tractor = ({ position, rotation, scale }: {
    position: [number, number, number];
    rotation: number;
    scale: number;
}) => {
    return (
        <group position={position} rotation={[0, rotation, 0]} scale={scale}>
            {/* Body */}
            <mesh position={[0, 0.8, 0]} castShadow>
                <boxGeometry args={[1.2, 1, 2]} />
                <meshStandardMaterial color="#cc0000" />
            </mesh>
            
            {/* Engine hood */}
            <mesh position={[0, 0.7, -1.2]} castShadow>
                <boxGeometry args={[0.8, 0.8, 1]} />
                <meshStandardMaterial color="#cc0000" />
            </mesh>
            
            {/* Roof */}
            <mesh position={[0, 1.8, 0.2]}>
                <boxGeometry args={[1.4, 0.1, 1.5]} />
                <meshStandardMaterial color="#ffcc00" />
            </mesh>
            
            {/* Big rear wheels */}
            <mesh position={[-0.7, 0.6, 0.5]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.6, 0.6, 0.3, 12]} />
                <meshStandardMaterial color="#1a1a1a" />
            </mesh>
            <mesh position={[0.7, 0.6, 0.5]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.6, 0.6, 0.3, 12]} />
                <meshStandardMaterial color="#1a1a1a" />
            </mesh>
            
            {/* Small front wheels */}
            <mesh position={[-0.5, 0.3, -1]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.3, 0.3, 0.2, 12]} />
                <meshStandardMaterial color="#1a1a1a" />
            </mesh>
            <mesh position={[0.5, 0.3, -1]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.3, 0.3, 0.2, 12]} />
                <meshStandardMaterial color="#1a1a1a" />
            </mesh>
        </group>
    );
};

// Milestone (km marker)
export const Milestone = ({ position, km }: {
    position: [number, number, number];
    km: number;
}) => {
    return (
        <group position={position}>
            {/* Stone post */}
            <mesh position={[0, 0.5, 0]} castShadow>
                <boxGeometry args={[0.3, 1, 0.15]} />
                <meshStandardMaterial color="#e0e0e0" />
            </mesh>
            
            {/* Top cap */}
            <mesh position={[0, 1.05, 0]}>
                <boxGeometry args={[0.35, 0.1, 0.2]} />
                <meshStandardMaterial color="#cc0000" />
            </mesh>
            
            {/* Number plate */}
            <mesh position={[0, 0.6, 0.08]}>
                <planeGeometry args={[0.25, 0.3]} />
                <meshStandardMaterial color="#ffcc00" />
            </mesh>
            
            <Text
                position={[0, 0.6, 0.09]}
                fontSize={0.12}
                color="#000"
                anchorX="center"
                anchorY="middle"
            >
                {km}
            </Text>
        </group>
    );
};

// Painted Rock (common roadside decoration in Pakistan)
export const PaintedRock = ({ position, scale, variant }: {
    position: [number, number, number];
    scale: number;
    variant: number;
}) => {
    const colors = ['#ffffff', '#ff0000', '#00ff00', '#ffcc00', '#00ccff'][variant % 5];
    const patterns = [
        { stripes: true },
        { dots: true },
        { solid: true }
    ][variant % 3];
    
    return (
        <group position={position} scale={scale}>
            <mesh castShadow>
                <dodecahedronGeometry args={[0.4, 0]} />
                <meshStandardMaterial color={colors} roughness={0.8} />
            </mesh>
            {patterns.stripes && (
                <mesh position={[0, 0.1, 0.3]} rotation={[0, 0, Math.PI / 4]}>
                    <boxGeometry args={[0.5, 0.02, 0.02]} />
                    <meshStandardMaterial color={variant % 2 === 0 ? '#fff' : '#000'} />
                </mesh>
            )}
        </group>
    );
};

// Cactus (for desert biome)
export const Cactus = ({ position, rotation, scale, variant }: {
    position: [number, number, number];
    rotation: number;
    scale: number;
    variant: number;
}) => {
    return (
        <group position={position} rotation={[0, rotation, 0]} scale={scale}>
            {/* Main stem */}
            <mesh position={[0, 1, 0]} castShadow>
                <cylinderGeometry args={[0.2, 0.25, 2, 8]} />
                <meshStandardMaterial color="#2d5a27" />
            </mesh>
            
            {/* Arms (only some variants) */}
            {variant > 0 && (
                <>
                    <mesh position={[0.3, 1.2, 0]} rotation={[0, 0, -0.8]}>
                        <cylinderGeometry args={[0.12, 0.15, 0.8, 6]} />
                        <meshStandardMaterial color="#2d5a27" />
                    </mesh>
                    <mesh position={[0.5, 1.5, 0]} rotation={[0, 0, 0]}>
                        <cylinderGeometry args={[0.1, 0.12, 0.6, 6]} />
                        <meshStandardMaterial color="#2d5a27" />
                    </mesh>
                </>
            )}
            {variant > 1 && (
                <mesh position={[-0.25, 0.8, 0]} rotation={[0, 0, 0.9]}>
                    <cylinderGeometry args={[0.1, 0.12, 0.6, 6]} />
                    <meshStandardMaterial color="#2d5a27" />
                </mesh>
            )}
        </group>
    );
};

// Palm Tree (for variety)
export const PalmTree = ({ position, rotation, scale }: {
    position: [number, number, number];
    rotation: number;
    scale: number;
}) => {
    return (
        <group position={position} rotation={[0, rotation, 0]} scale={scale}>
            {/* Trunk */}
            <mesh position={[0, 2.5, 0]} castShadow>
                <cylinderGeometry args={[0.15, 0.25, 5, 8]} />
                <meshStandardMaterial color="#8b6914" roughness={0.9} />
            </mesh>
            
            {/* Fronds */}
            {[0, 1, 2, 3, 4, 5].map(i => (
                <mesh 
                    key={i} 
                    position={[
                        Math.cos(i * Math.PI / 3) * 0.5,
                        5,
                        Math.sin(i * Math.PI / 3) * 0.5
                    ]} 
                    rotation={[
                        Math.cos(i * Math.PI / 3) * 0.8,
                        i * Math.PI / 3,
                        0
                    ]}
                >
                    <boxGeometry args={[0.3, 0.02, 2]} />
                    <meshStandardMaterial color="#228b22" />
                </mesh>
            ))}
        </group>
    );
};

// Reed (for water-adjacent areas)
export const Reed = ({ position, scale }: {
    position: [number, number, number];
    scale: number;
}) => {
    const baseSeed = useMemo(() => {
        const x = Math.floor(position[0] * 100);
        const z = Math.floor(position[2] * 100);
        return hash32(x, z);
    }, [position]);

    return (
        <group position={position} scale={scale}>
            {[0, 0.1, -0.1, 0.05, -0.05].map((offset, i) => {
                const rng = createRng(hash32(baseSeed, i));
                const rx = (rng.float() - 0.5) * 0.2;
                const rz = (rng.float() - 0.5) * 0.2;
                return (
                    <mesh 
                        key={i} 
                        position={[offset, 0.5 + i * 0.1, offset * 0.5]}
                        rotation={[rx, 0, rz]}
                    >
                        <cylinderGeometry args={[0.02, 0.03, 1 + i * 0.2, 4]} />
                        <meshStandardMaterial color="#5d4e37" />
                    </mesh>
                );
            })}
            {/* Cattail top */}
            <mesh position={[0, 1.3, 0]}>
                <cylinderGeometry args={[0.05, 0.04, 0.25, 8]} />
                <meshStandardMaterial color="#4a3728" />
            </mesh>
        </group>
    );
};

// ============ MAIN PROCEDURAL VEGETATION COMPONENT ============
// This is a drop-in replacement for the old Vegetation component

interface VegetationProps {
    offsetZ: number;
    width: number;
    worldSeed: number;
    colors: {
        grass: string;
        treeDark: string;
        treeLight: string;
        ground: string;
        wheat: string;
    };
}

export const ProceduralVegetation = ({ offsetZ, width, colors, worldSeed }: VegetationProps) => {
    // Refs for InstancedMeshes
    const pineTrunkMesh = useRef<THREE.InstancedMesh>(null);
    const pineLeavesMesh = useRef<THREE.InstancedMesh>(null);
    const oakTrunkMesh = useRef<THREE.InstancedMesh>(null);
    const oakLeavesMesh = useRef<THREE.InstancedMesh>(null);
    const palmTrunkMesh = useRef<THREE.InstancedMesh>(null);
    const palmLeavesMesh = useRef<THREE.InstancedMesh>(null);
    const grassMesh = useRef<THREE.InstancedMesh>(null);
    const rockMesh = useRef<THREE.InstancedMesh>(null);
    const flowerMesh = useRef<THREE.InstancedMesh>(null);
    const shrubMesh = useRef<THREE.InstancedMesh>(null);
    const cactusMesh = useRef<THREE.InstancedMesh>(null);
    const boulderMesh = useRef<THREE.InstancedMesh>(null);

    // Generate terrain data using the new procedural system
    const { elements, hills, counts, biome } = useMemo(() => {
        const segmentLength = 200;
        
        // Generate with Poisson disk sampling and collision avoidance
        const terrain = generateTerrain(offsetZ, segmentLength, width, worldSeed);
        
        // Count elements by type
        const _counts = {
            pine: 0,
            oak: 0,
            palm: 0,
            grass: 0,
            rock: 0,
            flower: 0,
            shrub: 0,
            cactus: 0,
            boulder: 0
        };
        
        terrain.elements.forEach(el => {
            if (el.type === 'pine') _counts.pine++;
            else if (el.type === 'oak') _counts.oak++;
            else if (el.type === 'palm') _counts.palm++;
            else if (el.type === 'grass') _counts.grass++;
            else if (el.type === 'rock') _counts.rock++;
            else if (el.type === 'flower') _counts.flower++;
            else if (el.type === 'bush') _counts.shrub++;
            else if (el.type === 'cactus') _counts.cactus++;
            else if (el.type === 'boulder') _counts.boulder++;
        });
        
        return {
            elements: terrain.elements,
            hills: terrain.hills,
            counts: _counts,
            biome: terrain.biome
        };
    }, [offsetZ, width, worldSeed]);

    // Update instanced meshes
    useLayoutEffect(() => {
        const tempObject = new Object3D();
        let pineIdx = 0, oakIdx = 0, palmIdx = 0;
        let grassIdx = 0, rockIdx = 0, flowerIdx = 0;
        let shrubIdx = 0, cactusIdx = 0, boulderIdx = 0;

        elements.forEach((el) => {
            const { x, y, z, scale, rotation, type, colorVariant } = el;

            if (type === 'pine') {
                // Pine Trunk
                tempObject.position.set(x, y + 1 * scale, z);
                tempObject.rotation.set(0, rotation, 0);
                tempObject.scale.set(scale * 0.8, scale, scale * 0.8);
                tempObject.updateMatrix();
                if (pineTrunkMesh.current) pineTrunkMesh.current.setMatrixAt(pineIdx, tempObject.matrix);

                // Pine Leaves (Cone)
                tempObject.position.set(x, y + 3.5 * scale, z);
                tempObject.scale.set(scale, scale, scale);
                tempObject.updateMatrix();
                if (pineLeavesMesh.current) {
                    pineLeavesMesh.current.setMatrixAt(pineIdx, tempObject.matrix);
                    const base = new THREE.Color(colors.treeDark);
                    const varColor = new THREE.Color(colorVariant > 0.5 ? "#1b5e20" : "#2e7d32");
                    base.lerp(varColor, 0.5);
                    pineLeavesMesh.current.setColorAt(pineIdx, base);
                }
                pineIdx++;
            }
            else if (type === 'oak') {
                // Oak Trunk
                tempObject.position.set(x, y + 1 * scale, z);
                tempObject.rotation.set(0, rotation, 0);
                tempObject.scale.set(scale * 1.2, scale, scale * 1.2);
                tempObject.updateMatrix();
                if (oakTrunkMesh.current) oakTrunkMesh.current.setMatrixAt(oakIdx, tempObject.matrix);

                // Oak Leaves (Blob)
                tempObject.position.set(x, y + 3 * scale, z);
                tempObject.scale.set(scale * 1.5, scale * 1.5, scale * 1.5);
                tempObject.rotation.set(colorVariant * 0.5, rotation, 0);
                tempObject.updateMatrix();
                if (oakLeavesMesh.current) {
                    oakLeavesMesh.current.setMatrixAt(oakIdx, tempObject.matrix);
                    const base = new THREE.Color(colors.treeLight);
                    const varColor = new THREE.Color(colorVariant > 0.7 ? "#4caf50" : "#81c784");
                    base.lerp(varColor, 0.5);
                    oakLeavesMesh.current.setColorAt(oakIdx, base);
                }
                oakIdx++;
            }
            else if (type === 'palm') {
                // Palm Trunk
                tempObject.position.set(x, y + 2.5 * scale, z);
                tempObject.rotation.set(0, rotation, 0);
                tempObject.scale.set(scale * 0.6, scale, scale * 0.6);
                tempObject.updateMatrix();
                if (palmTrunkMesh.current) palmTrunkMesh.current.setMatrixAt(palmIdx, tempObject.matrix);

                // Palm top
                tempObject.position.set(x, y + 5 * scale, z);
                tempObject.scale.set(scale * 2, scale * 0.5, scale * 2);
                tempObject.updateMatrix();
                if (palmLeavesMesh.current) {
                    palmLeavesMesh.current.setMatrixAt(palmIdx, tempObject.matrix);
                    palmLeavesMesh.current.setColorAt(palmIdx, new THREE.Color("#228b22"));
                }
                palmIdx++;
            }
            else if (type === 'grass') {
                const bladeAngle = (grassIdx % 8) * Math.PI / 4;
                const tiltOutward = 0.1 + (grassIdx % 3) * 0.15;
                
                tempObject.position.set(x, y + 0.35 * scale, z);
                tempObject.rotation.set(tiltOutward, bladeAngle, 0);
                tempObject.scale.set(scale * 0.6, scale * 1.8, scale * 0.15);
                tempObject.updateMatrix();
                if (grassMesh.current) {
                    grassMesh.current.setMatrixAt(grassIdx, tempObject.matrix);
                    const base = new THREE.Color(colors.grass);
                    const varColors = ["#1a4d1a", "#2d5a1e", "#3d7a2e", "#4a8c32", "#5a9c42"];
                    const varColor = new THREE.Color(varColors[Math.floor(colorVariant * varColors.length)]);
                    base.lerp(varColor, 0.5);
                    grassMesh.current.setColorAt(grassIdx, base);
                }
                grassIdx++;
            }
            else if (type === 'rock') {
                tempObject.position.set(x, y + 0.4 * scale, z);
                tempObject.rotation.set(colorVariant * 0.5, rotation, 0);
                tempObject.scale.set(scale * 1.2, scale * 0.8, scale);
                tempObject.updateMatrix();
                if (rockMesh.current) rockMesh.current.setMatrixAt(rockIdx, tempObject.matrix);
                rockIdx++;
            }
            else if (type === 'flower') {
                tempObject.position.set(x, y + 0.15 * scale, z);
                tempObject.rotation.set(0, rotation, 0);
                tempObject.scale.set(scale, scale, scale);
                tempObject.updateMatrix();
                if (flowerMesh.current) {
                    flowerMesh.current.setMatrixAt(flowerIdx, tempObject.matrix);
                    const flowerColors = ['#ff6b9d', '#ffb347', '#87ceeb', '#dda0dd', '#f0e68c', '#ff6347', '#98d8c8'];
                    const colorIdx = Math.floor(colorVariant * flowerColors.length);
                    flowerMesh.current.setColorAt(flowerIdx, new THREE.Color(flowerColors[colorIdx]));
                }
                flowerIdx++;
            }
            else if (type === 'bush') {
                tempObject.position.set(x, y + 0.5 * scale, z);
                tempObject.rotation.set(0, rotation, 0);
                tempObject.scale.set(scale, scale * 0.8, scale);
                tempObject.updateMatrix();
                if (shrubMesh.current) {
                    shrubMesh.current.setMatrixAt(shrubIdx, tempObject.matrix);
                    shrubMesh.current.setColorAt(shrubIdx, new THREE.Color(colorVariant > 0.5 ? "#3d5c3d" : "#4a6a4a"));
                }
                shrubIdx++;
            }
            else if (type === 'cactus') {
                tempObject.position.set(x, y + 1 * scale, z);
                tempObject.rotation.set(0, rotation, 0);
                tempObject.scale.set(scale, scale, scale);
                tempObject.updateMatrix();
                if (cactusMesh.current) cactusMesh.current.setMatrixAt(cactusIdx, tempObject.matrix);
                cactusIdx++;
            }
            else if (type === 'boulder') {
                tempObject.position.set(x, y + 0.8 * scale, z);
                tempObject.rotation.set(colorVariant, rotation, colorVariant * 0.5);
                tempObject.scale.set(scale * 1.5, scale, scale * 1.3);
                tempObject.updateMatrix();
                if (boulderMesh.current) boulderMesh.current.setMatrixAt(boulderIdx, tempObject.matrix);
                boulderIdx++;
            }
        });

        // Update all instance matrices and colors
        const meshes = [
            { ref: pineTrunkMesh, hasColor: false },
            { ref: pineLeavesMesh, hasColor: true },
            { ref: oakTrunkMesh, hasColor: false },
            { ref: oakLeavesMesh, hasColor: true },
            { ref: palmTrunkMesh, hasColor: false },
            { ref: palmLeavesMesh, hasColor: true },
            { ref: grassMesh, hasColor: true },
            { ref: rockMesh, hasColor: false },
            { ref: flowerMesh, hasColor: true },
            { ref: shrubMesh, hasColor: true },
            { ref: cactusMesh, hasColor: false },
            { ref: boulderMesh, hasColor: false }
        ];

        meshes.forEach(({ ref, hasColor }) => {
            if (ref.current) {
                ref.current.instanceMatrix.needsUpdate = true;
                if (hasColor && ref.current.instanceColor) {
                    ref.current.instanceColor.needsUpdate = true;
                }
            }
        });
    }, [elements, colors]);

    return (
        <group>
            {/* Grounded Hills with varied shapes */}
            {hills.map((hill, i) => (
                <mesh 
                    key={`hill${i}`} 
                    position={[hill.x, 0, hill.z]} // y=0 to sit on ground
                    scale={[hill.radiusX, hill.height, hill.radiusZ]}
                    receiveShadow
                >
                    <sphereGeometry args={[1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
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
                        <meshStandardMaterial />
                    </instancedMesh>
                </>
            )}

            {/* Palm Trees */}
            {counts.palm > 0 && (
                <>
                    <instancedMesh ref={palmTrunkMesh} args={[undefined, undefined, counts.palm]} castShadow>
                        <cylinderGeometry args={[0.15, 0.25, 5, 8]} />
                        <meshStandardMaterial color="#8b6914" roughness={0.9} />
                    </instancedMesh>
                    <instancedMesh ref={palmLeavesMesh} args={[undefined, undefined, counts.palm]} castShadow>
                        <dodecahedronGeometry args={[1, 1]} />
                        <meshStandardMaterial />
                    </instancedMesh>
                </>
            )}

            {/* Grass */}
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

            {/* Flowers */}
            {counts.flower > 0 && (
                <instancedMesh ref={flowerMesh} args={[undefined, undefined, counts.flower]} castShadow>
                    <coneGeometry args={[0.15, 0.1, 6]} />
                    <meshStandardMaterial />
                </instancedMesh>
            )}

            {/* Shrubs */}
            {counts.shrub > 0 && (
                <instancedMesh ref={shrubMesh} args={[undefined, undefined, counts.shrub]} castShadow>
                    <dodecahedronGeometry args={[0.6, 0]} />
                    <meshStandardMaterial />
                </instancedMesh>
            )}

            {/* Cacti */}
            {counts.cactus > 0 && (
                <instancedMesh ref={cactusMesh} args={[undefined, undefined, counts.cactus]} castShadow>
                    <cylinderGeometry args={[0.2, 0.25, 2, 8]} />
                    <meshStandardMaterial color="#2d5a27" />
                </instancedMesh>
            )}

            {/* Boulders */}
            {counts.boulder > 0 && (
                <instancedMesh ref={boulderMesh} args={[undefined, undefined, counts.boulder]} castShadow>
                    <dodecahedronGeometry args={[1.5, 0]} />
                    <meshStandardMaterial color="#6a6a6a" roughness={1} />
                </instancedMesh>
            )}
        </group>
    );
};
