
import { RadioStation } from "../types";
import { generateRadioAudio, GameContext } from "./geminiService";

let audioContext: AudioContext | null = null;
let radioGain: GainNode | null = null;
let currentRadioSource: AudioBufferSourceNode | null = null;
let staticSource: AudioBufferSourceNode | null = null;

// Music State
let musicAudio: HTMLAudioElement | null = null;
const MUSIC_FILE = "public/music/"+Math.random() + ".mp3";

// Horn State
let hornNodes: { osc: OscillatorNode, gain: GainNode }[] = [];

// Vehicle Audio State
let engineOsc: OscillatorNode | null = null;
let engineSub: OscillatorNode | null = null;
let engineGain: GainNode | null = null;
let windSource: AudioBufferSourceNode | null = null;
let windFilter: BiquadFilterNode | null = null;
let windGain: GainNode | null = null;
let isVehicleAudioInitialized = false;

const initAudio = () => {
    if (!audioContext) {
        const AudioCtor = window.AudioContext || (window as any).webkitAudioContext;
        audioContext = new AudioCtor({ sampleRate: 24000 });
        
        // Master Compressor to prevent clipping from multiple sources
        const compressor = audioContext.createDynamicsCompressor();
        compressor.threshold.value = -24;
        compressor.knee.value = 30;
        compressor.ratio.value = 12;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.25;
        compressor.connect(audioContext.destination);

        radioGain = audioContext.createGain();
        radioGain.connect(compressor);
    }
    if (audioContext.state === 'suspended') {
        audioContext.resume().catch(e => console.warn("Audio resume failed", e));
    }
    return audioContext;
};

// === HELPER: Noise Buffer ===
const createNoiseBuffer = (ctx: AudioContext, duration: number = 2): AudioBuffer => {
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = data[i];
        data[i] *= 3.5; 
    }
    return buffer;
}

// === ENGINE & WIND SYNTHESIS ===

export const initVehicleSound = () => {
    const ctx = initAudio();
    if (!ctx || isVehicleAudioInitialized) return;

    // 1. ENGINE SOUND
    engineOsc = ctx.createOscillator();
    engineSub = ctx.createOscillator();
    engineGain = ctx.createGain();

    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 50; // Idle RPM

    engineSub.type = 'sine';
    engineSub.frequency.value = 25;

    // Filter to muff the harsh saw
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 400;

    engineOsc.connect(engineFilter);
    engineSub.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);

    engineGain.gain.value = 0.1; // Start quiet
    engineOsc.start();
    engineSub.start();

    // 2. WIND NOISE
    windSource = ctx.createBufferSource();
    windSource.buffer = createNoiseBuffer(ctx, 5);
    windSource.loop = true;
    
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 100; // Starts closed

    windGain = ctx.createGain();
    windGain.gain.value = 0;

    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);

    windSource.start();

    isVehicleAudioInitialized = true;
};

export const updateVehicleAudio = (speedKmh: number, throttle: number) => {
    if (!engineOsc || !engineSub || !engineGain || !windGain || !windFilter) return;
    
    // Engine Logic
    const baseFreq = 50 + (speedKmh * 1.5);
    const flare = throttle * 30; // Revving effect
    
    const targetFreq = baseFreq + flare;
    
    const now = audioContext?.currentTime || 0;
    engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.1);
    engineSub.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.1);

    const targetVol = 0.1 + (throttle * 0.1) + (speedKmh * 0.001);
    engineGain.gain.setTargetAtTime(targetVol, now, 0.1);

    // Wind Logic
    const windVol = Math.min(0.6, Math.max(0, (speedKmh - 20) / 100));
    windGain.gain.setTargetAtTime(windVol, now, 0.2);

    const windCutoff = 100 + (speedKmh * 20);
    windFilter.frequency.setTargetAtTime(windCutoff, now, 0.1);
};


// === HORN LOGIC ===

export const playTruckHorn = (mode: 'BLAST' | 'MELODY' = 'BLAST') => {
    const ctx = initAudio();
    if (!ctx) return;

    stopTruckHorn();

    const createTone = (freq: number, startTime: number, duration: number, vol: number = 0.4) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth'; 
        osc.frequency.value = freq;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 2500;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(vol, startTime + 0.02);
        gain.gain.setValueAtTime(vol, startTime + duration - 0.05);
        gain.gain.linearRampToValueAtTime(0, startTime + duration);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration + 0.1);
        return { osc, gain };
    }

    if (mode === 'MELODY') {
        const now = ctx.currentTime;
        const sequence = [
            { f: 392.00, d: 0.12 }, { f: 493.88, d: 0.12 }, { f: 523.25, d: 0.12 }, 
            { f: 587.33, d: 0.35 }, { f: 523.25, d: 0.12 }, { f: 493.88, d: 0.12 }, { f: 392.00, d: 0.25 }
        ];
        let t = now;
        sequence.forEach(note => {
            createTone(note.f, t, note.d, 0.35);
            createTone(note.f * 1.01, t, note.d, 0.2);
            t += note.d;
        });
    } else {
        const freqs = [392.00, 493.88, 587.33];
        const now = ctx.currentTime;
        freqs.forEach(f => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            osc.type = 'sawtooth';
            osc.frequency.value = f;
            filter.type = 'lowpass';
            filter.frequency.value = 2000;
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(0.25, now + 0.05);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            hornNodes.push({ osc, gain });
        });
    }
};

export const stopTruckHorn = () => {
    const ctx = initAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    hornNodes.forEach(({ osc, gain }) => {
        try {
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(gain.gain.value, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
            osc.stop(now + 0.15);
        } catch(e) {}
    });
    hornNodes = [];
};

// === MUSIC LOGIC (EXTERNAL) ===

export const toggleMusic = (play: boolean) => {
    if (play) {
        if (!musicAudio) {
            musicAudio = new Audio(MUSIC_FILE);
            musicAudio.loop = true;
            musicAudio.volume = 0.4;
        }
        // Handle 'The operation was aborted' error
        const playPromise = musicAudio.play();
        if (playPromise !== undefined) {
            playPromise.catch(error => {
                console.warn("Music playback prevented:", error);
            });
        }
    } else {
        if (musicAudio) {
            musicAudio.pause();
        }
    }
};

// === RADIO LOGIC ===

const createStaticBuffer = (ctx: AudioContext): AudioBuffer => {
    const bufferSize = ctx.sampleRate * 2; 
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 0.2 - 0.1;
    }
    return buffer;
}

const decodePCM16 = (base64Data: string, ctx: AudioContext): AudioBuffer => {
    const binaryString = atob(base64Data);
    const len = binaryString.length;
    const buffer = new ArrayBuffer(len);
    const view = new Uint8Array(buffer);
    for (let i = 0; i < len; i++) {
        view[i] = binaryString.charCodeAt(i);
    }
    const pcmData = new Int16Array(buffer);
    const audioBuffer = ctx.createBuffer(1, pcmData.length, 24000);
    const channelData = audioBuffer.getChannelData(0);
    for (let i = 0; i < pcmData.length; i++) {
        channelData[i] = pcmData[i] / 32768.0;
    }
    return audioBuffer;
};

export const playStatic = () => {
    const ctx = initAudio();
    if (!ctx || !radioGain) return;
    
    stopRadio();

    const buffer = createStaticBuffer(ctx);
    staticSource = ctx.createBufferSource();
    staticSource.buffer = buffer;
    staticSource.loop = true;
    
    const staticGain = ctx.createGain();
    staticGain.gain.value = 0.3;
    
    staticSource.connect(staticGain);
    staticGain.connect(radioGain);
    staticSource.start();
}

export const speakRadio = async (station: RadioStation, isNight: boolean, context: GameContext): Promise<string> => {
    const ctx = initAudio();
    if (!ctx || !radioGain) return "Audio Init Failed";

    try {
        const result = await generateRadioAudio(station.name, station.style, context);
        
        if (staticSource) {
            try { staticSource.stop(); } catch(e) {}
            staticSource = null;
        }

        if (result && result.audioData) {
            if (currentRadioSource) {
                try { currentRadioSource.stop(); } catch(e) {}
            }

            const audioBuffer = decodePCM16(result.audioData, ctx);
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(radioGain);
            source.start(0);
            currentRadioSource = source;
            
            return "ON AIR";
        }
        return "Signal Lost";
    } catch (e) {
        console.error("Radio Error:", e);
        if (staticSource) {
            try { staticSource.stop(); } catch(e) {}
            staticSource = null;
        }
        return "Signal Lost";
    }
};

export const stopRadio = () => {
    if (currentRadioSource) {
        try { currentRadioSource.stop(); } catch(e) {}
        currentRadioSource = null;
    }
    if (staticSource) {
        try { staticSource.stop(); } catch(e) {}
        staticSource = null;
    }
};
