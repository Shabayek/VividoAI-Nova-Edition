import { useState, useRef, useCallback } from 'react';
import { generateAdaptiveSpeech } from '../services/novaSonicService';
import { playAudio } from '../utils/audioUtils';

export const useVoiceDirector = () => {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startListening = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      
      audioChunksRef.current = [];
      
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        
        reader.onloadend = async () => {
          const base64Audio = (reader.result as string).split(',')[1];
          
          // Send to Nova 2 Sonic for adaptive response
          setIsSpeaking(true);
          try {
            const responseAudio = await generateAdaptiveSpeech(
              base64Audio,
              "You are a creative director helping with a visual storytelling project. Respond naturally and helpfully to the user's voice command.",
              { voiceId: 'Joanna' }
            );
            
            // Play the response audio with proper data URI prefix
            await playAudio(`data:audio/mpeg;base64,${responseAudio}`);
          } catch (error) {
            console.error('[VoiceDirector] Error:', error);
          } finally {
            setIsSpeaking(false);
          }
        };
        
        reader.readAsDataURL(audioBlob);
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsListening(true);
    } catch (error) {
      console.error('[VoiceDirector] Microphone access denied:', error);
      throw error;
    }
  }, []);

  const stopListening = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
      setIsListening(false);
    }
  }, []);

  return {
    isListening,
    isSpeaking,
    startListening,
    stopListening
  };
};
