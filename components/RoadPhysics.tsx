import { usePlane, useBox } from '@react-three/cannon';
import * as THREE from 'three';

interface RoadPhysicsProps {
    roadWidth?: number;
    roadLength?: number;
    zPosition?: number;
}

/**
 * Physics colliders for the road surface and barriers
 * These are invisible - just for collision detection
 */
export function RoadPhysics({ 
    roadWidth = 30, 
    roadLength = 1000,
    zPosition = 0 
}: RoadPhysicsProps) {
    // Main road surface (ground plane)
    const [roadRef] = usePlane<THREE.Mesh>(() => ({
        rotation: [-Math.PI / 2, 0, 0],
        position: [0, 0, zPosition],
        type: 'Static',
        material: {
            friction: 0.8,
            restitution: 0.1,
        },
    }));

    // Left barrier
    const [leftBarrierRef] = useBox<THREE.Mesh>(() => ({
        position: [-roadWidth / 2 - 1, 1, zPosition],
        args: [2, 2, roadLength],
        type: 'Static',
        material: {
            friction: 0.5,
            restitution: 0.3,
        },
    }));

    // Right barrier
    const [rightBarrierRef] = useBox<THREE.Mesh>(() => ({
        position: [roadWidth / 2 + 1, 1, zPosition],
        args: [2, 2, roadLength],
        type: 'Static',
        material: {
            friction: 0.5,
            restitution: 0.3,
        },
    }));

    // Median barrier (center divider)
    const [medianRef] = useBox<THREE.Mesh>(() => ({
        position: [0, 0.5, zPosition],
        args: [0.5, 1, roadLength],
        type: 'Static',
        material: {
            friction: 0.5,
            restitution: 0.3,
        },
    }));

    return (
        <group>
            {/* These meshes are invisible - just for physics */}
            <mesh ref={roadRef} visible={false}>
                <planeGeometry args={[roadWidth * 2, roadLength]} />
                <meshBasicMaterial visible={false} />
            </mesh>
            <mesh ref={leftBarrierRef} visible={false}>
                <boxGeometry args={[2, 2, roadLength]} />
                <meshBasicMaterial visible={false} />
            </mesh>
            <mesh ref={rightBarrierRef} visible={false}>
                <boxGeometry args={[2, 2, roadLength]} />
                <meshBasicMaterial visible={false} />
            </mesh>
            <mesh ref={medianRef} visible={false}>
                <boxGeometry args={[0.5, 1, roadLength]} />
                <meshBasicMaterial visible={false} />
            </mesh>
        </group>
    );
}

/**
 * Physics collider for an individual vehicle (NPC traffic)
 */
interface VehicleColliderProps {
    position: [number, number, number];
    size?: [number, number, number];
    onCollide?: (event: any) => void;
}

export function VehicleCollider({ 
    position, 
    size = [2, 1.5, 4],
    onCollide 
}: VehicleColliderProps) {
    const [ref] = useBox<THREE.Mesh>(() => ({
        position,
        args: size,
        type: 'Kinematic', // NPC vehicles are kinematic (controlled by animation, not physics)
        onCollide: onCollide,
    }));

    return (
        <mesh ref={ref} visible={false}>
            <boxGeometry args={size} />
            <meshBasicMaterial visible={false} />
        </mesh>
    );
}

export default RoadPhysics;
