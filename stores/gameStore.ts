import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import * as THREE from 'three';

// Game modes
export type GameMode = 'HIGHWAY' | 'SERVICE_AREA' | 'ON_FOOT' | 'POLICE_STATION';
export type ExitedFrom = 'HIGHWAY' | 'SERVICE_AREA';

// Player buffs interface
export interface PlayerBuffs {
    speedBoost: boolean;
    fuelEfficiency: boolean;
    policeImmunity: boolean;
    doubleNearMiss: boolean;
}

// Truck state
interface TruckState {
    position: THREE.Vector3;
    velocity: THREE.Vector3;
    rotation: number;
    steering: number;
    throttle: number;
    brake: number;
}

// Game state interface
interface GameState {
    // Game mode
    mode: GameMode;
    exitedFrom: ExitedFrom;
    
    // Vehicle stats
    fuel: number;
    speed: number; // km/h
    totalDistance: number;
    
    // Truck physics
    truck: TruckState;
    
    // Game events
    nearMisses: number;
    blackPoints: number;
    
    // Police
    policeActive: boolean;
    policeDistance: number;
    wantedLevel: number;
    
    // UI states
    notification: string | null;
    showShop: boolean;
    showFlash: boolean;
    isRefueling: boolean;
    canExitVehicle: boolean;
    isInParkingSpot: boolean;
    showEnterButton: boolean;
    showExitButton: boolean;
    showBribeUI: boolean;
    challanMsg: string | null;
    
    // Player buffs
    buffs: PlayerBuffs;
    
    // Service area
    serviceAreaBounds: { zStart: number; zEnd: number };
    
    // Time
    isNight: boolean;
    
    // Actions
    setMode: (mode: GameMode) => void;
    setExitedFrom: (from: ExitedFrom) => void;
    setFuel: (fuel: number) => void;
    addFuel: (amount: number) => void;
    consumeFuel: (amount: number) => void;
    setSpeed: (speed: number) => void;
    addDistance: (distance: number) => void;
    
    // Truck actions
    updateTruckPosition: (pos: THREE.Vector3) => void;
    updateTruckVelocity: (vel: THREE.Vector3) => void;
    setTruckSteering: (steering: number) => void;
    setTruckThrottle: (throttle: number) => void;
    setTruckBrake: (brake: number) => void;
    
    // Event actions
    addNearMiss: () => void;
    addBlackPoints: (points: number) => void;
    resetBlackPoints: () => void;
    
    // Police actions
    setPoliceActive: (active: boolean) => void;
    setPoliceDistance: (distance: number) => void;
    setWantedLevel: (level: number) => void;
    
    // UI actions
    setNotification: (msg: string | null) => void;
    showNotification: (msg: string, duration?: number) => void;
    setShowShop: (show: boolean) => void;
    setShowFlash: (show: boolean) => void;
    setIsRefueling: (refueling: boolean) => void;
    setCanExitVehicle: (canExit: boolean) => void;
    setIsInParkingSpot: (inSpot: boolean) => void;
    setShowEnterButton: (show: boolean) => void;
    setShowExitButton: (show: boolean) => void;
    setShowBribeUI: (show: boolean) => void;
    setChallanMsg: (msg: string | null) => void;
    
    // Buff actions
    setBuff: (buff: keyof PlayerBuffs, value: boolean) => void;
    
    // Service area actions
    setServiceAreaBounds: (bounds: { zStart: number; zEnd: number }) => void;
    
    // Time actions
    setIsNight: (isNight: boolean) => void;
    
    // Reset
    resetGame: () => void;
}

// Initial truck state
const initialTruckState: TruckState = {
    position: new THREE.Vector3(0, 0, 0),
    velocity: new THREE.Vector3(0, 0, 0),
    rotation: 0,
    steering: 0,
    throttle: 0,
    brake: 0,
};

// Initial buffs
const initialBuffs: PlayerBuffs = {
    speedBoost: false,
    fuelEfficiency: false,
    policeImmunity: false,
    doubleNearMiss: false,
};

// Create the store with selector subscription for performance
export const useGameStore = create<GameState>()(
    subscribeWithSelector((set, get) => ({
        // Initial state
        mode: 'HIGHWAY',
        exitedFrom: 'HIGHWAY',
        fuel: 100,
        speed: 0,
        totalDistance: 0,
        truck: initialTruckState,
        nearMisses: 0,
        blackPoints: 0,
        policeActive: false,
        policeDistance: 100,
        wantedLevel: 0,
        notification: null,
        showShop: false,
        showFlash: false,
        isRefueling: false,
        canExitVehicle: false,
        isInParkingSpot: false,
        showEnterButton: false,
        showExitButton: false,
        showBribeUI: false,
        challanMsg: null,
        buffs: initialBuffs,
        serviceAreaBounds: { zStart: 0, zEnd: 0 },
        isNight: false,

        // Mode actions
        setMode: (mode) => set({ mode }),
        setExitedFrom: (from) => set({ exitedFrom: from }),

        // Fuel actions
        setFuel: (fuel) => set({ fuel: Math.max(0, Math.min(100, fuel)) }),
        addFuel: (amount) => set((state) => ({ fuel: Math.min(100, state.fuel + amount) })),
        consumeFuel: (amount) => {
            const state = get();
            const consumption = state.buffs.fuelEfficiency ? amount * 0.5 : amount;
            set({ fuel: Math.max(0, state.fuel - consumption) });
        },

        // Speed & distance
        setSpeed: (speed) => set({ speed }),
        addDistance: (distance) => set((state) => ({ totalDistance: state.totalDistance + distance })),

        // Truck actions
        updateTruckPosition: (pos) => set((state) => ({
            truck: { ...state.truck, position: pos.clone() }
        })),
        updateTruckVelocity: (vel) => set((state) => ({
            truck: { ...state.truck, velocity: vel.clone() }
        })),
        setTruckSteering: (steering) => set((state) => ({
            truck: { ...state.truck, steering }
        })),
        setTruckThrottle: (throttle) => set((state) => ({
            truck: { ...state.truck, throttle }
        })),
        setTruckBrake: (brake) => set((state) => ({
            truck: { ...state.truck, brake }
        })),

        // Event actions
        addNearMiss: () => set((state) => ({
            nearMisses: state.nearMisses + (state.buffs.doubleNearMiss ? 2 : 1)
        })),
        addBlackPoints: (points) => set((state) => ({
            blackPoints: state.blackPoints + points
        })),
        resetBlackPoints: () => set({ blackPoints: 0 }),

        // Police actions
        setPoliceActive: (active) => set({ policeActive: active }),
        setPoliceDistance: (distance) => set({ policeDistance: distance }),
        setWantedLevel: (level) => set({ wantedLevel: Math.max(0, Math.min(5, level)) }),

        // UI actions
        setNotification: (msg) => set({ notification: msg }),
        showNotification: (msg, duration = 3000) => {
            set({ notification: msg });
            setTimeout(() => {
                if (get().notification === msg) {
                    set({ notification: null });
                }
            }, duration);
        },
        setShowShop: (show) => set({ showShop: show }),
        setShowFlash: (show) => set({ showFlash: show }),
        setIsRefueling: (refueling) => set({ isRefueling: refueling }),
        setCanExitVehicle: (canExit) => set({ canExitVehicle: canExit }),
        setIsInParkingSpot: (inSpot) => set({ isInParkingSpot: inSpot }),
        setShowEnterButton: (show) => set({ showEnterButton: show }),
        setShowExitButton: (show) => set({ showExitButton: show }),
        setShowBribeUI: (show) => set({ showBribeUI: show }),
        setChallanMsg: (msg) => set({ challanMsg: msg }),

        // Buff actions
        setBuff: (buff, value) => set((state) => ({
            buffs: { ...state.buffs, [buff]: value }
        })),

        // Service area actions
        setServiceAreaBounds: (bounds) => set({ serviceAreaBounds: bounds }),

        // Time actions
        setIsNight: (isNight) => set({ isNight }),

        // Reset game
        resetGame: () => set({
            mode: 'HIGHWAY',
            exitedFrom: 'HIGHWAY',
            fuel: 100,
            speed: 0,
            totalDistance: 0,
            truck: initialTruckState,
            nearMisses: 0,
            blackPoints: 0,
            policeActive: false,
            policeDistance: 100,
            wantedLevel: 0,
            notification: null,
            showShop: false,
            showFlash: false,
            isRefueling: false,
            canExitVehicle: false,
            isInParkingSpot: false,
            showEnterButton: false,
            showExitButton: false,
            showBribeUI: false,
            challanMsg: null,
            buffs: initialBuffs,
        }),
    }))
);

// Selector hooks for performance (only re-render when specific value changes)
export const useGameMode = () => useGameStore((state) => state.mode);
export const useFuel = () => useGameStore((state) => state.fuel);
export const useSpeed = () => useGameStore((state) => state.speed);
export const usePoliceState = () => useGameStore((state) => ({
    active: state.policeActive,
    distance: state.policeDistance,
    wantedLevel: state.wantedLevel,
}));
export const useNotification = () => useGameStore((state) => state.notification);
export const useBuffs = () => useGameStore((state) => state.buffs);
