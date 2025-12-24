import React from 'react';
import { Panel, Progress, Badge, cn } from './ui';

interface GameHUDProps {
    speed: number;
    maxSpeed?: number;
    fuel: number;
    score: number;
    nearMisses: number;
    driftScore: number;
    policeActive: boolean;
    wantedLevel: number;
    buffs?: {
        speedBoost: number;
        fuelEfficiency: number;
        invincibility: number;
    };
    isNight?: boolean;
    className?: string;
}

export function GameHUD({
    speed,
    maxSpeed = 200,
    fuel,
    score,
    nearMisses,
    driftScore,
    policeActive,
    wantedLevel,
    buffs,
    isNight,
    className,
}: GameHUDProps) {
    return (
        <div className={cn('fixed inset-0 pointer-events-none z-10', className)}>
            {/* Top bar - Score and stats */}
            <div className="absolute top-4 left-4 right-4 flex justify-between items-start">
                {/* Left: Score */}
                <Panel className="pointer-events-auto min-w-[200px]">
                    <div className="text-amber-400 text-2xl font-bold tabular-nums">
                        {score.toLocaleString()}
                    </div>
                    <div className="text-white/60 text-xs">SCORE</div>
                    
                    {driftScore > 0 && (
                        <div className="mt-2 text-cyan-400 text-lg animate-pulse">
                            +{driftScore} DRIFT!
                        </div>
                    )}
                </Panel>

                {/* Center: Wanted level */}
                {policeActive && (
                    <Panel className="pointer-events-auto flex items-center gap-2" variant="bordered">
                        <span className="text-red-500 animate-pulse text-lg">🚨</span>
                        <div>
                            <div className="text-red-400 font-bold">WANTED</div>
                            <div className="flex gap-1">
                                {[...Array(5)].map((_, i) => (
                                    <span
                                        key={i}
                                        className={cn(
                                            'text-xs',
                                            i < wantedLevel ? 'text-red-500' : 'text-gray-600'
                                        )}
                                    >
                                        ⭐
                                    </span>
                                ))}
                            </div>
                        </div>
                    </Panel>
                )}

                {/* Right: Near misses */}
                <Panel className="pointer-events-auto text-right">
                    <div className="flex items-center gap-2 justify-end">
                        <span className="text-white/60 text-sm">Near Misses</span>
                        <Badge variant="warning">{nearMisses}</Badge>
                    </div>
                </Panel>
            </div>

            {/* Bottom left: Speedometer and Fuel */}
            <div className="absolute bottom-4 left-4 flex flex-col gap-2">
                {/* Speedometer */}
                <Panel className="pointer-events-auto w-48">
                    <div className="relative">
                        <div className="text-4xl font-bold text-white tabular-nums">
                            {Math.round(speed)}
                        </div>
                        <div className="text-white/40 text-xs absolute right-0 bottom-1">
                            KM/H
                        </div>
                    </div>
                    <div className="mt-2 h-1 bg-gray-800 rounded-full overflow-hidden">
                        <div
                            className={cn(
                                'h-full transition-all duration-100',
                                speed > maxSpeed * 0.8 ? 'bg-red-500' :
                                speed > maxSpeed * 0.5 ? 'bg-amber-500' : 'bg-green-500'
                            )}
                            style={{ width: `${(speed / maxSpeed) * 100}%` }}
                        />
                    </div>
                </Panel>

                {/* Fuel gauge */}
                <Panel className="pointer-events-auto w-48">
                    <Progress
                        value={fuel}
                        max={100}
                        variant={fuel < 25 ? 'danger' : 'fuel'}
                        showLabel
                        label="⛽ FUEL"
                    />
                    {fuel < 20 && (
                        <div className="text-red-400 text-xs mt-1 animate-pulse">
                            LOW FUEL WARNING!
                        </div>
                    )}
                </Panel>
            </div>

            {/* Bottom right: Active buffs */}
            {buffs && (buffs.speedBoost > 0 || buffs.fuelEfficiency > 0 || buffs.invincibility > 0) && (
                <div className="absolute bottom-4 right-4">
                    <Panel className="pointer-events-auto">
                        <div className="text-xs text-white/60 mb-2">ACTIVE BUFFS</div>
                        <div className="flex flex-col gap-1">
                            {buffs.speedBoost > 0 && (
                                <div className="flex items-center gap-2 text-sm">
                                    <span>⚡</span>
                                    <span className="text-cyan-400">Speed Boost</span>
                                    <span className="text-white/60">{Math.ceil(buffs.speedBoost)}s</span>
                                </div>
                            )}
                            {buffs.fuelEfficiency > 0 && (
                                <div className="flex items-center gap-2 text-sm">
                                    <span>🛢️</span>
                                    <span className="text-green-400">Fuel Saver</span>
                                    <span className="text-white/60">{Math.ceil(buffs.fuelEfficiency)}s</span>
                                </div>
                            )}
                            {buffs.invincibility > 0 && (
                                <div className="flex items-center gap-2 text-sm">
                                    <span>🛡️</span>
                                    <span className="text-amber-400">Shield</span>
                                    <span className="text-white/60">{Math.ceil(buffs.invincibility)}s</span>
                                </div>
                            )}
                        </div>
                    </Panel>
                </div>
            )}

            {/* Day/Night indicator */}
            <div className="absolute top-4 right-1/2 translate-x-1/2">
                <div className="text-2xl">
                    {isNight ? '🌙' : '☀️'}
                </div>
            </div>
        </div>
    );
}

export default GameHUD;
