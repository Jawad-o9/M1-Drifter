import { createNoise2D } from 'simplex-noise';
import { createRng, hash32 } from './rng';

// ============ SEEDED RANDOM & NOISE ============

function createSeededNoise2D(seed: number) {
    return createNoise2D(createRng(seed).float);
}

// ============ TYPES ============

export type TerrainElementType = 
    | 'pine' | 'oak' | 'palm' | 'bush' | 'cactus'
    | 'rock' | 'boulder' | 'grass' | 'flower' | 'reed'
    | 'shrine' | 'dhaba' | 'water_tank' | 'pylon' | 'windmill'
    | 'parked_truck' | 'tractor' | 'haystack' | 'well'
    | 'milestone' | 'signpost' | 'painted_rock';

export type BiomeType = 'agricultural' | 'desert' | 'forest' | 'plains' | 'rocky';

export interface TerrainElement {
    type: TerrainElementType;
    x: number;
    z: number;
    y: number;
    scale: number;
    rotation: number;
    colorVariant: number;
    variant: number; // Sub-variant for different models
}

export interface Hill {
    x: number;
    z: number;
    radiusX: number;
    radiusZ: number;
    height: number;
    flatTop: boolean;
}

export interface TerrainData {
    elements: TerrainElement[];
    hills: Hill[];
    biome: BiomeType;
}

// ============ SPATIAL GRID FOR COLLISION ============

class SpatialGrid {
    private grid: Map<string, { x: number; z: number; radius: number }[]>;
    private cellSize: number;

    constructor(cellSize: number = 10) {
        this.grid = new Map();
        this.cellSize = cellSize;
    }

    private getKey(x: number, z: number): string {
        const cx = Math.floor(x / this.cellSize);
        const cz = Math.floor(z / this.cellSize);
        return `${cx},${cz}`;
    }

    add(x: number, z: number, radius: number): void {
        const key = this.getKey(x, z);
        if (!this.grid.has(key)) {
            this.grid.set(key, []);
        }
        this.grid.get(key)!.push({ x, z, radius });
    }

    canPlace(x: number, z: number, minDistance: number): boolean {
        // Check neighboring cells
        const cx = Math.floor(x / this.cellSize);
        const cz = Math.floor(z / this.cellSize);

        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                const key = `${cx + dx},${cz + dz}`;
                const items = this.grid.get(key);
                if (items) {
                    for (const item of items) {
                        const dist = Math.sqrt((x - item.x) ** 2 + (z - item.z) ** 2);
                        if (dist < minDistance + item.radius) {
                            return false;
                        }
                    }
                }
            }
        }
        return true;
    }

    clear(): void {
        this.grid.clear();
    }
}

// ============ ELEMENT SIZE/SPACING CONFIG ============

const ELEMENT_CONFIGS: Record<TerrainElementType, { minRadius: number; maxRadius: number; minSpacing: number }> = {
    // Trees (need most spacing)
    pine: { minRadius: 2, maxRadius: 4, minSpacing: 4 },
    oak: { minRadius: 3, maxRadius: 5, minSpacing: 5 },
    palm: { minRadius: 2, maxRadius: 3, minSpacing: 3 },
    bush: { minRadius: 0.8, maxRadius: 1.5, minSpacing: 1.5 },
    cactus: { minRadius: 1, maxRadius: 2, minSpacing: 3 },
    
    // Rocks
    rock: { minRadius: 0.5, maxRadius: 1.5, minSpacing: 1.5 },
    boulder: { minRadius: 2, maxRadius: 4, minSpacing: 4 },
    
    // Small vegetation (dense, less spacing) - MUCH DENSER
    grass: { minRadius: 0.15, maxRadius: 0.3, minSpacing: 0.2 },
    flower: { minRadius: 0.1, maxRadius: 0.25, minSpacing: 0.2 },
    reed: { minRadius: 0.2, maxRadius: 0.4, minSpacing: 0.3 },
    
    // Structures (most spacing)
    shrine: { minRadius: 4, maxRadius: 6, minSpacing: 40 },
    dhaba: { minRadius: 5, maxRadius: 8, minSpacing: 80 },
    water_tank: { minRadius: 3, maxRadius: 5, minSpacing: 60 },
    pylon: { minRadius: 2, maxRadius: 3, minSpacing: 60 },
    windmill: { minRadius: 4, maxRadius: 6, minSpacing: 80 },
    
    // Vehicles/Farm
    parked_truck: { minRadius: 4, maxRadius: 6, minSpacing: 50 },
    tractor: { minRadius: 2, maxRadius: 4, minSpacing: 40 },
    haystack: { minRadius: 2, maxRadius: 3, minSpacing: 10 },
    well: { minRadius: 2, maxRadius: 3, minSpacing: 100 },
    
    // Road elements
    milestone: { minRadius: 0.5, maxRadius: 1, minSpacing: 200 },
    signpost: { minRadius: 1, maxRadius: 2, minSpacing: 100 },
    painted_rock: { minRadius: 0.3, maxRadius: 0.5, minSpacing: 20 },
};

// ============ BIOME DETECTION ============

export function getBiome(offsetZ: number, noise2D: (x: number, y: number) => number): BiomeType {
    // Use noise to create organic biome transitions
    const biomeNoise = (noise2D(offsetZ * 0.0003, 1000) + 1) / 2;
    const distanceNoise = (noise2D(offsetZ * 0.0001, 2000) + 1) / 2;
    
    // Combine distance-based and noise-based selection
    // (Removed periodic modulo term to avoid obvious repeating biome cycles.)
    const combined = biomeNoise * 0.7 + distanceNoise * 0.3;
    
    if (combined < 0.2) return 'forest';
    if (combined < 0.4) return 'agricultural';
    if (combined < 0.6) return 'plains';
    if (combined < 0.8) return 'rocky';
    return 'desert';
}

// ============ BIOME ELEMENT WEIGHTS ============

const BIOME_WEIGHTS: Record<BiomeType, Partial<Record<TerrainElementType, number>>> = {
    agricultural: {
        oak: 0.08, bush: 0.12, grass: 0.5, flower: 0.2,
        haystack: 0.15, tractor: 0.02, well: 0.01, dhaba: 0.005,
        pylon: 0.015, painted_rock: 0.04, milestone: 0.008
    },
    desert: {
        cactus: 0.2, rock: 0.25, boulder: 0.15, bush: 0.08,
        shrine: 0.005, water_tank: 0.01, painted_rock: 0.12,
        milestone: 0.008, signpost: 0.015, windmill: 0.002
    },
    forest: {
        pine: 0.4, oak: 0.3, bush: 0.2, grass: 0.4,
        rock: 0.08, flower: 0.15, reed: 0.06,
        shrine: 0.002
    },
    plains: {
        grass: 0.6, flower: 0.3, bush: 0.15, oak: 0.08,
        rock: 0.05, haystack: 0.05, windmill: 0.005,
        tractor: 0.01, pylon: 0.015
    },
    rocky: {
        rock: 0.35, boulder: 0.25, bush: 0.12, cactus: 0.08,
        grass: 0.15, pine: 0.08, painted_rock: 0.15,
        milestone: 0.008
    }
};

// ========== MAIN GENERATOR ==========

export function generateTerrain(
    offsetZ: number,
    segmentLength: number = 200,
    roadWidth: number = 30,
    worldSeed?: number
): TerrainData {
    const ws = (worldSeed ?? 1) >>> 0;
    const segmentIndex = Math.floor(Math.abs(offsetZ) / segmentLength);
    const segmentSeed = hash32(ws, segmentIndex);

    // Global (world) noise for smooth transitions across segments.
    const worldNoise2D = createSeededNoise2D(hash32(ws, 0xA53));

    // Segment-local RNG for discrete placements.
    const rng = createRng(segmentSeed);
    
    const biome = getBiome(offsetZ, worldNoise2D);
    const weights = BIOME_WEIGHTS[biome];
    
    const elements: TerrainElement[] = [];
    const hills: Hill[] = [];
    
    // Spatial grids for collision avoidance
    const treeGrid = new SpatialGrid(10);
    const structureGrid = new SpatialGrid(30);
    const smallGrid = new SpatialGrid(3);
    const hillGrid = new SpatialGrid(40);
    
    // ============ GENERATE HILLS FIRST ============
    // Hills need to be placed first so vegetation can be placed ON them
    // IMPORTANT: Hills must stay far from road to avoid visual overflow
    
    const hillsRng = rng.fork('hills');
    const hillCount = 2 + Math.floor(hillsRng.float() * 4); // 2-5 hills per segment
    const hillDensityNoise = (worldNoise2D(offsetZ * 0.001, 5000) + 1) / 2;
    const actualHillCount = Math.floor(hillCount * (0.5 + hillDensityNoise * 0.5));
    
    for (let h = 0; h < actualHillCount; h++) {
        const side = hillsRng.bool(0.5) ? 1 : -1;

        const z = hillsRng.float() * segmentLength;
        
        // Varied hill sizes based on biome - smaller hills to avoid road overflow
        let baseRadius = 12 + hillsRng.float() * 25; // 12-37m base radius (reduced from 15-50)
        let heightMult = 1;
        
        if (biome === 'rocky') {
            heightMult = 2.0; // More dramatic peaks
            baseRadius *= 0.8;
        } else if (biome === 'plains') {
            heightMult = 0.5; // Flatter
            baseRadius *= 1.5;
        } else if (biome === 'desert') {
            heightMult = 1.2; // Dunes
        }
        
        const radiusX = baseRadius * (0.7 + hillsRng.float() * 0.6);
        const radiusZ = baseRadius * (0.7 + hillsRng.float() * 0.6);
        const height = (3 + hillsRng.float() * 12) * heightMult; // 3-15m tall * biome mult
        const flatTop = hillsRng.float() > 0.8; // 20% chance of flat-topped hill

        // Hills positioned 60-150m from road edge, but also far enough that their radius
        // cannot visually overlap into the road/shoulder area.
        const distFromRoadBase = 60 + hillsRng.float() * 90;
        // Keep hills from visually spilling into shoulders; allow closer than before.
        const safeClearance = Math.max(radiusX, radiusZ) + 16;
        const distFromRoad = Math.max(distFromRoadBase, safeClearance);
        const x = side * (roadWidth / 2 + distFromRoad);

        // Check hill doesn't overlap others
        if (!hillGrid.canPlace(x, z, 35)) continue;
        
        hills.push({ x, z, radiusX, radiusZ, height, flatTop });
        hillGrid.add(x, z, Math.max(radiusX, radiusZ));
    }
    
    // ============ HELPER: GET HEIGHT AT POSITION ============
    
    function getLocalHillInfo(x: number, z: number): { height: number; hill?: Hill } {
        let maxHeight = 0;
        let bestHill: Hill | undefined;
        for (const hill of hills) {
            const dx = (x - hill.x) / hill.radiusX;
            const dz = (z - hill.z) / hill.radiusZ;
            const distSq = dx * dx + dz * dz;
            if (distSq < 1) {
                const h = hill.height * Math.cos(Math.sqrt(distSq) * Math.PI / 2);
                if (h > maxHeight) {
                    maxHeight = h;
                    bestHill = hill;
                }
            }
        }
        return { height: maxHeight, hill: bestHill };
    }

    function getHeightAt(x: number, z: number): number {
        return getLocalHillInfo(x, z).height;
    }
    
    // ============ HELPER: CHECK IF ON HILL ============
    
    function isOnHill(x: number, z: number): boolean {
        return !!getLocalHillInfo(x, z).hill;
    }
    
    // ============ GENERATE ELEMENTS ============
    
    // Calculate total weight for probability selection
    const totalWeight = Object.values(weights).reduce((a, b) => a + (b || 0), 0);
    
    function selectElementType(): TerrainElementType | null {
        let r = rng.float() * totalWeight;
        for (const [type, weight] of Object.entries(weights)) {
            if (weight && r < weight) {
                return type as TerrainElementType;
            }
            r -= weight || 0;
        }
        return null;
    }
    
    // Density varies by noise - creates natural clustering
    // SIGNIFICANTLY INCREASED density for lush terrain
    const baseDensity = biome === 'forest' ? 300 : biome === 'plains' ? 250 : biome === 'agricultural' ? 200 : 120;
    const densityNoise = (worldNoise2D(offsetZ * 0.002, 3000) + 1) / 2;
    const macroNoise = (worldNoise2D(offsetZ * 0.00008, 9000) + 1) / 2;
    const macroMult = 0.85 + macroNoise * 0.35;
    const elementCount = Math.min(380, Math.floor(baseDensity * macroMult * (0.6 + densityNoise * 0.5)));
    
    for (let i = 0; i < elementCount; i++) {
        const type = selectElementType();
        if (!type) continue;

        const elementRng = rng.fork(i);
        
        const config = ELEMENT_CONFIGS[type];
        
        // Position using noise for natural clustering
        const clusterNoise = worldNoise2D(i * 0.1, offsetZ * 0.01);
        const side = elementRng.bool(0.5) ? 1 : -1;
        
        // Distance from road varies by element type
        let minDist = 18; // Minimum 18m from road center
        let maxDist = 120;
        
        // Structures further from road
        if (['shrine', 'dhaba', 'water_tank', 'windmill', 'well'].includes(type)) {
            minDist = 50;
            maxDist = 150;
        }
        // Small vegetation can be closer
        else if (['grass', 'flower', 'reed'].includes(type)) {
            minDist = 16;
            maxDist = 80;
        }
        
        const distFromRoad = minDist + elementRng.float() * (maxDist - minDist);
        
        // Add noise-based offset for organic distribution
        const noiseOffsetX = clusterNoise * 15;
        const noiseOffsetZ = worldNoise2D(i * 0.2, offsetZ * 0.01 + 500) * 20;
        
        const roadEdge = roadWidth / 2;
        const elementRadiusForRoad = ELEMENT_CONFIGS[type]?.maxRadius ?? 1;
        // Keep element centers outside the road by their radius + a small margin.
        const minAbsX = roadEdge + elementRadiusForRoad + 2;

        let x = side * (roadEdge + distFromRoad) + noiseOffsetX;
        const absX = Math.abs(x);
        if (absX < minAbsX) {
            const sign = absX === 0 ? side : Math.sign(x);
            x = sign * minAbsX;
        }

        const z = (elementRng.float() * segmentLength) + noiseOffsetZ;
        
        // Clamp Z to segment
        const clampedZ = Math.max(0, Math.min(segmentLength, z));
        
        // Get appropriate grid based on element type
        let grid: SpatialGrid;
        let spacing: number;
        
        if (['pine', 'oak', 'palm', 'boulder'].includes(type)) {
            grid = treeGrid;
            spacing = config.minSpacing;
        } else if (['shrine', 'dhaba', 'water_tank', 'pylon', 'windmill', 'parked_truck', 'tractor', 'well'].includes(type)) {
            grid = structureGrid;
            spacing = config.minSpacing;
        } else {
            grid = smallGrid;
            spacing = config.minSpacing;
        }
        
        // Skip if too close to existing element
        if (!grid.canPlace(x, clampedZ, spacing)) {
            continue;
        }
        
        // Trees should spawn ON hills, not inside them
        // Other vegetation can spawn on slopes
        const localHillInfo = getLocalHillInfo(x, clampedZ);
        const heightAtPos = localHillInfo.height;
        const onHill = !!localHillInfo.hill;
        
        // Trees only on top of hills (not on steep slopes)
        if (['pine', 'oak', 'palm'].includes(type) && onHill) {
            const hill = localHillInfo.hill;
            if (!hill || hill.height <= 0) continue;
            // Require local height to be near the top of the specific hill we're on.
            const ratio = heightAtPos / hill.height;
            if (ratio < 0.6) continue;
        }
        
        // Calculate Y position (on ground or on hill)
        const y = heightAtPos;
        
        // Scale variation
        const scaleBase = config.minRadius + elementRng.float() * (config.maxRadius - config.minRadius);
        const scale = scaleBase * (0.7 + elementRng.float() * 0.6);
        
        // Rotation
        const rotation = elementRng.float() * Math.PI * 2;
        
        // Color variant
        const colorVariant = elementRng.float();
        
        // Sub-variant (for different model types)
        const variant = Math.floor(elementRng.float() * 3);
        
        elements.push({
            type,
            x,
            z: clampedZ,
            y,
            scale,
            rotation,
            colorVariant,
            variant
        });
        
        // Add to grid
        grid.add(x, clampedZ, scale);
    }
    
    // ============ ADD GRASS CLUSTERS ============
    // Grass is special - we add VERY dense patches for lush grassland feel
    
    if (['agricultural', 'plains', 'forest'].includes(biome)) {
        // Much more grass patches for denser coverage
        const grassRng = rng.fork('grassPatches');
        const grassPatchCountBase = biome === 'plains' ? 80 : biome === 'forest' ? 60 : 50;
        const grassPatchCount = Math.min(100, Math.floor(grassPatchCountBase * macroMult));
        
        for (let p = 0; p < grassPatchCount; p++) {
            const patchRng = grassRng.fork(p);
            const side = patchRng.bool(0.5) ? 1 : -1;
            const patchX = side * (roadWidth / 2 + 20 + patchRng.float() * 80);
            const patchZ = patchRng.float() * segmentLength;
            
            // Check patch center isn't too close to structures
            if (!structureGrid.canPlace(patchX, patchZ, 5)) continue;
            
            // Add 15-25 grass blades per patch for very dense grass
            const bladesInPatch = 15 + Math.floor(patchRng.float() * 11);
            const patchRadius = 1.2 + patchRng.float() * 1.8;
            
            for (let b = 0; b < bladesInPatch; b++) {
                const bladeRng = patchRng.fork(b);
                const angle = bladeRng.float() * Math.PI * 2;
                const dist = bladeRng.float() * patchRadius;
                const gx = patchX + Math.cos(angle) * dist;
                const gz = patchZ + Math.sin(angle) * dist;
                const gy = getHeightAt(gx, gz);
                
                elements.push({
                    type: 'grass',
                    x: gx,
                    z: Math.max(0, Math.min(segmentLength, gz)),
                    y: gy,
                    scale: 0.3 + bladeRng.float() * 0.5,
                    rotation: bladeRng.float() * Math.PI * 2,
                    colorVariant: bladeRng.float(),
                    variant: Math.floor(bladeRng.float() * 3)
                });
            }
            
            // Add colorful flowers scattered in grass patches (30% of patches)
            if (patchRng.float() > 0.7) {
                const flowerCount = 3 + Math.floor(patchRng.float() * 6);
                for (let f = 0; f < flowerCount; f++) {
                    const flowerRng = patchRng.fork(1000 + f);
                    const fAngle = flowerRng.float() * Math.PI * 2;
                    const fDist = flowerRng.float() * patchRadius * 0.8;
                    const fx = patchX + Math.cos(fAngle) * fDist;
                    const fz = patchZ + Math.sin(fAngle) * fDist;
                    const fy = getHeightAt(fx, fz);
                    
                    elements.push({
                        type: 'flower',
                        x: fx,
                        z: Math.max(0, Math.min(segmentLength, fz)),
                        y: fy,
                        scale: 0.25 + flowerRng.float() * 0.35,
                        rotation: flowerRng.float() * Math.PI * 2,
                        colorVariant: flowerRng.float(), // Will be used for flower color
                        variant: Math.floor(flowerRng.float() * 5) // 5 flower color variants
                    });
                }
            }
        }
    }
    
    return { elements, hills, biome };
}

// ============ BIOME COLORS ============

export function getBiomeColors(biome: BiomeType) {
    switch (biome) {
        case 'agricultural':
            return {
                grass: "#4caf50",
                treeDark: "#1b5e20",
                treeLight: "#2e7d32",
                ground: "#8B7355",
                rock: "#6b6b6b",
                hillGrass: "#5d8a3a"
            };
        case 'desert':
            return {
                grass: "#c9b896",
                treeDark: "#8b7355",
                treeLight: "#a08060",
                ground: "#d4c4a8",
                rock: "#9e8b7d",
                hillGrass: "#bfae8f"
            };
        case 'forest':
            return {
                grass: "#1b5e20",
                treeDark: "#003300",
                treeLight: "#1a472a",
                ground: "#1a231a",
                rock: "#4a4a4a",
                hillGrass: "#2d5a1e"
            };
        case 'plains':
            return {
                grass: "#8bc34a",
                treeDark: "#33691e",
                treeLight: "#689f38",
                ground: "#a08060",
                rock: "#7d7d7d",
                hillGrass: "#7cb342"
            };
        case 'rocky':
            return {
                grass: "#6b8e23",
                treeDark: "#556b2f",
                treeLight: "#6b8e23",
                ground: "#5d5d5d",
                rock: "#505050",
                hillGrass: "#5a7a32"
            };
    }
}
