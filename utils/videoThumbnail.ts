/**
 * Extract a thumbnail from a video blob
 */
export async function extractThumbnailFromVideo(
  videoBlob: Blob,
  seekTime: number = 0.5
): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const video = document.createElement('video');
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        resolve(null);
        return;
      }

      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      
      const url = URL.createObjectURL(videoBlob);
      video.src = url;

      video.addEventListener('loadedmetadata', () => {
        video.currentTime = Math.min(seekTime, video.duration);
      });

      video.addEventListener('seeked', () => {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const base64 = canvas.toDataURL('image/png').split(',')[1];
        
        URL.revokeObjectURL(url);
        video.remove();
        canvas.remove();
        
        resolve(base64);
      });

      video.addEventListener('error', () => {
        URL.revokeObjectURL(url);
        video.remove();
        canvas.remove();
        resolve(null);
      });
    } catch (error) {
      console.error('Error extracting thumbnail:', error);
      resolve(null);
    }
  });
}
