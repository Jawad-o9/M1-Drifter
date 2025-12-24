import { GoogleGenAI, Modality } from "@google/genai";

let ai: GoogleGenAI;
try {
    ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
} catch (e) {
    console.error("Gemini API Key missing or invalid", e);
}

const MODELS = {
  CREATIVE: 'gemini-2.5-flash',
  TTS: 'gemini-2.5-flash-preview-tts',
  IMAGE: 'gemini-2.5-flash-image'
};

export interface GameContext {
  speed: number;
  nearMisses: number;
  trafficDensity: 'low' | 'medium' | 'high';
  isNight: boolean;
}

const FALLBACK_POETRY = [
    "Dekh magar / pyaar se",
    "Maa ki dua / Jannat ki hawa",
    "Kher naal aa / Kher naal ja",
    "Dil jale / Ziyaarat qabool",
    "Hum chale / Dushman jale",
    "Fasla rakhen / Warna pyaar hojayega",
    "Sada khush raho / Manzil door hai",
    "Pappu yaar / Tang na kar",
    "Waqt ne aik baar phir / Dulhan bana diya",
    "Chal dhanno / Basanti naach rahi hai",
    "Naseeb apna apna / Muqaddar apna apna",
    "Ye sab / Maa ki dua hai",
    "Driver ki zindagi / Maut ka khel",
    "Rasta kharab hai / Mood kharab na kar",
    "Horn de / Rasta le",
    "Jalnay walay / Tera moun kaala",
    "Ae chand / Isay kehna",
    "Hasad na kar / Mehnat kar",
    "Malik ki gari / Driver ka paseena",
    "Speed thrilling / But killing",
    "Zindagi rahi to / Phir milenge",
    "Sawan ko / Aane do",
    "Dil bara rakh / Paise nahi",
    "Buri nazar / Wale tera moun kala",
    "Jinhen naaz hai / Hind par wo kahan hain",
    "Har saans mein / Tera intezaar hai",
    "Maut aani hai / Aani hai",
    "Ishq mein / Jeena marna",
    "Tu lang ja / Sadi khair ay"
];

export const generateTruckPoetry = async (): Promise<string> => {
  if (!ai || Math.random() > 0.6) {
      return FALLBACK_POETRY[Math.floor(Math.random() * FALLBACK_POETRY.length)];
  }

  try {
    const response = await ai.models.generateContent({
      model: MODELS.CREATIVE,
      contents: "Generate a unique, 2-line poetic verse (Sher) typically found on Pakistani trucks. Themes: Unrequited love, destiny (kismat), the life of a traveler/driver, homesickness, or witty humor/sarcasm towards other drivers. Provide ONLY the English transliteration (Roman Urdu). Keep it under 10 words total. Format: 'Line 1 / Line 2'. Avoid common clichés like 'Dekh magar pyaar se' if possible. Be creative and authentic.",
      config: {
        maxOutputTokens: 30,
        temperature: 1.6,
      }
    });
    
    let text = response.text ? response.text.trim().replace(/^"|"$/g, '') : "";
    if (!text || text.length < 5) return FALLBACK_POETRY[Math.floor(Math.random() * FALLBACK_POETRY.length)];
    
    if (!text.includes('/') && !text.includes('\n')) {
        return text;
    }
    return text.replace('/', '\n');
  } catch (error) {
    console.error("Failed to generate slogan:", error);
    return FALLBACK_POETRY[Math.floor(Math.random() * FALLBACK_POETRY.length)];
  }
};

export const generateBillboardImage = async (): Promise<string | null> => {
    if (!ai) return null;
    try {
        const response = await ai.models.generateContent({
            model: MODELS.IMAGE,
            contents: {
                parts: [
                    { text: "A flat, vector-style digital advertisement poster for a Pakistani brand. High contrast, vibrant colors. \n\nPossible Brands (Pick one randomly): \n1. 'Zong 4G' (Green/Pink theme, text: 'Sab Se Bara Network')\n2. 'Rooh Afza' (Red theme, refreshing drink bottle)\n3. 'Shan Foods' (Orange theme, spices)\n4. 'Telenor' (Blue theme, text: 'Karo Mumkin')\n5. 'Servis Shoes' (Yellow/Blue)\n\nStyle: clean graphic design, NO photorealism, NO 3D scenery, just the flat ad print. Urdu and English text mixed." }
                ]
            },
            config: {
                imageConfig: {
                    aspectRatio: "4:3"
                }
            }
        });

        if (response.candidates?.[0]?.content?.parts) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData && part.inlineData.data) {
                    return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                }
            }
        }
        return null;
    } catch (error) {
        console.warn("Failed to generate billboard:", error);
        return null;
    }
};

export const generateRadioAudio = async (
  stationName: string, 
  stationStyle: string, 
  context: GameContext
): Promise<{ text: string, audioData: string } | null> => {
  if (!ai) return null;

  const { speed, nearMisses, trafficDensity, isNight } = context;

  const locations = [
      "Islamabad Toll Plaza", "Bhera Service Area", "Kallar Kahar", "Salt Range", 
      "Indus River Bridge", "Rashakai", "Charsadda", "Peshawar Valley", 
      "Pindi Bhattian", "Sheikhupura", "Margalla Hills"
  ];
  const foods = [
      "Hot Chapli Kebabs", "Mardan ke Pera", "Tarbela Fish", "Doodh Patti at roadside dhaba", 
      "Kino from Sargodha", "Shinwari Tikka", "Gannay ka Juice", "Multani Sohan Halwa",
      "Peanuts from Chakwal"
  ];
  const slang = [
      "Ustad", "Jigara", "Mahol", "Scene On Hai", "Chalo Chalo", "Bismillah", 
      "Guru", "Shehzada", "Tera Bhai", "Boss", "Cheeta", "Jaani", "Pehlwan"
  ];
  const topics = [
      "Cricket match update (Babar Azam's cover drive)", "Petrol price hike again", 
      "Wedding season traffic block", "Dense Fog warning near rivers", 
      "Political rally blocking GT road", "New Coke Studio song release",
      "Load shedding back in the village", "Inflation (Mehengai)"
  ];

  const randomLoc = locations[Math.floor(Math.random() * locations.length)];
  const randomFood = foods[Math.floor(Math.random() * foods.length)];
  const randomSlang = slang[Math.floor(Math.random() * slang.length)];
  const randomTopic = topics[Math.floor(Math.random() * topics.length)];
  
  let situationPrompt = "";
  
  if (speed > 120) {
    situationPrompt = `The driver is speeding at ${Math.round(speed)} km/h! Warn them about the Motorway Police cameras hidden near ${randomLoc}. Use sarcasm: 'Jahaz urra rahe ho kya?' (Are you flying a plane?).`;
  } else if (speed < 40 && speed > 5) {
    situationPrompt = `The driver is driving very slow (${Math.round(speed)} km/h). Joke about their engine being tired or ask if they are looking for a ${randomFood} stall.`;
  } else if (nearMisses > 0) {
    situationPrompt = `Driver just almost crashed! Shout a warning like "Oye! Aankhein kholo!" (Open your eyes). Suggest they pull over at Bhera for some strong Chai.`;
  } else if (isNight) {
    situationPrompt = `It's late night on the motorway. The vibe is melancholic and peaceful. Recite a very short line of poetry about the moon or the long road. Mention missing home.`;
  } else {
    situationPrompt = `Just a casual cruise. Gossip about ${randomTopic}. Ask the listeners how the weather is in ${randomLoc}. Use the slang word '${randomSlang}'.`;
  }

  const prompt = `
    Role: Charismatic, high-energy Pakistani FM Radio RJ for ${stationName}.
    Vibe: ${stationStyle} (Energetic, Desi, Street-smart).
    Context: Live broadcast for truck drivers on M1 Motorway.
    Current Situation: ${situationPrompt}
    
    Task: Speak a short, engaging radio segment (Max 25 words).
    
    Style Guidelines:
    - Mix English with Urdu slang naturally (Minglish).
    - Be loud, funny, and authentic.
    - If angry, sound like a concerned older brother.
    - If happy, sound like you are at a party.
    - NO intro text like "DJ says:". Just the spoken lines.
  `;

  let voiceName = 'Puck'; 
  if (stationStyle.includes("Pop")) voiceName = 'Kore';
  if (stationStyle.includes("News")) voiceName = 'Charon';
  if (stationStyle.includes("Folk")) voiceName = 'Fenrir';
  if (stationStyle.includes("Chill")) voiceName = 'Aoede';

  try {
    const response = await ai.models.generateContent({
      model: MODELS.TTS,
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voiceName }
            },
        },
      },
    });

    const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    
    if (audioData) {
      return {
        text: `[${stationName}] DJ is speaking...`, 
        audioData: audioData
      };
    }
    return null;

  } catch (error) {
    console.error("Failed to generate radio audio:", error);
    return null;
  }
};