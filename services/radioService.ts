import { RadioStation } from "../types";
import { generateRadioAudio, GameContext } from "./geminiService";

let audioContext: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;
let gainNode: GainNode | null = null;
let staticSource: AudioBufferSourceNode | null = null;

const initAudio = () => {
    if (!audioContext) {
        audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        gainNode = audioContext.createGain();
        gainNode.connect(audioContext.destination);
    }
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
};

// Helper to create white noise (static)
const createStaticBuffer = (ctx: AudioContext): AudioBuffer => {
    const bufferSize = ctx.sampleRate * 2; // 2 seconds of static
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 0.2 - 0.1;
    }
    return buffer;
}

// Helper to decode raw PCM 16-bit LE from Gemini
const decodePCM16 = (base64Data: string, ctx: AudioContext): AudioBuffer => {
    const binaryString = atob(base64Data);
    const len = binaryString.length;
    const buffer = new ArrayBuffer(len);
    const view = new Uint8Array(buffer);
    for (let i = 0; i < len; i++) {
        view[i] = binaryString.charCodeAt(i);
    }
    
    // Int16Array view of the PCM data
    const pcmData = new Int16Array(buffer);
    
    // Create AudioBuffer (Mono, 24kHz usually for Gemini TTS)
    const audioBuffer = ctx.createBuffer(1, pcmData.length, 24000);
    const channelData = audioBuffer.getChannelData(0);
    
    // Normalize 16-bit int to float [-1, 1]
    for (let i = 0; i < pcmData.length; i++) {
        channelData[i] = pcmData[i] / 32768.0;
    }
    
    return audioBuffer;
};

export const playStatic = () => {
    initAudio();
    if (!audioContext || !gainNode) return;
    
    stopRadio(); // Stop any speech

    const buffer = createStaticBuffer(audioContext);
    staticSource = audioContext.createBufferSource();
    staticSource.buffer = buffer;
    staticSource.loop = true;
    
    // Static volume lower
    const staticGain = audioContext.createGain();
    staticGain.gain.value = 0.3;
    
    staticSource.connect(staticGain);
    staticGain.connect(gainNode);
    staticSource.start();
}

export const speakRadio = async (station: RadioStation, isNight: boolean, context: GameContext): Promise<string> => {
    initAudio();
    if (!audioContext || !gainNode) return "Audio Init Failed";

    try {
        // Fetch audio from Gemini
        const result = await generateRadioAudio(station.name, station.style, context);
        
        // Stop static once loaded
        if (staticSource) {
            try { staticSource.stop(); } catch(e) {}
            staticSource = null;
        }

        if (result && result.audioData) {
            // Stop previous speech if any
            if (currentSource) {
                try { currentSource.stop(); } catch(e) {}
            }

            const audioBuffer = decodePCM16(result.audioData, audioContext);
            const source = audioContext.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(gainNode);
            source.start(0);
            currentSource = source;
            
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
    if (currentSource) {
        try { currentSource.stop(); } catch(e) {}
        currentSource = null;
    }
    if (staticSource) {
        try { staticSource.stop(); } catch(e) {}
        staticSource = null;
    }
};

export const setRadioVolume = (val: number) => {
    if (gainNode) {
        gainNode.gain.value = val;
    }
};