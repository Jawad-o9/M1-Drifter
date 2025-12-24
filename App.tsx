import React, { useState, useEffect, useRef } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { MenuScreen } from './components/MenuScreen';
import { GPSNavigation } from './components/GPSNavigation';
import { generateTruckPoetry, generateBillboardImage } from './services/geminiService';
import { speakRadio, stopRadio, playStatic, playTruckHorn, toggleMusic } from './services/audioService';
import { RadioStation, SpeedChallan } from './types';
import { GameContext } from './services/geminiService';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: Error | null }> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error) {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        console.error("Game Error:", error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="absolute inset-0 z-50 bg-red-900/90 flex flex-col items-center justify-center p-10 text-white">
                    <h1 className="text-4xl font-bold mb-4">CRITICAL ERROR</h1>
                    <pre className="bg-black/50 p-4 rounded text-sm overflow-auto max-w-full">
                        {this.state.error?.message}
                    </pre>
                    <button onClick={() => window.location.reload()} className="mt-8 px-6 py-3 bg-white text-red-900 font-bold rounded">
                        RELOAD GAME
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}

// Icons
const PaintIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18.375 2.625a3.875 3.875 0 0 0-5.48 5.48l1.43 1.43L2.25 21.625h5.5l12.095-12.095 1.43 1.43a3.875 3.875 0 0 0 5.48-5.48z" /></svg>
);
const HornIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="white"><path d="M2 10v4h4l5 4v-12l-5 4h-4zm15.5 2c0-1.33-.58-2.53-1.5-3.35v6.69c.92-.81 1.5-2.02 1.5-3.34zm2.5 0c0 2.72-1.36 5.06-3.5 6.44v-12.89c2.14 1.38 3.5 3.72 3.5 6.45z" /></svg>
);
const MoonIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
);
const SunIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5" /><path d="M12 1v2" /><path d="M12 21v2" /><path d="M4.22 4.22l1.42 1.42" /><path d="M18.36 18.36l1.42 1.42" /><path d="M1 12h2" /><path d="M21 12h2" /><path d="M4.22 19.78l1.42-1.42" /><path d="M18.36 5.64l1.42-1.42" /></svg>
);
const PlayIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>;
const PauseIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>;
const HeadlightsIcon = ({ on }: { on: boolean }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={on ? "#ffff00" : "white"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 12h1m8-9v1m8 8h1M5.6 5.6l.7.7m12.1-.7-.7.7" />
        <circle cx="12" cy="12" r="4" fill={on ? "#ffff00" : "none"} />
        <path d="M12 16v5" />
        <path d="M8 16l-2 4" />
        <path d="M16 16l2 4" />
    </svg>
);
const CockpitIcon = ({ active }: { active: boolean }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? "#00ff00" : "white"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="6" width="20" height="12" rx="2" />
        <path d="M12 6v12" />
        <circle cx="12" cy="12" r="3" fill={active ? "#00ff00" : "none"} />
        <path d="M2 12h4" />
        <path d="M18 12h4" />
    </svg>
);

// Challan/Ticket Icon
const ChallanIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="5" y="2" width="14" height="20" rx="2" />
        <path d="M9 6h6" />
        <path d="M9 10h6" />
        <path d="M9 14h4" />
        <circle cx="12" cy="18" r="1" fill="#ff4444" />
    </svg>
);

// Radio Stations
const STATIONS: RadioStation[] = [
    { name: 'FM 100 Lahore', frequency: '100.0', style: 'Pop & Energy', lang: 'ur-PK', pitch: 1.2, rate: 1.1 },
    { name: 'FM 101 Traffic', frequency: '101.0', style: 'News & Info', lang: 'en-US', pitch: 0.9, rate: 1.0 },
    { name: 'Mast FM 103', frequency: '103.0', style: 'Folk Punjabi', lang: 'ur-PK', pitch: 1.1, rate: 1.2 },
    { name: 'City FM 89', frequency: '89.0', style: 'Chill Vibes', lang: 'en-US', pitch: 1.0, rate: 0.9 },
];

// Music Tracks
const MUSIC_TRACKS = [
    { title: "Tu Hai Kahan", file: "/music/Peter Griffin-AUR-TU HAI KAHAN - Raffey -Usama .mp3" },
    { title: "Turn It Into Love", file: "/music/Turn It into Love.mp3" },
    { title: "Kimochi wa ING", file: "/music/気持ちはING.mp3" },
    { title: "Junai 90s", file: "/music/純愛 90'S〜STEREO VOCAL MIX STAGE EDIT〜.mp3" }
];

const CassettePlayer = ({ isPlaying, onToggle, onNext, onPrev, onShuffle, currentTrack }: { isPlaying: boolean, onToggle: () => void, onNext: () => void, onPrev: () => void, onShuffle: () => void, currentTrack: string }) => {
    return (
        <div className="bg-[#1a1d24] p-3 rounded-xl border-2 border-[#2a2e36] w-64 shadow-2xl relative overflow-hidden">
            <div className="bg-[#0f1115] h-20 rounded-lg mb-3 relative flex items-center justify-center border border-[#2a2e36] overflow-hidden">
                {/* Reels */}
                <div className="absolute left-6 w-12 h-12 rounded-full border-4 border-[#2a2e36] flex items-center justify-center opacity-50">
                    <div className={`w-10 h-10 bg-[#1a1d24] rounded-full border-2 border-dashed border-[#3a3f4a] ${isPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }}></div>
                </div>
                <div className="absolute right-6 w-12 h-12 rounded-full border-4 border-[#2a2e36] flex items-center justify-center opacity-50">
                    <div className={`w-10 h-10 bg-[#1a1d24] rounded-full border-2 border-dashed border-[#3a3f4a] ${isPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }}></div>
                </div>
                {/* Tape Label */}
                <div className="bg-[#a04020] z-10 px-4 py-1 rotate-1 shadow-lg border border-[#b05030] max-w-[90%]">
                    <span className="text-[10px] font-black text-[#301005] tracking-tight truncate block">{currentTrack}</span>
                </div>
            </div>
            
            <div className="flex gap-2 justify-center">
                <button onClick={onPrev} className="p-2 bg-[#2a2e36] rounded hover:bg-[#3a3f4a] text-gray-400 hover:text-white">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg>
                </button>
                <button
                    onClick={onToggle}
                    className={`w-12 h-8 rounded flex items-center justify-center transition-all shadow-lg 
                    ${isPlaying ? 'bg-red-600 hover:bg-red-500 text-white' : 'bg-green-600 hover:bg-green-500 text-white'}`}
                >
                    {isPlaying ? <PauseIcon /> : <PlayIcon />}
                </button>
                <button onClick={onNext} className="p-2 bg-[#2a2e36] rounded hover:bg-[#3a3f4a] text-gray-400 hover:text-white">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>
                </button>
                <button onClick={onShuffle} className="p-2 bg-[#2a2e36] rounded hover:bg-[#3a3f4a] text-gray-400 hover:text-white" title="Shuffle">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>
                </button>
            </div>
        </div>
    )
}

// Challan Panel Component
const ChallanPanel = ({ challans, onClose, totalFines }: { 
    challans: SpeedChallan[], 
    onClose: () => void,
    totalFines: number 
}) => {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
            <div className="bg-[#0f1115] p-6 rounded-2xl border-2 border-red-600 w-96 max-h-[80vh] overflow-hidden shadow-2xl">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-black text-red-500 uppercase tracking-wider flex items-center gap-2">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                        </svg>
                        Speed Challans
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl">✕</button>
                </div>
                
                {/* Summary */}
                <div className="bg-red-900/30 p-3 rounded-lg mb-4 border border-red-700">
                    <div className="flex justify-between items-center">
                        <span className="text-gray-300">Total Unpaid Fines:</span>
                        <span className="text-2xl font-black text-red-400">PKR {totalFines.toLocaleString()}</span>
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                        {challans.filter(c => !c.paid).length} pending challan(s)
                    </div>
                </div>
                
                {/* Challan List */}
                <div className="space-y-2 max-h-[40vh] overflow-y-auto pr-2">
                    {challans.length === 0 ? (
                        <div className="text-center text-gray-500 py-8">
                            <div className="text-4xl mb-2">🎉</div>
                            <div>No challans! Drive safe.</div>
                        </div>
                    ) : (
                        challans.slice().reverse().map((challan) => (
                            <div key={challan.id} className={`p-3 rounded-lg border ${challan.paid ? 'bg-green-900/20 border-green-700' : 'bg-red-900/20 border-red-700'}`}>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <div className="text-xs text-gray-500 font-mono">{challan.id}</div>
                                        <div className="text-sm text-white font-bold">
                                            {challan.speed} km/h @ {challan.location} km
                                        </div>
                                        <div className="text-xs text-gray-400">
                                            {new Date(challan.timestamp).toLocaleTimeString()}
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className={`font-black ${challan.paid ? 'text-green-400' : 'text-red-400'}`}>
                                            PKR {challan.fine.toLocaleString()}
                                        </div>
                                        <div className={`text-xs ${challan.paid ? 'text-green-500' : 'text-red-500'}`}>
                                            {challan.paid ? 'PAID' : 'UNPAID'}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
                
                <div className="mt-4 text-xs text-gray-500 text-center">
                    Speed limit: 120 km/h • Cameras flash above 121 km/h
                </div>
            </div>
        </div>
    );
};

const App: React.FC = () => {
    // World seed for deterministic procedural generation.
    // Priority: URL `?seed=123` -> localStorage -> default.
    const [worldSeed] = useState<number>(() => {
        try {
            const params = new URLSearchParams(window.location.search);
            const seedParam = params.get('seed');
            if (seedParam) {
                const parsed = Number(seedParam);
                if (Number.isFinite(parsed)) {
                    localStorage.setItem('worldSeed', String(Math.floor(parsed)));
                    return Math.floor(parsed);
                }
            }

            const stored = localStorage.getItem('worldSeed');
            if (stored) {
                const parsed = Number(stored);
                if (Number.isFinite(parsed)) return Math.floor(parsed);
            }
        } catch {
            // ignore
        }
        return 1;
    });

    const [speed, setSpeed] = useState(0);
    const [fuel, setFuel] = useState(100);
    const [distance, setDistance] = useState(0);
    const [nearMisses, setNearMisses] = useState(0);

    // Poetry State
    const [truckPoetry, setTruckPoetry] = useState("Fasla rakhen / Warna pyaar hojayega");
    const [hudSlogan, setHudSlogan] = useState("");

    const [isNight, setIsNight] = useState(false);
    const [loadingSlogan, setLoadingSlogan] = useState(false);
    const [isHorn, setIsHorn] = useState(false);
    const [aiBillboards, setAiBillboards] = useState<string[]>([]);

    const speedRef = useRef(0);
    const nearMissesRef = useRef(0);
    const sloganTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Radio State
    const [currentStationIndex, setCurrentStationIndex] = useState(0);
    const [isRadioPlaying, setIsRadioPlaying] = useState(false);
    const [radioText, setRadioText] = useState("RADIO OFF");
    const radioIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    // HUD State
    const [showMap, setShowMap] = useState(true);
    const [blackPoints, setBlackPoints] = useState(0);

    // Music State
    const [isMusicPlaying, setIsMusicPlaying] = useState(false);
    
    // Headlights State
    const [headlightsOn, setHeadlightsOn] = useState(false);
    
    // Camera View State
    const [cockpitView, setCockpitView] = useState(false);
    
    // Challan State
    const [challans, setChallans] = useState<SpeedChallan[]>([]);
    const [showChallanPanel, setShowChallanPanel] = useState(false);
    const totalFines = challans.filter(c => !c.paid).reduce((sum, c) => sum + c.fine, 0);

    useEffect(() => { speedRef.current = speed; }, [speed]);
    useEffect(() => { nearMissesRef.current = nearMisses; }, [nearMisses]);

    useEffect(() => {
        handleNewPoetry();
        generateBillboardImage().then(img => { if (img) setAiBillboards(prev => [...prev, img]) });
        setTimeout(() => generateBillboardImage().then(img => { if (img) setAiBillboards(prev => [...prev, img]) }), 4000);
    }, []);

    useEffect(() => {
        if (hudSlogan) {
            if (sloganTimeoutRef.current) clearTimeout(sloganTimeoutRef.current);
            sloganTimeoutRef.current = setTimeout(() => setHudSlogan(""), 5000);
        }
        return () => { if (sloganTimeoutRef.current) clearTimeout(sloganTimeoutRef.current); }
    }, [hudSlogan]);

    const handleNewPoetry = async () => {
        if (loadingSlogan) return;
        setLoadingSlogan(true);
        const newPoetry = await generateTruckPoetry();
        if (newPoetry) {
            setTruckPoetry(newPoetry);
            setHudSlogan(newPoetry);
        }
        setLoadingSlogan(false);
    };

    // Add challan when caught by speed camera
    const addChallan = (currentSpeed: number, currentDistance: number) => {
        const fine = Math.floor((currentSpeed - 120) * 100); // PKR 100 per km/h over limit
        const newChallan: SpeedChallan = {
            id: `CH-${Date.now()}`,
            timestamp: Date.now(),
            speed: Math.round(currentSpeed),
            location: Math.round(currentDistance * 10) / 10,
            fine: Math.max(500, fine), // Minimum 500 PKR
            paid: false
        };
        setChallans(prev => [...prev, newChallan]);
    };

    const triggerRadioBroadcast = async () => {
        setRadioText("BUFFERING...");
        playStatic();
        const context: GameContext = {
            speed: speedRef.current,
            nearMisses: nearMissesRef.current,
            trafficDensity: 'medium',
            isNight: isNight
        };
        const status = await speakRadio(STATIONS[currentStationIndex], isNight, context);
        if (nearMissesRef.current > 0) setNearMisses(0);
        setRadioText(status === "ON AIR" ? STATIONS[currentStationIndex].name.toUpperCase() : status.toUpperCase());
    };

    const playRadio = () => {
        setIsRadioPlaying(true);
        setRadioText(`TUNING...`);
        triggerRadioBroadcast();
        if (radioIntervalRef.current) clearInterval(radioIntervalRef.current);
        radioIntervalRef.current = setInterval(() => triggerRadioBroadcast(), 25000);
    };

    const stopRadioPlayback = () => {
        setIsRadioPlaying(false);
        stopRadio();
        if (radioIntervalRef.current) clearInterval(radioIntervalRef.current);
        setRadioText("RADIO OFF");
    };

    const toggleRadio = () => {
        if (isRadioPlaying) stopRadioPlayback();
        else {
            if (isMusicPlaying) toggleMusicPlayback();
            playRadio();
        }
    };

    const nextStation = () => {
        const nextIndex = (currentStationIndex + 1) % STATIONS.length;
        setCurrentStationIndex(nextIndex);
        if (isRadioPlaying) {
            setRadioText(`SCANNING...`);
            stopRadio();
            playStatic();
            setTimeout(() => triggerRadioBroadcast(), 500);
        } else {
            setRadioText("RADIO OFF");
        }
    };

    // Music State
    const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const handleNextTrack = () => {
        setCurrentTrackIndex(prev => (prev + 1) % MUSIC_TRACKS.length);
    };

    const handlePrevTrack = () => {
        setCurrentTrackIndex(prev => (prev - 1 + MUSIC_TRACKS.length) % MUSIC_TRACKS.length);
    };

    const handleShuffle = () => {
        const randomIndex = Math.floor(Math.random() * MUSIC_TRACKS.length);
        setCurrentTrackIndex(randomIndex);
    };

    const toggleMusicPlayback = () => {
        setIsMusicPlaying(prev => !prev);
        if (isRadioPlaying) stopRadioPlayback();
    };

    useEffect(() => {
        // Initialize Audio
        audioRef.current = new Audio();
        audioRef.current.onended = handleNextTrack;
        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
        };
    }, []);

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.src = MUSIC_TRACKS[currentTrackIndex].file;
            if (isMusicPlaying) {
                audioRef.current.play().catch(e => console.error("Audio play failed:", e));
            }
        }
    }, [currentTrackIndex, isMusicPlaying]);

    useEffect(() => {
        if (audioRef.current) {
            if (isMusicPlaying) audioRef.current.play().catch(e => console.error("Audio play failed:", e));
            else audioRef.current.pause();
        }
    }, [isMusicPlaying]);

    const triggerHorn = () => {
        setIsHorn(true);
        playTruckHorn('BLAST');
        setTimeout(() => setIsHorn(false), 300);
    };

    // Game State Logic
    const [gameState, setGameState] = useState<'MENU' | 'PLAYING' | 'PAUSED'>('MENU');

    // Keyboard Listeners for Global App State
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (gameState === 'PLAYING') setGameState('PAUSED');
                else if (gameState === 'PAUSED') setGameState('PLAYING');
            }
            if (e.key.toLowerCase() === 'h') triggerHorn();
            if (e.key.toLowerCase() === 'l') setHeadlightsOn(prev => !prev);
            if (e.key.toLowerCase() === 'c') setCockpitView(prev => !prev);
        };

        const handleKeyUp = (e: KeyboardEvent) => {
            // if (e.key.toLowerCase() === 'h') setIsHorn(false); // Handled by timeout in triggerHorn for now or we can use state
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, [gameState]);

    const handlePlay = () => {
        setGameState('PLAYING');
    };

    const handleResume = () => {
        setGameState('PLAYING');
    };

    const handleBackToMenu = () => {
        setGameState('MENU');
        setSpeed(0);
        setFuel(100);
        setDistance(0);
        stopRadioPlayback();
        if (isMusicPlaying) toggleMusicPlayback();
    };

    return (
        <div className="relative w-full h-screen overflow-hidden bg-black font-sans text-white select-none">

            {gameState === 'MENU' ? (
                <MenuScreen onPlay={handlePlay} />
            ) : (
                <>
                    <div className="absolute inset-0 z-0">
                        <ErrorBoundary>
                            <GameCanvas
                                slogan={truckPoetry}
                                isNight={isNight}
                                worldSeed={worldSeed}
                                onSpeedUpdate={setSpeed}
                                onStatsUpdate={setNearMisses}
                                onFuelUpdate={setFuel}
                                onDistUpdate={setDistance}
                                isHornTriggered={isHorn}
                                aiBillboards={aiBillboards}
                                isPaused={gameState === 'PAUSED'}
                                onBlackPointsUpdate={setBlackPoints}
                                headlightsOn={headlightsOn}
                                cockpitView={cockpitView}
                                onChallan={addChallan}
                            />
                        </ErrorBoundary>
                    </div>

                    {/* GPS Navigation Map - Bottom Center/Left */}
                    {showMap && (
                        <div className="absolute bottom-20 left-4 z-10">
                            <GPSNavigation truckZ={distance * 1000} totalDistanceKm={distance} />
                        </div>
                    )}

                    {/* Map Toggle Button - Absolute Bottom Left */}
                    <button
                        onClick={() => setShowMap(!showMap)}
                        className="absolute bottom-4 left-4 z-20 w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center shadow-lg border border-white/10 hover:scale-105 transition-transform active:scale-95"
                        title={showMap ? 'Hide Map' : 'Show Map'}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
                            <line x1="8" y1="2" x2="8" y2="18" />
                            <line x1="16" y1="6" x2="16" y2="22" />
                        </svg>
                    </button>

                    {/* Notification Toast */}
                    <div className={`absolute bottom-32 left-1/2 -translate-x-1/2 w-full max-w-lg text-center pointer-events-none px-4 transition-opacity duration-1000 ${hudSlogan ? 'opacity-100' : 'opacity-0'}`}>
                        <div className="bg-black/60 backdrop-blur-sm p-4 rounded-xl border border-yellow-500/30 transform transition-transform duration-500 hover:scale-105">
                            <p className="text-yellow-300 font-bold italic text-lg drop-shadow-md whitespace-pre-wrap leading-relaxed">
                                "{hudSlogan}"
                            </p>
                            <p className="text-gray-400 text-xs mt-2 uppercase tracking-widest">- New Truck Poetry -</p>
                        </div>
                    </div>

                    {/* TOP LEFT DASHBOARD */}
                    <div className="absolute top-4 left-4 z-10 flex flex-col gap-3">

                        {/* Header Card */}
                        <div className="bg-[#0f1115] p-3 rounded-xl border border-[#2a2e36] w-64 shadow-xl flex justify-between items-center">
                            <div>
                                <div className="h-1.5 w-16 bg-gradient-to-r from-yellow-500 to-red-500 rounded-full mb-1"></div>
                                <div className="text-[10px] font-bold text-gray-400 tracking-widest uppercase bg-[#1a1d24] px-2 py-0.5 rounded inline-block">
                                    M1 Motorway
                                </div>
                            </div>
                            <button onClick={() => setIsNight(!isNight)} className="bg-[#1a1d24] hover:bg-[#2a2e36] p-2 rounded-lg transition-colors">
                                {isNight ? <SunIcon /> : <MoonIcon />}
                            </button>
                        </div>

                        <CassettePlayer 
                            isPlaying={isMusicPlaying} 
                            onToggle={toggleMusicPlayback} 
                            onNext={handleNextTrack}
                            onPrev={handlePrevTrack}
                            onShuffle={handleShuffle}
                            currentTrack={MUSIC_TRACKS[currentTrackIndex].title}
                        />

                        {/* Stats Card */}
                        <div className="bg-[#1a1d24] p-3 rounded-xl border border-[#2a2e36] w-64 shadow-xl">
                            <div className="flex justify-between items-end mb-1">
                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Fuel</span>
                                <span className="text-xs font-mono font-bold text-white">{Math.round(fuel)}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-[#0f1115] rounded-full overflow-hidden mb-3">
                                <div
                                    className={`h-full transition-all duration-300 ${fuel < 20 ? 'bg-red-500' : 'bg-green-500'}`}
                                    style={{ width: `${fuel}%` }}
                                />
                            </div>

                            <div className="bg-[#0f1115] p-2 rounded flex justify-between items-center">
                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Odometer</span>
                                <span className="font-mono text-yellow-500 font-bold tracking-widest text-sm">{distance.toFixed(1).padStart(5, '0')} KM</span>
                            </div>
                        </div>
                    </div>

                    {/* TOP RIGHT RADIO */}
                    <div className="absolute top-4 right-4 z-10">
                        <div className="bg-[#0f1115] p-1 rounded-xl border border-[#2a2e36] shadow-2xl w-72">
                            <div className="bg-[#1a1d24] rounded-lg p-3">
                                {/* Frequency Display */}
                                <div className="bg-[#2a3b2a] h-10 rounded mb-3 border border-[#3a4b3a] flex items-center justify-center relative overflow-hidden">
                                    <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent,transparent_1px,#000_2px)] opacity-20"></div>
                                    <span className="font-mono text-green-400 text-lg font-bold tracking-widest drop-shadow-[0_0_5px_rgba(74,222,128,0.5)]">
                                        {STATIONS[currentStationIndex].frequency} <span className="text-[10px] text-green-600">MHz</span>
                                    </span>
                                </div>

                                {/* Controls */}
                                <div className="flex justify-between items-center">
                                    <button
                                        onClick={nextStation}
                                        className="w-10 h-10 rounded-full bg-[#2a2e36] flex items-center justify-center text-[9px] font-bold text-gray-400 hover:bg-[#3a3f4a] transition-colors shadow-md"
                                    >
                                        SEEK
                                    </button>

                                    <div className="flex-1 text-center px-2 overflow-hidden">
                                        <div className="text-[9px] text-gray-400 font-bold uppercase truncate">{STATIONS[currentStationIndex].name}</div>
                                        <div className="text-[8px] text-green-500 font-bold uppercase truncate">{radioText}</div>
                                    </div>

                                    <button
                                        onClick={toggleRadio}
                                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all shadow-md ${isRadioPlaying ? 'bg-green-600 text-white hover:bg-green-500' : 'bg-[#2a2e36] text-gray-400 hover:bg-[#3a3f4a]'}`}
                                    >
                                        {isRadioPlaying ? <PauseIcon /> : <PlayIcon />}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* BOTTOM CONTROLS */}
                    <div className="absolute bottom-4 left-4 z-10 flex gap-3">
                        <button onClick={handleNewPoetry} disabled={loadingSlogan} className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-pink-600 flex items-center justify-center shadow-lg border border-white/10 hover:scale-105 transition-transform active:scale-95">
                            <PaintIcon />
                        </button>
                        <button onMouseDown={triggerHorn} className="w-12 h-12 rounded-xl bg-gradient-to-br from-yellow-500 to-orange-600 flex items-center justify-center shadow-lg border border-white/10 active:scale-95 transition-transform">
                            <HornIcon />
                        </button>
                        <button 
                            onClick={() => setHeadlightsOn(!headlightsOn)} 
                            className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-lg border border-white/10 active:scale-95 transition-transform ${headlightsOn ? 'bg-gradient-to-br from-yellow-400 to-yellow-600' : 'bg-gradient-to-br from-gray-600 to-gray-800'}`}
                            title={headlightsOn ? 'Turn Off Headlights (L)' : 'Turn On Headlights (L)'}
                        >
                            <HeadlightsIcon on={headlightsOn} />
                        </button>
                        <button 
                            onClick={() => setCockpitView(!cockpitView)} 
                            className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-lg border border-white/10 active:scale-95 transition-transform ${cockpitView ? 'bg-gradient-to-br from-green-400 to-green-600' : 'bg-gradient-to-br from-gray-600 to-gray-800'}`}
                            title={cockpitView ? 'Switch to Third Person (C)' : 'Switch to Cockpit View (C)'}
                        >
                            <CockpitIcon active={cockpitView} />
                        </button>
                        {/* Challan Button */}
                        <button 
                            onClick={() => setShowChallanPanel(true)} 
                            className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-lg border border-white/10 active:scale-95 transition-transform relative ${challans.length > 0 ? 'bg-gradient-to-br from-red-600 to-red-800' : 'bg-gradient-to-br from-gray-600 to-gray-800'}`}
                            title="View Speed Challans"
                        >
                            <ChallanIcon />
                            {challans.filter(c => !c.paid).length > 0 && (
                                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                                    {challans.filter(c => !c.paid).length}
                                </span>
                            )}
                        </button>
                    </div>

                    {/* Challan Panel */}
                    {showChallanPanel && (
                        <ChallanPanel 
                            challans={challans} 
                            onClose={() => setShowChallanPanel(false)}
                            totalFines={totalFines}
                        />
                    )}

                    {/* SPEEDOMETER BOTTOM RIGHT */}
                    <div className="absolute bottom-4 right-4 z-10">
                        <div className="relative w-40 h-40 flex items-end justify-end">
                            {/* Arc BG */}
                            <svg className="w-full h-full transform rotate-90" viewBox="0 0 100 100">
                                <circle cx="50" cy="50" r="45" fill="none" stroke="#1a1d24" strokeWidth="10" strokeDasharray="200" strokeDashoffset="50" strokeLinecap="round" />
                                {/* Speed Arc */}
                                <circle
                                    cx="50" cy="50" r="45" fill="none"
                                    stroke="url(#speedGradient)"
                                    strokeWidth="10"
                                    strokeDasharray="200"
                                    strokeDashoffset={200 - (Math.min(speed, 140) / 140) * 200}
                                    strokeLinecap="round"
                                    className="transition-all duration-300 ease-out"
                                />
                                <defs>
                                    <linearGradient id="speedGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                        <stop offset="0%" stopColor="#22c55e" />
                                        <stop offset="50%" stopColor="#eab308" />
                                        <stop offset="100%" stopColor="#ef4444" />
                                    </linearGradient>
                                </defs>
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center pt-8">
                                <span className="text-6xl font-black text-white tracking-tighter tabular-nums leading-none">
                                    {Math.abs(Math.round(speed))}
                                </span>
                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1">KM/H</span>
                            </div>
                        </div>
                    </div>

                    {/* Black Points UI - Above Speedometer */}
                    <div className="absolute bottom-48 right-4 z-10 bg-[#0f1115] p-3 rounded-xl border-2 border-red-600 w-40 shadow-2xl">
                        <div className="text-red-500 font-black text-xs uppercase text-center tracking-wider">BLACK POINTS</div>
                        <div className="text-4xl font-black text-white text-center mt-1 tabular-nums">{blackPoints}<span className="text-lg text-gray-500">/24</span></div>
                        <div className="w-full h-1.5 bg-[#1a1d24] rounded-full overflow-hidden mt-2">
                            <div
                                className="h-full bg-gradient-to-r from-yellow-500 via-orange-500 to-red-600 transition-all duration-300"
                                style={{ width: `${(blackPoints / 24) * 100}%` }}
                            />
                        </div>
                    </div>

                    {/* PAUSE OVERLAY */}
                    {gameState === 'PAUSED' && (
                        <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center">
                            <div className="bg-gray-900 p-8 rounded-2xl border-2 border-yellow-500 shadow-2xl flex flex-col items-center gap-6 max-w-md w-full animate-in fade-in zoom-in duration-200">
                                <h2 className="text-4xl font-black text-white italic tracking-tighter uppercase">GAME PAUSED</h2>

                                <div className="flex flex-col gap-3 w-full">
                                    <button
                                        onClick={handleResume}
                                        className="w-full py-4 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-xl uppercase tracking-widest transition-transform hover:scale-105 active:scale-95"
                                    >
                                        RESUME
                                    </button>
                                    <button
                                        onClick={handleBackToMenu}
                                        className="w-full py-4 bg-gray-800 hover:bg-gray-700 text-white font-bold text-xl uppercase tracking-widest border border-gray-600 transition-colors"
                                    >
                                        MAIN MENU
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default App;
