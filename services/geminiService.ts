import { GoogleGenAI, Modality } from '@google/genai';
import { decodeBase64 } from './wavUtils';

// Note: In a production environment, strict adherence to process.env.API_KEY is required.
// Since this is a client-side PWA demo, we are accessing the key from a safe storage location
// if process.env is not populated by the build tool.
const getApiKey = (): string | undefined => {
    return process.env.API_KEY || localStorage.getItem('neurospeech_api_key') || undefined;
};

export const AVAILABLE_VOICES = [
  { id: 'Puck', name: 'Puck', gender: 'Male', description: 'Deep & Resonant', color: 'from-indigo-400 to-cyan-400', icon: '🦁' },
  { id: 'Charon', name: 'Charon', gender: 'Male', description: 'Confident & Strong', color: 'from-stone-400 to-stone-600', icon: '🗿' },
  { id: 'Kore', name: 'Kore', gender: 'Female', description: 'Calm & Soothing', color: 'from-rose-400 to-pink-500', icon: '🌸' },
  { id: 'Fenrir', name: 'Fenrir', gender: 'Male', description: 'Fast & Energetic', color: 'from-amber-400 to-orange-500', icon: '⚡' },
  { id: 'Zephyr', name: 'Zephyr', gender: 'Female', description: 'Bright & Clear', color: 'from-emerald-400 to-teal-500', icon: '🌬️' },
] as const;

export const generateSpeech = async (text: string, voiceName: string): Promise<Uint8Array> => {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('API Key is missing. Please configure your API key.');
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      throw new Error('No audio data received from the model.');
    }

    // Convert Base64 to raw PCM bytes
    return decodeBase64(base64Audio);

  } catch (error) {
    console.error("TTS Generation failed:", error);
    throw error;
  }
};