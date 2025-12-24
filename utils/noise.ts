import { createNoise2D, createNoise3D } from 'simplex-noise';

// Create seeded random function for reproducible noise
function seededRandom(seed: number) {
    const x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
}

// Create a mulberry32 PRNG for seeding
function mulberry32(seed: number) {
    return function() {
        let t = seed += 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

// Noise generators with optional seed
export function createSeededNoise2D(seed: number = 12345) {
    const prng = mulberry32(seed);
    return createNoise2D(prng);
}

export function createSeededNoise3D(seed: number = 12345) {
    const prng = mulberry32(seed);
    return createNoise3D(prng);
}

// Global noise instances
const noise2D = createSeededNoise2D(42);
const noise3D = createSeededNoise3D(42);

// ============ TERRAIN GENERATION ============

/**
 * Get terrain height at a position
 * Combines multiple octaves for natural-looking terrain
 */
export function getTerrainHeight(x: number, z: number, scale: number = 0.01): number {
    // Multi-octave noise for varied terrain
    let height = 0;
    let amplitude = 1;
    let frequency = scale;
    
    // 4 octaves of noise
    for (let i = 0; i < 4; i++) {
        height += noise2D(x * frequency, z * frequency) * amplitude;
        amplitude *= 0.5;
        frequency *= 2;
    }
    
    return height;
}

/**
 * Get terrain type at a position
 * Returns 0-1 value that can be mapped to different biomes
 */
export function getTerrainType(x: number, z: number): number {
    return (noise2D(x * 0.002, z * 0.002) + 1) / 2;
}

// ============ ROAD GENERATION ============

/**
 * Get road curve offset at a Z position
 * Creates gentle, natural-looking road curves
 */
export function getRoadCurve(z: number, amplitude: number = 5): number {
    const curve1 = noise2D(z * 0.001, 0) * amplitude;
    const curve2 = noise2D(z * 0.0005, 100) * amplitude * 0.5;
    return curve1 + curve2;
}

/**
 * Get road elevation change at a Z position
 * Creates hills and valleys
 */
export function getRoadElevation(z: number, maxHeight: number = 3): number {
    const hill1 = noise2D(z * 0.0008, 200) * maxHeight;
    const hill2 = noise2D(z * 0.002, 300) * maxHeight * 0.3;
    return Math.max(0, hill1 + hill2);
}

// ============ VEGETATION ============

/**
 * Check if vegetation should spawn at position
 */
export function shouldSpawnVegetation(x: number, z: number, density: number = 0.3): boolean {
    const value = (noise2D(x * 0.1, z * 0.1) + 1) / 2;
    return value < density;
}

/**
 * Get vegetation type (0-1) at position
 * Can be mapped to tree types, grass density, etc.
 */
export function getVegetationType(x: number, z: number): number {
    return (noise2D(x * 0.05 + 500, z * 0.05 + 500) + 1) / 2;
}

/**
 * Get vegetation scale multiplier
 */
export function getVegetationScale(x: number, z: number): number {
    const base = 0.7;
    const variation = (noise2D(x * 0.2, z * 0.2) + 1) / 2 * 0.6;
    return base + variation;
}

// ============ WEATHER ============

/**
 * Get cloud density at position and time
 */
export function getCloudDensity(x: number, z: number, time: number): number {
    return (noise3D(x * 0.001, z * 0.001, time * 0.1) + 1) / 2;
}

/**
 * Get wind direction (angle in radians)
 */
export function getWindDirection(time: number): number {
    return noise2D(time * 0.01, 0) * Math.PI;
}

/**
 * Get wind strength (0-1)
 */
export function getWindStrength(time: number): number {
    return (noise2D(time * 0.02, 100) + 1) / 2;
}

// ============ TRAFFIC ============

/**
 * Get traffic density at position
 * Higher near cities/service areas
 */
export function getTrafficDensity(z: number): number {
    const base = 0.3;
    const variation = (noise2D(z * 0.0005, 0) + 1) / 2 * 0.4;
    return base + variation;
}

/**
 * Get random vehicle type based on position
 * Returns index that can be mapped to vehicle types
 */
export function getVehicleType(z: number, lane: number): number {
    const value = (noise2D(z * 0.01, lane * 100) + 1) / 2;
    return Math.floor(value * 5); // 0-4 vehicle types
}

// ============ ENVIRONMENT FEATURES ============

/**
 * Check if landmark should spawn at position
 */
export function shouldSpawnLandmark(z: number, minDistance: number = 1000): boolean {
    // Use lower frequency for sparse landmarks
    const value = noise2D(z * 0.0002, 0);
    return value > 0.7;
}

/**
 * Get landmark type at position
 */
export function getLandmarkType(z: number): number {
    return Math.floor((noise2D(z * 0.001, 500) + 1) / 2 * 10);
}

/**
 * Get billboard content index
 */
export function getBillboardIndex(z: number, totalBillboards: number): number {
    const value = (noise2D(z * 0.005, 1000) + 1) / 2;
    return Math.floor(value * totalBillboards);
}

// ============ UTILITY ============

/**
 * Smooth interpolation between values based on noise
 */
export function smoothNoise(x: number, z: number, smoothness: number = 0.01): number {
    return (noise2D(x * smoothness, z * smoothness) + 1) / 2;
}

/**
 * Get deterministic random value for position (for reproducible spawning)
 */
export function getPositionSeed(x: number, z: number): number {
    return (noise2D(x, z) + 1) / 2;
}

/**
 * FBM (Fractal Brownian Motion) - multiple octaves of noise
 */
export function fbm(x: number, z: number, octaves: number = 4, persistence: number = 0.5): number {
    let total = 0;
    let frequency = 1;
    let amplitude = 1;
    let maxValue = 0;
    
    for (let i = 0; i < octaves; i++) {
        total += noise2D(x * frequency, z * frequency) * amplitude;
        maxValue += amplitude;
        amplitude *= persistence;
        frequency *= 2;
    }
    
    return total / maxValue;
}

/**
 * Turbulence - absolute value of noise for more chaotic patterns
 */
export function turbulence(x: number, z: number, octaves: number = 4): number {
    let total = 0;
    let frequency = 1;
    let amplitude = 1;
    
    for (let i = 0; i < octaves; i++) {
        total += Math.abs(noise2D(x * frequency, z * frequency)) * amplitude;
        amplitude *= 0.5;
        frequency *= 2;
    }
    
    return total;
}

// Export default noise functions for simple usage
export { noise2D, noise3D };
