import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export const PoliceCarModel = ({ position, rotation }: { position?: [number, number, number], rotation?: [number, number, number] }) => {
    const lightBarRef = useRef<THREE.Group>(null);

    useFrame((state) => {
        if (lightBarRef.current) {
            lightBarRef.current.rotation.y += 0.2;
        }
    });

    return (
        <group position={position} rotation={rotation}>
            {/* Chassis */}
            <mesh position={[0, 0.5, 0]} castShadow>
                <boxGeometry args={[1.9, 0.6, 4.4]} />
                <meshStandardMaterial color="white" />
            </mesh>
            {/* Cabin */}
            <mesh position={[0, 1.1, -0.2]} castShadow>
                <boxGeometry args={[1.7, 0.7, 2.2]} />
                <meshStandardMaterial color="white" />
            </mesh>
            {/* Windows */}
            <mesh position={[0, 1.1, -0.2]}>
                <boxGeometry args={[1.72, 0.6, 2.0]} />
                <meshStandardMaterial color="#222" roughness={0.2} />
            </mesh>
            {/* Hood/Trunk details */}
            <mesh position={[0, 0.81, 1.5]} rotation={[-0.1, 0, 0]}>
                <planeGeometry args={[1.6, 1.2]} />
                <meshStandardMaterial color="#111" />
            </mesh>

            {/* Wheels */}
            <mesh position={[0.9, 0.35, 1.2]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.35, 0.35, 0.2, 16]} />
                <meshStandardMaterial color="#111" />
            </mesh>
            <mesh position={[-0.9, 0.35, 1.2]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.35, 0.35, 0.2, 16]} />
                <meshStandardMaterial color="#111" />
            </mesh>
            <mesh position={[0.9, 0.35, -1.2]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.35, 0.35, 0.2, 16]} />
                <meshStandardMaterial color="#111" />
            </mesh>
            <mesh position={[-0.9, 0.35, -1.2]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.35, 0.35, 0.2, 16]} />
                <meshStandardMaterial color="#111" />
            </mesh>

            {/* Light Bar */}
            <group position={[0, 1.5, 0]} ref={lightBarRef}>
                <mesh position={[0, 0, 0]}>
                    <boxGeometry args={[1.2, 0.1, 0.3]} />
                    <meshStandardMaterial color="#333" />
                </mesh>
                <mesh position={[-0.4, 0, 0]}>
                    <boxGeometry args={[0.4, 0.12, 0.31]} />
                    <meshStandardMaterial color="blue" emissive="blue" emissiveIntensity={3} />
                </mesh>
                <mesh position={[0.4, 0, 0]}>
                    <boxGeometry args={[0.4, 0.12, 0.31]} />
                    <meshStandardMaterial color="red" emissive="red" emissiveIntensity={3} />
                </mesh>
                {/* Dynamic Light Cones */}
                <spotLight position={[-0.4, 0, 0]} angle={0.5} penumbra={0.5} intensity={5} color="blue" distance={20} target-position={[-5, 0, 0]} />
                <spotLight position={[0.4, 0, 0]} angle={0.5} penumbra={0.5} intensity={5} color="red" distance={20} target-position={[5, 0, 0]} />
            </group>

            {/* Text */}
            <mesh position={[0.96, 0.6, 0]} rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[2, 0.4]} />
                <meshStandardMaterial color="white" />
            </mesh>
        </group>
    );
};

export const CharacterModel = ({ position, rotation, isWalking, color = "orange" }: { position: THREE.Vector3, rotation?: [number, number, number], isWalking: boolean, color?: string }) => {
    const leftLegRef = useRef<THREE.Mesh>(null);
    const rightLegRef = useRef<THREE.Mesh>(null);
    const leftArmRef = useRef<THREE.Mesh>(null);
    const rightArmRef = useRef<THREE.Mesh>(null);

    useFrame((state) => {
        if (isWalking) {
            const time = state.clock.elapsedTime * 10;
            if (leftLegRef.current) leftLegRef.current.rotation.x = Math.sin(time) * 0.5;
            if (rightLegRef.current) rightLegRef.current.rotation.x = Math.sin(time + Math.PI) * 0.5;
            if (leftArmRef.current) leftArmRef.current.rotation.x = Math.sin(time + Math.PI) * 0.5;
            if (rightArmRef.current) rightArmRef.current.rotation.x = Math.sin(time) * 0.5;
        } else {
            if (leftLegRef.current) leftLegRef.current.rotation.x = 0;
            if (rightLegRef.current) rightLegRef.current.rotation.x = 0;
            if (leftArmRef.current) leftArmRef.current.rotation.x = 0;
            if (rightArmRef.current) rightArmRef.current.rotation.x = 0;
        }
    });

    return (
        <group position={position} rotation={rotation}>
            {/* Head */}
            <mesh position={[0, 1.6, 0]} castShadow>
                <boxGeometry args={[0.25, 0.25, 0.25]} />
                <meshStandardMaterial color="#ffccaa" />
            </mesh>
            {/* Body */}
            <mesh position={[0, 1.1, 0]} castShadow>
                <boxGeometry args={[0.35, 0.7, 0.2]} />
                <meshStandardMaterial color={color} />
            </mesh>
            {/* Arms */}
            <mesh ref={leftArmRef} position={[-0.25, 1.3, 0]}>
                <boxGeometry args={[0.12, 0.6, 0.12]} />
                <meshStandardMaterial color={color} />
            </mesh>
            <mesh ref={rightArmRef} position={[0.25, 1.3, 0]}>
                <boxGeometry args={[0.12, 0.6, 0.12]} />
                <meshStandardMaterial color={color} />
            </mesh>
            {/* Legs */}
            <mesh ref={leftLegRef} position={[-0.1, 0.4, 0]}>
                <boxGeometry args={[0.14, 0.8, 0.14]} />
                <meshStandardMaterial color="#111" />
            </mesh>
            <mesh ref={rightLegRef} position={[0.1, 0.4, 0]}>
                <boxGeometry args={[0.14, 0.8, 0.14]} />
                <meshStandardMaterial color="#111" />
            </mesh>
        </group>
    );
};
