import { ThreeElements } from '@react-three/fiber';

export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED'
}

export interface TruckConfig {
  colorPrimary: string;
  colorSecondary: string;
  slogan: string;
}

export interface RadioStation {
  name: string;
  frequency: string;
  style: string; // e.g., "News", "Pop", "Sufi"
  lang: string; // en-US, ur-PK (if available) or hi-IN
  pitch: number;
  rate: number;
}

export type VehicleType = 'car' | 'bus' | 'truck' | 'mehran' | 'suv' | 'rickshaw' | 'motorcycle';

export interface TrafficVehicle {
  id: string;
  x: number;
  z: number;
  speed: number;
  type: VehicleType;
  color: string;
  laneChangeTarget?: number;
}

export interface RoadSegmentData {
  offset: number;
  type: 'HIGHWAY' | 'SERVICE_AREA' | 'RIVER';
}

export interface PlayerBuffs {
  fuelEfficiency: boolean; // Reduces fuel consumption
  handlingBoost: boolean;  // Sharper steering
  speedBoost: boolean;     // Higher top speed
}

export interface SpeedChallan {
  id: string;
  timestamp: number;
  speed: number;         // Speed when caught (km/h)
  location: number;      // Distance from start (km)
  fine: number;          // Fine amount in PKR
  paid: boolean;
}

export interface Landmark {
  name: string;
  distance: number; // km from start
}

export const M1_LANDMARKS: Landmark[] = [
  { name: "ISLAMABAD TOLL", distance: 0 },
  { name: "FATEH JANG", distance: 28 },
  { name: "BRAHMA BAHTAR", distance: 35 },
  { name: "BURHAN", distance: 55 },
  { name: "HASSAN ABDAL", distance: 60 },
  { name: "INDUS RIVER", distance: 75 },
  { name: "SWABI", distance: 88 },
  { name: "RASHAKAI", distance: 108 },
  { name: "MARDAN", distance: 115 },
  { name: "CHARSADDA", distance: 132 },
  { name: "PESHAWAR", distance: 155 }
];

declare global {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {}
  }
}