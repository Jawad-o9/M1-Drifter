export type Rng = {
    float(): number;
    int(minInclusive: number, maxInclusive: number): number;
    bool(probability?: number): boolean;
    pick<T>(items: T[]): T;
    fork(label: string | number): Rng;
};

function toUint32(n: number): number {
    return (n >>> 0);
}

export function hash32(a: number, b: number): number {
    // Mix two 32-bit ints into one 32-bit hash (deterministic, fast).
    // Based on a sequence of avalanching mixes using imul.
    let x = toUint32(a);
    let y = toUint32(b);

    x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
    x ^= (x >>> 16);

    y = Math.imul(y ^ (y >>> 16), 0x7feb352d);
    y = Math.imul(y ^ (y >>> 15), 0x846ca68b);
    y ^= (y >>> 16);

    let h = toUint32(x ^ y);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= (h >>> 16);
    return toUint32(h);
}

export function hashString32(input: string): number {
    // FNV-1a 32-bit
    let h = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return toUint32(h);
}

function mulberry32(seed: number) {
    let s = toUint32(seed);
    return () => {
        // Mulberry32 PRNG
        s = toUint32(s + 0x6D2B79F5);
        let t = Math.imul(s ^ (s >>> 15), s | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function createRng(seed: number): Rng {
    const next = mulberry32(seed);

    const api: Rng = {
        float() {
            return next();
        },
        int(minInclusive: number, maxInclusive: number) {
            const min = Math.ceil(minInclusive);
            const max = Math.floor(maxInclusive);
            if (max < min) return min;
            const r = next();
            return min + Math.floor(r * (max - min + 1));
        },
        bool(probability: number = 0.5) {
            return next() < probability;
        },
        pick<T>(items: T[]): T {
            if (items.length === 0) {
                throw new Error('rng.pick: empty array');
            }
            return items[Math.min(items.length - 1, Math.floor(next() * items.length))];
        },
        fork(label: string | number) {
            const salt = typeof label === 'number' ? toUint32(label) : hashString32(label);
            return createRng(hash32(seed, salt));
        },
    };

    return api;
}
