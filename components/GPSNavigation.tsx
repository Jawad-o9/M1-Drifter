import React from 'react';
import { RoadSegmentData } from '../types';
import { M1_LANDMARKS } from '../types';

interface GPSNavigationProps {
    truckZ: number; // In meters
    totalDistanceKm: number;
    className?: string;
}

export const GPSNavigation: React.FC<GPSNavigationProps> = ({ truckZ, totalDistanceKm, className }) => {
    const range = 2000; // 2km range

    // We need to simulate segments or pass them. 
    // For now, let's just show landmarks and service areas based on landmarks.
    // If we need exact segments, we might need to share that logic.
    // But M1_LANDMARKS is the source of truth for major things.

    return (
        <div className={`bg-black/80 p-2 rounded-lg border border-gray-700 w-64 h-48 flex flex-col ${className}`}>
            <div className="text-xs text-gray-400 mb-1 flex justify-between shrink-0">
                <span>GPS NAVIGATION</span>
                <span>{totalDistanceKm.toFixed(1)} KM</span>
            </div>
            <div className="flex-1 relative bg-gray-900 rounded overflow-hidden">
                {/* Road Line */}
                <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-gray-700 -translate-x-1/2"></div>

                {/* Truck Marker (Fixed at bottom) */}
                <div className="absolute left-1/2 bottom-4 w-3 h-3 bg-blue-500 rounded-full -translate-x-1/2 border-2 border-white z-20 shadow-[0_0_10px_rgba(59,130,246,0.8)]"></div>

                {/* Landmarks */}
                {M1_LANDMARKS.map((loc, i) => {
                    const locZ = loc.distance * 1000;
                    const relativeZ = locZ - truckZ;

                    // Only show if within range (0 to 2000m ahead)
                    if (relativeZ < -100 || relativeZ > range) return null;

                    const bottomPct = (relativeZ / range) * 100; // 0% to 100%
                    // Adjust for truck marker position (approx 10% from bottom)
                    const visualBottom = 10 + (bottomPct * 0.9);

                    return (
                        <div key={i} className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center w-full" style={{ bottom: `${visualBottom}%` }}>
                            <div className="w-2 h-2 bg-white rounded-full mr-2"></div>
                            <span className="text-[10px] text-white font-bold bg-black/50 px-1 rounded whitespace-nowrap">{loc.name}</span>
                        </div>
                    )
                })}
            </div>
        </div>
    );
};
