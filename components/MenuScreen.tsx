import React from 'react';

interface MenuScreenProps {
    onPlay: () => void;
}

export const MenuScreen: React.FC<MenuScreenProps> = ({ onPlay }) => {
    return (
        <div className="relative w-full h-screen bg-black overflow-hidden flex flex-col items-center justify-center font-sans select-none">
            {/* Background with animated gradient or image */}
            <div className="absolute inset-0 bg-gradient-to-b from-gray-900 via-gray-800 to-black opacity-80 z-0"></div>

            {/* Decorative Background Elements */}
            <div className="absolute inset-0 overflow-hidden z-0 opacity-20">
                <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-yellow-600 rounded-full mix-blend-screen filter blur-3xl animate-pulse"></div>
                <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-600 rounded-full mix-blend-screen filter blur-3xl animate-pulse" style={{ animationDelay: '2s' }}></div>
            </div>

            <div className="z-10 flex flex-col items-center gap-8 p-8 max-w-4xl w-full">
                {/* Title Section */}
                <div className="text-center space-y-2">
                    <h1 className="text-7xl md:text-9xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-orange-500 to-red-500 tracking-tighter drop-shadow-2xl italic transform -skew-x-12">
                        GT ROAD
                    </h1>
                    <h2 className="text-5xl md:text-7xl font-black text-white tracking-widest uppercase drop-shadow-lg transform -skew-x-12">
                        DRIFTER
                    </h2>
                    <div className="h-2 w-full bg-gradient-to-r from-transparent via-yellow-500 to-transparent mt-4"></div>
                </div>

                {/* Main Menu Actions */}
                <div className="flex flex-col gap-4 w-full max-w-md mt-8">
                    <button
                        onClick={onPlay}
                        className="group relative px-8 py-4 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-2xl uppercase tracking-widest skew-x-[-12deg] transition-all hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(234,179,8,0.5)] hover:shadow-[0_0_40px_rgba(234,179,8,0.8)]"
                    >
                        <div className="skew-x-[12deg]">PLAY GAME</div>
                        <div className="absolute inset-0 border-2 border-white/50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    </button>

                    <div className="grid grid-cols-2 gap-4">
                        <button className="px-6 py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold uppercase tracking-wider skew-x-[-12deg] transition-all border border-gray-600 hover:border-gray-500">
                            <div className="skew-x-[12deg]">SETTINGS</div>
                        </button>
                        <button className="px-6 py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold uppercase tracking-wider skew-x-[-12deg] transition-all border border-gray-600 hover:border-gray-500">
                            <div className="skew-x-[12deg]">CREDITS</div>
                        </button>
                    </div>
                </div>

                {/* Footer Info */}
                <div className="mt-12 text-center text-gray-500 text-xs tracking-widest uppercase">
                    <p>M1 Motorway Simulation • v1.0.0</p>
                    <p className="mt-2">Use WASD / Arrow Keys to Drive • H for Horn • Space for Brake</p>
                </div>
            </div>
        </div>
    );
};
