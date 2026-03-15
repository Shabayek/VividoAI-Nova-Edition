
let activeContext: AudioContext | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let recordingDestination: MediaStreamAudioDestinationNode | null = null;
let manuallyStopped = false; // Track if audio was stopped explicitly

// MediaRecorder instance and related state for custom voice recording
// Fix: Declared mediaRecorder at the module level
let mediaRecorder: MediaRecorder | null = null;
let audioChunks: Blob[] = []; // Changed type to window.Blob for MediaRecorder data

function getContext() {
  if (!activeContext) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    activeContext = new AudioContextClass({ sampleRate: 24000 });
  }
  // Ensure context is running (it might be suspended by browser policy)
  if (activeContext.state === 'suspended') {
    activeContext.resume();
  }
  return activeContext;
}

export const enableRecordingMode = () => {
  const ctx = getContext();
  if (!recordingDestination) {
    recordingDestination = ctx.createMediaStreamDestination();
    // Create a silent audio source to initialize the stream with an audio track
    const silentBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate);
    const silentSource = ctx.createBufferSource();
    silentSource.buffer = silentBuffer;
    silentSource.connect(recordingDestination);
    silentSource.start();
  }
};

export const getRecordingAudioTrack = (): MediaStreamTrack | null => {
  if (recordingDestination && recordingDestination.stream.getAudioTracks().length > 0) {
    return recordingDestination.stream.getAudioTracks()[0];
  }
  return null;
};

export const disableRecordingMode = () => {
  recordingDestination = null;
};

function decode(base64: string) {
  // Clean the base64 string: remove whitespace, newlines, and invalid characters
  const cleanedBase64 = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  
  if (!cleanedBase64) {
    throw new Error('Invalid base64 string: empty after cleaning');
  }
  
  try {
    const binaryString = atob(cleanedBase64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  } catch (e) {
    throw new Error(`Failed to decode base64 audio: ${e instanceof Error ? e.message : 'Invalid format'}`);
  }
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

let activeAudioElement: HTMLAudioElement | null = null;
let audioElementSourceNode: MediaElementAudioSourceNode | null = null;

export const stopAudio = () => {
  // Stop Web Audio API source
  if (activeSource) {
    manuallyStopped = true;
    try {
      activeSource.stop();
    } catch (e) {
      // Source might have already stopped
    }
    activeSource = null;
  }
  // Stop HTML5 Audio element
  if (activeAudioElement) {
    activeAudioElement.pause();
    activeAudioElement.currentTime = 0;
    activeAudioElement = null;
  }
};

export const playAudio = async (base64Audio: string): Promise<boolean> => {
  stopAudio();
  manuallyStopped = false;
  
  return new Promise(async (resolve, reject) => {
    try {
      let audioData = base64Audio.trim();
      const hasDataPrefix = audioData.startsWith('data:');
      
      // Detect MP3 by checking magic bytes in base64: ID3 tag (SUQz) or MP3 frame sync (//)
      const isMp3Format = audioData.startsWith('SUQz') || audioData.startsWith('//') || audioData.startsWith('/+');
      
      console.log('[AudioUtils] Format detected:', isMp3Format ? 'MP3' : 'PCM');
      
      // Use HTML5 Audio for MP3
      if (isMp3Format || (hasDataPrefix && (audioData.includes('audio/mp3') || audioData.includes('audio/mpeg')))) {
        // Add data URI prefix if missing
        if (!hasDataPrefix) {
          audioData = `data:audio/mpeg;base64,${audioData}`;
        }
        
        const audio = new Audio(audioData);
        activeAudioElement = audio;
        
        if (recordingDestination) {
          const ctx = getContext();
          const source = ctx.createMediaElementSource(audio);
          audioElementSourceNode = source;
          source.connect(ctx.destination);
          source.connect(recordingDestination);
        }
        
        audio.onended = () => {
          if (activeAudioElement === audio) activeAudioElement = null;
          resolve(true);
        };
        audio.onerror = (e) => {
          console.error('[AudioUtils] Audio error:', e);
          if (activeAudioElement === audio) activeAudioElement = null;
          resolve(false);
        };
        
        await audio.play();
      } else {
        // PCM format
        const ctx = getContext();
        const cleanBase64 = audioData.replace(/^data:audio\/[^;]+;base64,/, '');
        const bytes = decode(cleanBase64);
        const audioBuffer = await decodeAudioData(bytes, ctx);
        
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        if (recordingDestination) source.connect(recordingDestination);
        
        activeSource = source;
        source.onended = () => {
          if (activeSource === source) activeSource = null;
          resolve(!manuallyStopped);
        };
        source.start(0);
      }
    } catch (e) {
      console.error("[AudioUtils] Error:", e);
      activeSource = null;
      activeAudioElement = null;
      resolve(false);
    }
  });
};


// --- Helpers for Live API Speech-to-Text ---

export function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Fix: Use standard Blob type for PCM audio
export function createPcmBlob(data: Float32Array): { data: string; mimeType: string } {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

// --- Custom Voice Recording/Upload Helpers ---

export const startMediaRecorder = async (): Promise<void> => {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    console.warn("MediaRecorder already recording.");
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
    audioChunks = [];

    mediaRecorder.ondataavailable = event => {
      audioChunks.push(event.data); // event.data is already a window.Blob
    };

    mediaRecorder.start();
    console.log("MediaRecorder started, state:", mediaRecorder.state);
  } catch (err) {
    console.error("Error starting MediaRecorder:", err);
    throw err;
  }
};

export const stopMediaRecorder = (): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (!mediaRecorder || mediaRecorder.state === 'inactive') {
      console.warn("MediaRecorder is not active.");
      reject("MediaRecorder not active.");
      return;
    }

    mediaRecorder.onstop = async () => {
      // Fix: audioChunks is now window.Blob[], compatible with new Blob() constructor
      const audioBlob = new window.Blob(audioChunks, { type: 'audio/webm' });
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      reader.onloadend = () => {
        if (reader.result) {
          const base64String = (reader.result as string).split(',')[1];
          resolve(base64String);
        } else {
          reject("Failed to convert audio Blob to Base64.");
        }
      };
      reader.onerror = reject;

      // Stop all tracks in the stream to release microphone
      if (mediaRecorder?.stream) {
        mediaRecorder.stream.getTracks().forEach(track => track.stop());
      }
      mediaRecorder = null;
      audioChunks = [];
    };

    // Fix: Type event as 'any' to access .error.name since MediaRecorderEventMap['error'] resolves to generic Event in some TS configs
    mediaRecorder.onerror = (event: any) => {
      console.error("MediaRecorder error:", event);
      // Access the name property from the error object within the event
      reject(event.error?.name || event.type || "Unknown MediaRecorder error");
      // Stop all tracks in the stream to release microphone
      if (mediaRecorder?.stream) {
        mediaRecorder.stream.getTracks().forEach(track => track.stop());
      }
      mediaRecorder = null;
      audioChunks = [];
    };

    mediaRecorder.stop();
    console.log("MediaRecorder stopped, state:", mediaRecorder.state);
  });
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = error => reject(error);
  });
};
