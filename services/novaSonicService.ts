import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import { getAwsConfig } from "./novaService";

const MODEL_ID = 'amazon.nova-2-sonic-v1:0';

export interface SonicVoiceConfig {
  voiceId?: string; // One of the 22 built-in voices
  language?: string; // en-US, en-GB, en-IN, en-AU, fr-FR, it-IT, de-DE, es-ES, pt-BR, hi-IN
}

export const AVAILABLE_VOICES = [
  { id: 'Matthew', gender: 'masculine', languages: ['en-US'] },
  { id: 'Joanna', gender: 'feminine', languages: ['en-US'] },
  { id: 'Amy', gender: 'feminine', languages: ['en-GB'] },
  { id: 'Brian', gender: 'masculine', languages: ['en-GB'] },
  { id: 'Raveena', gender: 'feminine', languages: ['en-IN'] },
  { id: 'Aditi', gender: 'feminine', languages: ['en-IN', 'hi-IN'] },
  { id: 'Nicole', gender: 'feminine', languages: ['en-AU'] },
  { id: 'Russell', gender: 'masculine', languages: ['en-AU'] },
  { id: 'Celine', gender: 'feminine', languages: ['fr-FR'] },
  { id: 'Mathieu', gender: 'masculine', languages: ['fr-FR'] },
  { id: 'Carla', gender: 'feminine', languages: ['it-IT'] },
  { id: 'Giorgio', gender: 'masculine', languages: ['it-IT'] },
  { id: 'Marlene', gender: 'feminine', languages: ['de-DE'] },
  { id: 'Hans', gender: 'masculine', languages: ['de-DE'] },
  { id: 'Conchita', gender: 'feminine', languages: ['es-ES'] },
  { id: 'Enrique', gender: 'masculine', languages: ['es-ES'] },
  { id: 'Vitoria', gender: 'feminine', languages: ['pt-BR'] },
  { id: 'Ricardo', gender: 'masculine', languages: ['pt-BR'] },
];

/**
 * Nova 2 Sonic: Speech-to-Speech transformation
 * Transforms input audio to a different voice while preserving content
 */
export const generateAdaptiveSpeech = async (
  inputAudioBase64: string,
  textPrompt: string,
  voiceConfig?: SonicVoiceConfig
): Promise<string> => {
  console.log("[NovaService] Using Nova 2 Sonic for speech-to-speech transformation");
  const { BedrockRuntimeClient, InvokeModelCommand } = await import('@aws-sdk/client-bedrock-runtime');
  const { getAwsConfig } = await import('./novaService');
  
  const config = getAwsConfig();
  const client = new BedrockRuntimeClient({ region: config.region, credentials: config.credentials });
  
  // Convert base64 audio to bytes
  const audioBytes = Uint8Array.from(atob(inputAudioBase64.split(',')[1] || inputAudioBase64), c => c.charCodeAt(0));
  
  const command = new InvokeModelCommand({
    modelId: MODEL_ID,
    body: JSON.stringify({
      taskType: 'SPEECH_TO_SPEECH',
      speechToSpeechParams: {
        audio: {
          format: 'wav',
          source: { bytes: Array.from(audioBytes) }
        },
        voiceId: voiceConfig?.voiceId || 'Matthew'
      }
    })
  });
  
  const response = await client.send(command);
  const responseBody = JSON.parse(new TextDecoder().decode(response.body));
  
  if (responseBody.audio?.source?.bytes) {
    const audioArray = new Uint8Array(responseBody.audio.source.bytes);
    const blob = new Blob([audioArray], { type: 'audio/wav' });
    const reader = new FileReader();
    return new Promise((resolve, reject) => {
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  
  throw new Error('No audio returned from Nova 2 Sonic');
};

/**
 * Text-to-Speech fallback using Polly
 * Used when no input audio is available for speech-to-speech
 */
export const generateSpeechFromText = async (
  text: string,
  voiceConfig?: SonicVoiceConfig
): Promise<string> => {
  console.log("[NovaService] Using Polly for text-to-speech (Nova Sonic requires input audio)");
  const { PollyClient, SynthesizeSpeechCommand } = await import('@aws-sdk/client-polly');
  const { getAwsConfig } = await import('./novaService');
  
  const config = getAwsConfig();
  const client = new PollyClient({ region: config.region, credentials: config.credentials });
  
  const voiceMap: Record<string, { VoiceId: string; LanguageCode: string; Engine: 'neural' | 'standard' }> = {
    'Matthew': { VoiceId: 'Matthew', LanguageCode: 'en-US', Engine: 'neural' },
    'Joanna': { VoiceId: 'Joanna', LanguageCode: 'en-US', Engine: 'neural' },
    'Amy': { VoiceId: 'Amy', LanguageCode: 'en-GB', Engine: 'neural' },
    'Brian': { VoiceId: 'Brian', LanguageCode: 'en-GB', Engine: 'neural' },
    'Raveena': { VoiceId: 'Raveena', LanguageCode: 'en-IN', Engine: 'neural' },
    'Aditi': { VoiceId: 'Aditi', LanguageCode: 'hi-IN', Engine: 'standard' },
    'Nicole': { VoiceId: 'Nicole', LanguageCode: 'en-AU', Engine: 'neural' },
    'Russell': { VoiceId: 'Russell', LanguageCode: 'en-AU', Engine: 'neural' },
    'Celine': { VoiceId: 'Celine', LanguageCode: 'fr-FR', Engine: 'neural' },
    'Mathieu': { VoiceId: 'Mathieu', LanguageCode: 'fr-FR', Engine: 'neural' },
    'Carla': { VoiceId: 'Carla', LanguageCode: 'it-IT', Engine: 'neural' },
    'Giorgio': { VoiceId: 'Giorgio', LanguageCode: 'it-IT', Engine: 'neural' },
    'Marlene': { VoiceId: 'Marlene', LanguageCode: 'de-DE', Engine: 'neural' },
    'Hans': { VoiceId: 'Hans', LanguageCode: 'de-DE', Engine: 'neural' },
    'Conchita': { VoiceId: 'Conchita', LanguageCode: 'es-ES', Engine: 'neural' },
    'Enrique': { VoiceId: 'Enrique', LanguageCode: 'es-ES', Engine: 'neural' },
    'Vitoria': { VoiceId: 'Vitoria', LanguageCode: 'pt-BR', Engine: 'neural' },
    'Ricardo': { VoiceId: 'Ricardo', LanguageCode: 'pt-BR', Engine: 'neural' },
  };
  
  const voice = voiceMap[voiceConfig?.voiceId || 'Joanna'] || voiceMap['Joanna'];
  
  const command = new SynthesizeSpeechCommand({
    Text: text,
    OutputFormat: 'mp3',
    VoiceId: voice.VoiceId as any,
    LanguageCode: voice.LanguageCode as any,
    Engine: voice.Engine as any
  });

  const response = await client.send(command);
  const audioStream = response.AudioStream;
  
  if (audioStream) {
    const chunks: Uint8Array[] = [];
    for await (const chunk of audioStream as any) {
      chunks.push(chunk);
    }
    const blob = new Blob(chunks, { type: 'audio/mp3' });
    const reader = new FileReader();
    return new Promise((resolve, reject) => {
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  
  throw new Error('No audio returned from Polly');
};
