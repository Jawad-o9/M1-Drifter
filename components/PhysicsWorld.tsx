import React, { ReactNode } from 'react';
import { Physics } from '@react-three/cannon';

interface PhysicsWorldProps {
    children: ReactNode;
    gravity?: [number, number, number];
    isPaused?: boolean;
}

/**
 * Physics world wrapper using @react-three/cannon
 * Provides realistic physics simulation for the game
 */
export function PhysicsWorld({ 
    children, 
    gravity = [0, -9.81, 0],
    isPaused = false 
}: PhysicsWorldProps) {
    return (
        <Physics
            gravity={gravity}
            defaultContactMaterial={{
                friction: 0.9,
                restitution: 0.1,
                contactEquationStiffness: 1e8,
                contactEquationRelaxation: 3,
            }}
            allowSleep={false}
            iterations={8}
            tolerance={0.001}
            // Pausing physics when game is paused
            isPaused={isPaused}
        >
            {children}
        </Physics>
    );
}

export default PhysicsWorld;
