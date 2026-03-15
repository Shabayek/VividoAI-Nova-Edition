import { BedrockRuntimeClient, InvokeModelCommand, InvokeModelWithResponseStreamCommand } from "@aws-sdk/client-bedrock-runtime";
import { RekognitionClient, DetectLabelsCommand } from "@aws-sdk/client-rekognition";
import { VisualStateSignature, Scene, GlobalActor } from "../types";

// AWS credentials - sourced from env or managed credentials
let dynamicAwsRegion: string = localStorage.getItem('vivido_aws_region') || process.env.AWS_REGION || 'us-east-1';
let dynamicAwsAccessKeyId: string | null = localStorage.getItem('vivido_aws_access_key_id') || null;
let dynamicAwsSecretAccessKey: string | null = localStorage.getItem('vivido_aws_secret_access_key') || null;
let dynamicS3Bucket: string | null = localStorage.getItem('vivido_s3_bucket') || null;

export const setAwsCredentials = (region: string, accessKeyId: string, secretAccessKey: string, s3Bucket?: string) => {
  dynamicAwsRegion = region;
  dynamicAwsAccessKeyId = accessKeyId;
  dynamicAwsSecretAccessKey = secretAccessKey;
  if (s3Bucket) dynamicS3Bucket = s3Bucket;
  
  localStorage.setItem('vivido_aws_region', region);
  localStorage.setItem('vivido_aws_access_key_id', accessKeyId);
  localStorage.setItem('vivido_aws_secret_access_key', secretAccessKey);
  if (s3Bucket) localStorage.setItem('vivido_s3_bucket', s3Bucket);
};

export const getAwsConfig = () => ({
  region: dynamicAwsRegion,
  credentials: dynamicAwsAccessKeyId && dynamicAwsSecretAccessKey ? {
    accessKeyId: dynamicAwsAccessKeyId,
    secretAccessKey: dynamicAwsSecretAccessKey
  } : undefined,
  s3Bucket: dynamicS3Bucket
});

const createBedrockClient = () => {
  const config = getAwsConfig();
  
  if (!config.credentials) {
    throw new Error("AWS credentials not configured. Please set your AWS Access Key ID and Secret Access Key in the API settings.");
  }
  
  return new BedrockRuntimeClient({ 
    region: config.region, 
    credentials: config.credentials 
  });
};

const createRekognitionClient = () => {
  const config = getAwsConfig();
  if (!config.credentials) {
    throw new Error("AWS credentials not configured. Please set your AWS credentials in the control panel.");
  }
  return new RekognitionClient({ region: config.region, credentials: config.credentials });
};

// Model names for different tasks
// NOTE: newer "Nova 2" variants support multimodal outputs. We keep the
// original lite/text model for plain text tasks but switch to Omni early for
// anything involving images, and to Sonic for text-to-speech. These IDs may
// need to be updated depending on what is available in your Bedrock region.
// You can override these via localStorage: vivido_nova_omni_model, vivido_nova_sonic_model
const getNovaModels = () => {
  return {
    MICRO: localStorage.getItem('vivido_nova_micro_model') || 'us.amazon.nova-micro-v1:0',
    LITE: localStorage.getItem('vivido_nova_lite_model') || 'us.amazon.nova-lite-v1:0',
    PRO: localStorage.getItem('vivido_nova_pro_model') || 'us.amazon.nova-pro-v1:0',
    SONIC: localStorage.getItem('vivido_nova_sonic_model') || 'amazon.nova-2-sonic-v1:0',
    CANVAS: localStorage.getItem('vivido_nova_canvas_model') || 'amazon.nova-canvas-v1:0',
    REEL: localStorage.getItem('vivido_nova_reel_model') || 'amazon.nova-reel-v1:0',
    // Legacy aliases for backward compatibility
    TEXT: localStorage.getItem('vivido_nova_lite_model') || 'us.amazon.nova-lite-v1:0',
    OMNI: localStorage.getItem('vivido_nova_pro_model') || 'us.amazon.nova-pro-v1:0',
    EMBEDDING: 'amazon.nova-embed-text-v1:0',
  };
};

const SAFETY_DIRECTIVE = "STRICT PROHIBITION: Do not generate, describe, or translate any content involving nudity, adultery, or extreme/gratuitous violence. Ensure all output adheres to family-friendly cinematic standards.";

/**
 * Enhanced retry logic with clear error messages
 */
async function withRetry<T>(fn: () => Promise<T>, retries = 3, delay = 1000): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    const statusCode = error.$metadata?.httpStatusCode || error.code || 0;
    const message = (error.message || "").toString();
    
    // Clear and helpful messages for common API errors
    if (statusCode === 404 || message.includes('404') || message.toLowerCase().includes('not found')) {
      throw new Error(`Model not available in region ${dynamicAwsRegion}. Try us-east-1 or check AWS Console for available models.`);
    }
    if (statusCode === 403 || message.includes('403') || message.toLowerCase().includes('permission') || message.toLowerCase().includes('access denied')) {
      throw new Error(`Access Denied: Your IAM user lacks Bedrock permissions. Add 'bedrock:InvokeModel' policy in AWS IAM Console.`);
    }
    if (statusCode === 401 || message.includes('401') || message.toLowerCase().includes('unauthorized') || message.toLowerCase().includes('invalid credentials')) {
      throw new Error(`Invalid AWS credentials. Verify your Access Key ID and Secret Access Key are correct.`);
    }
    if (statusCode === 429 || message.includes('429') || message.toLowerCase().includes('quota') || message.toLowerCase().includes('throttl')) {
      throw new Error("Rate limit exceeded. Wait a moment or request quota increase in AWS Service Quotas.");
    }

    const isTransient = statusCode === 500 || statusCode === 503 || message.includes('INTERNAL') || message.includes('overloaded');
    if (retries > 0 && isTransient) {
      console.warn(`[NovaService] Transient error ${statusCode}. Retrying in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return withRetry(fn, retries - 1, delay * 2);
    }
    
    throw new Error(message || "An unexpected API error occurred.");
  }
}

/**
 * Invoke a model via Bedrock using Nova format
 */
async function invokeModel(modelId: string, prompt: string, maxTokens: number = 1024, imageBase64?: string, imageFormat?: string): Promise<string> {
  const client = createBedrockClient();
  
  return withRetry(async () => {
    const content: any[] = [{ text: prompt }];
    
    if (imageBase64 && imageFormat) {
      content.push({
        image: {
          format: imageFormat,
          source: { bytes: imageBase64 }
        }
      });
    }
    
    const command = new InvokeModelCommand({
      modelId,
      body: JSON.stringify({
        messages: [
          {
            role: "user",
            content: content
          }
        ],
        inferenceConfig: {
          maxTokens: maxTokens,
          temperature: 0.7,
          topP: 0.9
        }
      }),
    });

    const response = await client.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    
    if (responseBody.output && responseBody.output.message && responseBody.output.message.content) {
      for (const part of responseBody.output.message.content) {
        if (part.text) {
          return part.text;
        }
        if (part.image && part.image.source && part.image.source.bytes) {
          return part.image.source.bytes;
        }
        if (part.audio && part.audio.source && part.audio.source.bytes) {
          return part.audio.source.bytes;
        }
      }
      const textContent = responseBody.output.message.content.find((c: any) => c.text);
      return textContent?.text || '';
    }
    return responseBody.content || responseBody.text || '';
  });
}

/**
 * Invoke model expecting JSON response
 */
async function invokeModelJson<T>(modelId: string, prompt: string, maxTokens: number = 1024, imageBase64?: string, imageFormat?: string): Promise<T> {
  const responseText = await invokeModel(modelId, prompt, maxTokens, imageBase64, imageFormat);
  try {
    return JSON.parse(responseText);
  } catch (e) {
    // Try to extract JSON from response if it's wrapped in text
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    throw new Error(`Failed to parse JSON response: ${responseText}`);
  }
}

async function invokeModelCanvas(requestBody: any): Promise<string> {
  const client = createBedrockClient();
  return withRetry(async () => {
    const command = new InvokeModelCommand({
      modelId: getNovaModels().CANVAS,
      body: JSON.stringify(requestBody),
    });
    const response = await client.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    if (responseBody.images?.[0]) {
      return `data:image/png;base64,${responseBody.images[0]}`;
    }
    throw new Error("No images returned from Nova Canvas");
  });
}

export const brainstormScene = async (instruction: string, context?: string): Promise<string> => {
  const prompt = `Generate an evocative cinematic scene description. Request: "${instruction}" Context: "${context || ''}". ${SAFETY_DIRECTIVE}`;
  return withRetry(async () => {
    const response = await invokeModel(getNovaModels().LITE, prompt, 1024);
    return response.trim() || "A new scene begins in silence...";
  });
};

export const generateStoryArc = async (concept: string, previousContext?: string): Promise<{ scenes: { text: string; pageTitle: string; sectionTitle?: string; }[]; }> => {
  const prompt = `Expand into a 5-page cinematic arc as a JSON object. Concept: "${concept}" Context: "${previousContext || ''}". 
  Output must be valid JSON with this exact structure:
  {
    "scenes": [
      { "text": "...", "pageTitle": "...", "sectionTitle": "..." },
      ...
    ]
  }
  ${SAFETY_DIRECTIVE}`;
  
  return withRetry(async () => {
    const result = await invokeModelJson<{ scenes: Array<{ text: string; pageTitle: string; sectionTitle?: string }> }>(getNovaModels().LITE, prompt, 2048);
    return result;
  });
};

export const translateText = async (text: string, targetLangName: string): Promise<string> => {
  const prompt = `Translate this text into ${targetLangName}: "${text}". Output only the translation, nothing else. ${SAFETY_DIRECTIVE}`;
  return withRetry(async () => {
    const response = await invokeModel(getNovaModels().TEXT, prompt, 512);
    return response.trim() || text;
  });
};

export const translateSceneContent = async (
  text: string,
  targetLangName: string,
  pageTitle?: string,
  sectionTitle?: string
): Promise<{ text: string; pageTitle?: string; sectionTitle?: string }> => {
  const prompt = `Translate to ${targetLangName} and return as JSON. Text: "${text}" Title: "${pageTitle || ''}" Section: "${sectionTitle || ''}".
  Output must be valid JSON:
  { "text": "...", "pageTitle": "...", "sectionTitle": "..." }
  ${SAFETY_DIRECTIVE}`;
  
  return withRetry(async () => {
    const result = await invokeModelJson<{ text: string; pageTitle?: string; sectionTitle?: string }>(getNovaModels().TEXT, prompt, 1024);
    return result;
  });
};

export const analyzeScene = async (
  text: string,
  previousSignature?: VisualStateSignature,
  styleOverride?: string,
  actorReference?: string
): Promise<VisualStateSignature> => {
  // Extract ONLY the absolute core character identities from previous scene
  let characterContext = '';
  if (previousSignature?.characterDescription) {
    // Keep ONLY: count, genders, ages - strip everything else
    const coreOnly = previousSignature.characterDescription
      .replace(/\b(hair|eyes|wearing|dressed|clothing|shirt|pants|dress|jacket|shoes|tall|short|slim|heavy|build|standing|sitting|walking|running|holding|looking|smiling|talking|facing|turned|positioned|arranged)\b[^;,]*/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    
    characterContext = `CRITICAL: Same people as before. Keep ONLY count and genders from: "${coreOnly}". Everything else (appearance, poses, positions) must be NEW and different.\n`;
  }
  
  const actorContext = actorReference 
    ? `CRITICAL: Base the main character's appearance on this detailed description: ${actorReference}. This character must appear consistently with these exact features.`
    : '';
  
  // Pre-analyze text for explicit character counts and genders
  const numberWords: Record<string, number> = {
    'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10
  };
  
  let explicitCount = '';
  const lowerText = text.toLowerCase();
  
  // Check for family keywords
  if (lowerText.includes('family') && !lowerText.match(/\d+/)) {
    explicitCount = `CRITICAL: Family = 4 people (father, mother, son, daughter). `;
  }
  
  // Check for explicit counts
  for (const [word, num] of Object.entries(numberWords)) {
    if (lowerText.includes(`${word} people`) || lowerText.includes(`${word} person`) || 
        lowerText.includes(`${word} friends`) || lowerText.includes(`${word} members`)) {
      explicitCount = `CRITICAL: Exactly ${num} people. `;
      break;
    }
  }
  
  // Check for digit counts
  const digitMatch = text.match(/(\d+)\s+(people|persons?|friends?|members?)/i);
  if (digitMatch) {
    const count = parseInt(digitMatch[1]);
    explicitCount = `CRITICAL: Exactly ${count} people. `;
  }
  
  const prompt = `Analyze scene and return JSON.

${explicitCount}${characterContext}

Text: "${text}"

Rules:
1. Count people EXACTLY as specified
2. Describe ONLY: count, genders, ages (e.g., "4: male-40s, female-38, boy-10, girl-8")
3. NO descriptions of: hair, clothes, poses, actions, positions
4. Keep it under 50 characters

${actorContext}

JSON format:
{
  "characterDescription": "count: gender-age, gender-age, ...",
  "environment": "brief location",
  "artStyle": "${styleOverride || 'Pixar 3D'}",
  "lighting": "brief lighting",
  "currentMood": "brief mood"
}

${SAFETY_DIRECTIVE}`;
  
  return withRetry(async () => {
    const result = await invokeModelJson<VisualStateSignature>(getNovaModels().TEXT, prompt, 1024);
    // FORCE the exact style requested
    result.artStyle = styleOverride || 'Pixar 3D';
    return result;
  });
};

export const analyzeActorImage = async (imageBase64: string, actorName: string): Promise<string> => {
  try {
    const prompt = `Describe this person's physical appearance in extreme detail for character consistency in artwork. Include: gender, approximate age, ethnicity, face shape, eye color and shape, nose shape, mouth and lips, hair color and style, skin tone, distinctive features (scars, marks, facial hair, etc.), build/body type. Be very specific and detailed. This description will be used to maintain this exact character's appearance across multiple scenes.`;
    
    let imageFormat = 'png';
    if (imageBase64.startsWith('/9j/')) imageFormat = 'jpeg';
    else if (imageBase64.startsWith('iVBORw0KGgo')) imageFormat = 'png';
    
    return withRetry(async () => {
      const response = await invokeModel(getNovaModels().OMNI, prompt, 512, imageBase64, imageFormat);
      return `${actorName}: ${response.trim()}`;
    });
  } catch (error: any) {
    console.error("[NovaService] Actor analysis failed:", error);
    return `${actorName}: main character`;
  }
};

export const analyzeImageForScene = async (imageBase64: string): Promise<string> => {
  try {
    console.log("[NovaService] Starting image analysis with Nova Omni...");
    
    const prompt = `Analyze this image and describe it as a cinematic, narrative scene. 
    
Guidelines:
- Focus on the mood, atmosphere, lighting, and composition
- Identify key elements (people, objects, locations, weather, time of day)
- Describe it in 2-3 sentences as if it's a scene from a movie or story
- Be poetic and engaging while grounded in what you observe
- Make it suitable for a visual storytelling application

Create a vivid scene description that could inspire artwork or animation.`;

    // Determine image format from base64 prefix
    let imageFormat = 'png'; // default
    if (imageBase64.startsWith('/9j/')) imageFormat = 'jpeg';
    else if (imageBase64.startsWith('iVBORw0KGgo')) imageFormat = 'png';
    else if (imageBase64.startsWith('R0lGOD')) imageFormat = 'gif';
    
    console.log(`[NovaService] Using Nova Omni with ${imageFormat} image for scene analysis`);
    
    return withRetry(async () => {
      const response = await invokeModel(getNovaModels().OMNI, prompt, 512, imageBase64, imageFormat);
      console.log("[NovaService] Scene analysis complete.");
      return response.trim() || "A mysterious scene unfolds with cinematic depth.";
    });
    
  } catch (error: any) {
    console.error("[NovaService] Image analysis failed:", error);
    // Graceful fallback: return a generic creative prompt
    throw new Error(`Image analysis failed: Check AWS credentials and permissions. ${error.message}`);
  }
};

export const detectFacesWithRekognition = async (
  imageBase64: string
): Promise<{ boundingBox: { x: number; y: number; width: number; height: number }; suggestedName: string }[]> => {
  try {
    const rekognitionClient = createRekognitionClient();
    const imageBytes = Uint8Array.from(atob(imageBase64), c => c.charCodeAt(0));
    
    const command = new DetectLabelsCommand({
      Image: { Bytes: imageBytes },
      MaxLabels: 10,
      MinConfidence: 70
    });
    
    const response = await rekognitionClient.send(command);
    
    // Rekognition DetectLabels doesn't return face bounding boxes
    // We need to use DetectFaces instead
    const { DetectFacesCommand } = await import('@aws-sdk/client-rekognition');
    const facesCommand = new DetectFacesCommand({
      Image: { Bytes: imageBytes },
      Attributes: ['ALL']
    });
    
    const facesResponse = await rekognitionClient.send(facesCommand);
    
    if (!facesResponse.FaceDetails || facesResponse.FaceDetails.length === 0) {
      return [];
    }
    
    return facesResponse.FaceDetails.map((face, index) => {
      const box = face.BoundingBox;
      return {
        boundingBox: {
          x: box?.Left || 0,
          y: box?.Top || 0,
          width: box?.Width || 0.2,
          height: box?.Height || 0.2
        },
        suggestedName: `Actor ${index + 1}`
      };
    });
  } catch (error: any) {
    console.error("[Rekognition] Face detection failed:", error);
    throw new Error(`Face detection failed: ${error.message}`);
  }
};

export const generateSceneImage = async (
  text: string,
  signature: VisualStateSignature,
  quality: 'standard' | 'high' = 'standard',
  pageActorBase64?: string | null,
  globalActors?: GlobalActor[]
): Promise<string> => {
  try {
    const client = createBedrockClient();
    
    // Build actor reference string from global actors
    let actorContext = '';
    if (globalActors && globalActors.length > 0) {
      const actorDescriptions = globalActors.map(a => `${a.name}: ${a.description}`).join('; ');
      actorContext = `CRITICAL CHARACTER CONSISTENCY: Use these exact character appearances: ${actorDescriptions}. `;
    }
    
    // Extract character count
    const countMatch = signature.characterDescription.match(/^(\d+):/i);
    const characterCount = countMatch ? countMatch[1] : null;
    
    // Map style names to explicit visual descriptions
    const styleDescriptions: Record<string, string> = {
      'Pixar 3D': 'Pixar-style 3D CGI animation with rounded shapes, vibrant colors, soft lighting, cartoon proportions',
      'Cinematic Realism': 'photorealistic cinematic photography, film grain, natural lighting, realistic human proportions and textures',
      'Studio Ghibli': 'Studio Ghibli anime style, hand-drawn animation aesthetic, soft watercolor backgrounds, expressive characters',
      'Cyberpunk Neon': 'cyberpunk aesthetic with neon lights, dark urban environment, futuristic tech, purple and cyan color palette',
      'Watercolor Dream': 'soft watercolor painting style, flowing colors, dreamy atmosphere, artistic brush strokes, pastel tones',
      'Noir Film': 'film noir black and white, high contrast shadows, dramatic lighting, 1940s aesthetic, moody atmosphere',
      'Vintage 1950s': 'vintage 1950s photography style, retro colors, period-accurate clothing and setting, nostalgic feel',
      'Oil Painting': 'classical oil painting style, visible brush strokes, rich colors, artistic composition, painterly texture',
      'Comic Book': 'comic book illustration style, bold outlines, halftone dots, dynamic action lines, vibrant pop art colors',
      'Abstract Expressionism': 'abstract expressionist art style, bold colors, loose forms, emotional brushwork, non-literal interpretation'
    };
    
    const styleDesc = styleDescriptions[signature.artStyle] || signature.artStyle;
    
    // EXTREME variety in poses - NO standing/sitting in rows
    const dynamicPoses = [
      'characters in dynamic action poses - jumping, reaching, turning, gesturing wildly',
      'characters at dramatically different heights - some crouching low, others standing tall, one elevated',
      'characters in motion - running, walking in different directions, mid-stride',
      'characters engaged in activities - one climbing, one bending, one stretching, one leaning',
      'characters with varied body angles - some facing away, some in profile, some at 3/4 angle',
      'characters in asymmetric arrangement - scattered across depth, not in a line',
      'characters interacting with environment - leaning on objects, sitting on different surfaces, standing at various levels',
      'characters in candid natural moments - one looking up, one looking down, varied head tilts',
      'characters with extreme perspective - some very close, some far, creating depth',
      'characters in unconventional positions - one kneeling, one on tiptoes, one bent over, one arms raised'
    ];
    
    const cameraWork = [
      'extreme low angle shot looking up from ground level',
      'high overhead bird\'s eye view looking straight down',
      'dramatic dutch angle with 30-degree tilt',
      'intimate over-the-shoulder perspective',
      'wide cinematic establishing shot',
      'extreme close-up focusing on upper bodies and faces',
      'worm\'s eye view from below',
      'three-quarter angle from side',
      'profile side view showing depth',
      'aerial diagonal angle'
    ];
    
    const compositions = [
      'rule of thirds with subjects off-center',
      'diagonal composition with subjects along diagonal line',
      'triangular composition with subjects forming triangle',
      'asymmetric composition with negative space',
      'layered depth with foreground, midground, background subjects',
      'circular composition with subjects arranged in arc',
      'leading lines drawing eye through scene',
      'frame within frame composition',
      'golden ratio spiral composition',
      'symmetrical centered composition'
    ];
    
    // Random selections
    const pose = dynamicPoses[Math.floor(Math.random() * dynamicPoses.length)];
    const camera = cameraWork[Math.floor(Math.random() * cameraWork.length)];
    const comp = compositions[Math.floor(Math.random() * compositions.length)];
    
    // Variation seed
    const seed = Date.now() % 999999;
    
    // Build prompt with EXTREME emphasis on style and variety
    const prompt = `[${seed}] STYLE: ${styleDesc}

${actorContext}${characterCount ? `EXACTLY ${characterCount} people. ` : ''}${signature.characterDescription}

Scene: ${text}

MANDATORY:
- Camera: ${camera}
- Composition: ${comp}
- Poses: ${pose}
- Lighting: ${signature.lighting}
- Mood: ${signature.currentMood}

CRITICAL: Use ${signature.artStyle} visual style. NO standing in a row. NO sitting in a row. Create dynamic varied poses and positions.`.substring(0, 900);

    const command = new InvokeModelCommand({
      modelId: 'amazon.nova-canvas-v1:0',
      body: JSON.stringify({
        taskType: "TEXT_IMAGE",
        textToImageParams: { text: prompt },
        imageGenerationConfig: {
          width: 1280,
          height: 720,
          quality: quality === 'high' ? 'premium' : 'standard',
          numberOfImages: 1
        }
      })
    });

    const response = await client.send(command);
    const body = JSON.parse(new TextDecoder().decode(response.body));

    if (body.images?.[0]) {
      return `data:image/png;base64,${body.images[0]}`;
    }
  } catch (err: any) {
    console.error("[NovaService] Canvas failed:", err.message);
    throw err; // Re-throw the error instead of falling back to SVG
  }

  // This code should never be reached, but keep as safety fallback
  throw new Error("Image generation failed: No image returned from Nova Canvas");
};

export const generateSceneAudio = async (
  text: string,
  _mood: string,
  customVoiceBase64?: string | null,
  languageCode?: string,
  audioService: 'polly' | 'sonic' = 'polly'
): Promise<string> => {
  try {
    // Use Nova Sonic if selected
    if (audioService === 'sonic') {
      console.log("[NovaService] Using Amazon Nova Sonic for TTS");
      const { generateSpeechFromText } = await import('./novaSonicService');
      const sonicVoiceMap: Record<string, string> = {
        'en': 'Matthew',
        'en-joanna': 'Joanna',
        'en-ruth': 'Amy',
        'en-stephen': 'Brian',
        'es': 'Conchita',
        'fr': 'Celine',
        'de': 'Marlene',
        'it': 'Carla',
        'pt': 'Vitoria',
        'hi': 'Aditi',
      };
      const voiceId = sonicVoiceMap[languageCode || 'en'] || 'Joanna';
      const audioBase64 = await generateSpeechFromText(text, { voiceId });
      return audioBase64;
    }
    
    // Default to Polly
    console.log("[NovaService] Using Amazon Polly for TTS");
    const { PollyClient, SynthesizeSpeechCommand } = await import('@aws-sdk/client-polly');
    
    const config = getAwsConfig();
    const client = new PollyClient({ region: config.region, credentials: config.credentials });
    
    const voiceMap: Record<string, { VoiceId: string; LanguageCode: string; Engine: 'neural' | 'standard' }> = {
      'en': { VoiceId: 'Matthew', LanguageCode: 'en-US', Engine: 'neural' },
      'en-joanna': { VoiceId: 'Joanna', LanguageCode: 'en-US', Engine: 'neural' },
      'en-ruth': { VoiceId: 'Ruth', LanguageCode: 'en-US', Engine: 'neural' },
      'en-stephen': { VoiceId: 'Stephen', LanguageCode: 'en-US', Engine: 'neural' },
      'es': { VoiceId: 'Lucia', LanguageCode: 'es-ES', Engine: 'neural' },
      'fr': { VoiceId: 'Lea', LanguageCode: 'fr-FR', Engine: 'standard' },
      'de': { VoiceId: 'Vicki', LanguageCode: 'de-DE', Engine: 'neural' },
      'it': { VoiceId: 'Bianca', LanguageCode: 'it-IT', Engine: 'neural' },
      'pt': { VoiceId: 'Camila', LanguageCode: 'pt-BR', Engine: 'neural' },
      'ar': { VoiceId: 'Zeina', LanguageCode: 'arb', Engine: 'standard' },
      'ja': { VoiceId: 'Mizuki', LanguageCode: 'ja-JP', Engine: 'standard' },
      'zh': { VoiceId: 'Zhiyu', LanguageCode: 'cmn-CN', Engine: 'standard' },
      'hi': { VoiceId: 'Aditi', LanguageCode: 'hi-IN', Engine: 'standard' },
    };
    
    const voice = voiceMap[languageCode || 'en'] || voiceMap['en'];
    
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

    throw new Error("No audio returned");
  } catch (err: any) {
    console.warn("[NovaService] Audio generation failed (network issue), continuing without audio:", err.message);
    return "";
  }
};

export const chatWithContext = async (query: string, history: Scene[]): Promise<string> => {
  const context = history.map((s, i) => `Scene ${i + 1}: ${s.originalText}`).join('\n');
  const prompt = `${context}\n\nUser Question: ${query}`;
  
  return withRetry(async () => {
    const response = await invokeModel(getNovaModels().TEXT, prompt, 1024);
    return response || "I'm sorry, I don't have an answer for that.";
  });
};

export const generateYouTubeMetadata = async (
  storyTitle: string,
  scenes: Scene[],
  targetLanguageName: string
): Promise<string> => {
  const context = scenes.map(s => s.originalText).join(' ');
  const prompt = `Create a YouTube SEO kit (Title, Description, Keywords, Hashtags) for "${storyTitle}" in ${targetLanguageName}. Content summary: ${context}. ${SAFETY_DIRECTIVE}`;
  
  return withRetry(async () => {
    const response = await invokeModel(getNovaModels().TEXT, prompt, 1024);
    return response || "Metadata generation failed.";
  });
};

export const generateVideoFromScene = async (imageBase64: string, prompt: string): Promise<string> => {
  const { BedrockRuntimeClient, StartAsyncInvokeCommand, GetAsyncInvokeCommand } = await import('@aws-sdk/client-bedrock-runtime');
  const { S3Client, GetObjectCommand } = await import('@aws-sdk/client-s3');
  
  const config = getAwsConfig();
  if (!config.s3Bucket) {
    throw new Error('S3 bucket not configured. Please set it in API Key settings.');
  }
  
  const bedrockClient = new BedrockRuntimeClient({ region: config.region, credentials: config.credentials });
  const s3Client = new S3Client({ region: config.region, credentials: config.credentials });
  
  // Sanitize prompt for Nova Reel content filters
  // Remove potentially problematic words and simplify to motion description
  const sanitizedPrompt = prompt
    .replace(/\b(kill|death|die|blood|violence|weapon|gun|knife|fight|attack|hurt|pain|suffer|scream|cry|fear|terror|horror|nightmare|evil|demon|monster|zombie|ghost|dead|corpse|murder|assault|abuse|drug|alcohol|drunk|naked|nude|sex|sexual|intimate|romantic|kiss|embrace|hug)\b/gi, '')
    .replace(/[^a-zA-Z0-9\s,.!?-]/g, '') // Remove special characters
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
  
  // Create a simple, safe motion description
  const safePrompt = `Gentle camera movement. Subtle character motion and natural gestures. Peaceful scene with soft lighting. ${sanitizedPrompt}`.substring(0, 200);
  
  console.log('[NovaReel] Original prompt:', prompt.substring(0, 100));
  console.log('[NovaReel] Sanitized prompt:', safePrompt);
  
  // Resize image to 1280x720 and convert to JPEG (no transparency)
  const resizedBase64 = await new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d')!;
      // Fill with white background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 1280, 720);
      ctx.drawImage(img, 0, 0, 1280, 720);
      // Convert to JPEG (no alpha channel)
      resolve(canvas.toDataURL('image/jpeg', 1.0).split(',')[1]);
    };
    img.onerror = reject;
    img.src = imageBase64.startsWith('data:') ? imageBase64 : `data:image/png;base64,${imageBase64}`;
  });
  
  // Start async video generation
  const outputPrefix = `vivido/output/${Date.now()}`;
  const startCommand = new StartAsyncInvokeCommand({
    modelId: 'amazon.nova-reel-v1:0',
    modelInput: {
      taskType: 'TEXT_VIDEO',
      textToVideoParams: {
        text: safePrompt,
        images: [{ format: 'jpeg', source: { bytes: resizedBase64 } }]
      },
      videoGenerationConfig: { durationSeconds: 6, fps: 24, dimension: '1280x720' }
    },
    outputDataConfig: { s3OutputDataConfig: { s3Uri: `s3://${config.s3Bucket}/${outputPrefix}/` } }
  });
  
  const startResponse = await bedrockClient.send(startCommand);
  const invocationArn = startResponse.invocationArn!;
  
  // Poll for completion
  while (true) {
    const getCommand = new GetAsyncInvokeCommand({ invocationArn });
    const getResponse = await bedrockClient.send(getCommand);
    
    if (getResponse.status === 'Completed') {
      // Get output location from response
      const outputUri = getResponse.outputDataConfig?.s3OutputDataConfig?.s3Uri;
      if (!outputUri) throw new Error('No output URI in response');
      
      // Extract bucket and key from s3://bucket/key format
      const match = outputUri.match(/s3:\/\/([^\/]+)\/(.+)/);
      if (!match) throw new Error('Invalid S3 URI format');
      const [, bucket, keyPrefix] = match;
      
      // Nova Reel outputs to {prefix}/output.mp4
      const videoKey = keyPrefix.endsWith('/') ? `${keyPrefix}output.mp4` : `${keyPrefix}/output.mp4`;
      
      // Download video from S3 using SDK (avoids CORS issues)
      const videoResponse = await s3Client.send(new GetObjectCommand({ Bucket: bucket, Key: videoKey }));
      const videoBytes = await videoResponse.Body!.transformToByteArray();
      
      // Convert to base64 - handle large files properly
      let binary = '';
      const len = videoBytes.byteLength;
      for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(videoBytes[i]);
      }
      const base64 = btoa(binary);
      return `data:video/mp4;base64,${base64}`;
    } else if (getResponse.status === 'Failed') {
      throw new Error(getResponse.failureMessage || 'Video generation failed');
    }
    
    await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5 seconds
  }
};

// Dummy export for compatibility
export const getDynamicApiKey = () => {
  return dynamicAwsAccessKeyId || "not-set";
};

export const setDynamicApiKey = (key: string | null) => {
  // No-op for compatibility with existing code
  console.warn("[NovaService] setDynamicApiKey called - use setAwsCredentials instead");
};
