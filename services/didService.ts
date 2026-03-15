/**
 * D-ID API Service for video animation
 * Converts static images + audio into animated videos
 */

const D_ID_API_KEY = () => localStorage.getItem('vivido_did_api_key') || '';
const D_ID_API_URL = 'https://api.d-id.com/talks';

interface DIDVideoRequest {
  source_url?: string;
  source_base64?: string;
  script: {
    type: 'text' | 'audio';
    input?: string;
    audio_url?: string;
    audio_base64?: string;
  };
  config?: {
    fluent: boolean;
    pad_audio: number;
    driver_expressions?: {
      expressions: Array<{
        start_frame: number;
        end_frame: number;
        value: number;
      }>;
    };
  };
}

interface DIDVideoResponse {
  id: string;
  status: 'created' | 'processing' | 'done' | 'error';
  result_url?: string;
  created_at: string;
  updated_at: string;
}

/**
 * Create an animated video from an image and audio
 */
export async function createAnimatedVideo(
  imageBase64: string,
  audioBase64: string,
  options?: {
    fluent?: boolean;
    padAudio?: number;
  }
): Promise<string> {
  const apiKey = D_ID_API_KEY();
  if (!apiKey) {
    throw new Error('D-ID API key not configured. Please add it in the API Key Configuration.');
  }

  const payload: DIDVideoRequest = {
    source_base64: imageBase64,
    script: {
      type: 'audio',
      audio_base64: audioBase64,
    },
    config: {
      fluent: options?.fluent ?? true,
      pad_audio: options?.padAudio ?? 0,
    },
  };

  try {
    console.log('Creating D-ID video with payload:', { imageSize: imageBase64.length, audioSize: audioBase64.length });
    
    const response = await fetch(D_ID_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    console.log('D-ID API response status:', response.status);
    
    if (!response.ok) {
      let errorMessage = response.statusText;
      try {
        const error = await response.json();
        errorMessage = error.message || error.error || response.statusText;
      } catch (e) {
        const text = await response.text();
        errorMessage = text || response.statusText;
      }
      throw new Error(`D-ID API error (${response.status}): ${errorMessage}`);
    }

    const data: DIDVideoResponse = await response.json();
    console.log('D-ID video created with ID:', data.id);
    return data.id;
  } catch (error: any) {
    console.error('Failed to create D-ID video:', error);
    if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
      throw new Error('Network error: Unable to reach D-ID API. This may be a CORS issue. Please check your D-ID API key and try again.');
    }
    throw error;
  }
}

/**
 * Poll for video generation status
 */
export async function getVideoStatus(videoId: string): Promise<DIDVideoResponse> {
  const apiKey = D_ID_API_KEY();
  if (!apiKey) {
    throw new Error('D-ID API key not configured.');
  }

  try {
    const response = await fetch(`${D_ID_API_URL}/${videoId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
      },
    });

    if (!response.ok) {
      let errorMessage = response.statusText;
      try {
        const error = await response.json();
        errorMessage = error.message || error.error || response.statusText;
      } catch (e) {
        const text = await response.text();
        errorMessage = text || response.statusText;
      }
      throw new Error(`Failed to get video status (${response.status}): ${errorMessage}`);
    }

    return await response.json();
  } catch (error: any) {
    console.error('Failed to get D-ID video status:', error);
    if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
      throw new Error('Network error: Unable to reach D-ID API.');
    }
    throw error;
  }
}

/**
 * Wait for video to be ready and return the result URL
 */
export async function waitForVideoCompletion(
  videoId: string,
  maxWaitTime: number = 300000, // 5 minutes
  pollInterval: number = 2000 // 2 seconds
): Promise<string> {
  const startTime = Date.now();

  while (Date.now() - startTime < maxWaitTime) {
    try {
      const status = await getVideoStatus(videoId);

      if (status.status === 'done') {
        if (!status.result_url) {
          throw new Error('Video completed but no result URL provided');
        }
        return status.result_url;
      }

      if (status.status === 'error') {
        throw new Error('D-ID video generation failed');
      }

      // Still processing, wait before polling again
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    } catch (error) {
      console.error('Error polling video status:', error);
      throw error;
    }
  }

  throw new Error('Video generation timeout - exceeded maximum wait time');
}

/**
 * Create animated video and wait for completion
 */
export async function generateAnimatedVideo(
  imageBase64: string,
  audioBase64: string,
  onProgress?: (status: string) => void
): Promise<string> {
  try {
    onProgress?.('Uploading to D-ID...');
    const videoId = await createAnimatedVideo(imageBase64, audioBase64);

    onProgress?.('Generating animation...');
    const resultUrl = await waitForVideoCompletion(videoId);

    onProgress?.('Animation complete!');
    return resultUrl;
  } catch (error) {
    console.error('Animation generation failed:', error);
    throw error;
  }
}

/**
 * Convert video URL to blob for local playback
 */
export async function fetchVideoBlob(videoUrl: string): Promise<Blob> {
  try {
    const response = await fetch(videoUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch video: ${response.statusText}`);
    }
    return await response.blob();
  } catch (error) {
    console.error('Failed to fetch video blob:', error);
    throw error;
  }
}
