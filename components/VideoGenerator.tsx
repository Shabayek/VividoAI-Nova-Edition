
import React, { useState, useEffect } from 'react';
import { Scene, VideoSummary } from '../types';
import { getAwsConfig } from '../services/novaService';
import { VideoCameraIcon, ArrowPathIcon, PlusIcon, ExclamationTriangleIcon, StopCircleIcon, XMarkIcon } from '@heroicons/react/24/outline';

interface VideoGeneratorProps {
  scenes: Scene[];
  storyTitle: string;
  language: string;
  onVideoGenerated: (video: VideoSummary) => void;
  onUpdateProgress: (progress: number, step: string) => void;
  onPlay: (video: VideoSummary) => void;
  onPaidKeyRequired: () => void;
  onRecordStream: (start: number, end: number) => void;
  isRecordingScreen: boolean;
  onStopRecording: () => void;
  onCancelRecording: () => void;
  videoTriggerCount?: number;
}

export const VideoGenerator: React.FC<VideoGeneratorProps> = ({ 
  scenes, 
  storyTitle,
  language,
  onVideoGenerated,
  onUpdateProgress,
  onPlay,
  onPaidKeyRequired,
  onRecordStream,
  isRecordingScreen,
  onStopRecording,
  onCancelRecording,
  videoTriggerCount = 0
}) => {
  const [startPage, setStartPage] = useState(0);
  const [endPage, setEndPage] = useState(Math.max(0, scenes.length - 1));
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSafeModeAttempt, setIsSafeModeAttempt] = useState(false);
  const [useDidAnimation, setUseDidAnimation] = useState(false);

  useEffect(() => {
    if (videoTriggerCount > 0 && !isGenerating && scenes.length > 0) {
      handleGenerate(false);
    }
  }, [videoTriggerCount]);

  useEffect(() => {
    if (endPage < startPage) setEndPage(startPage);
  }, [startPage, scenes.length]);

  useEffect(() => {
    if (endPage >= scenes.length) setEndPage(Math.max(0, scenes.length - 1));
  }, [scenes.length]);

  const handleGenerate = async (forceSafeMode: boolean = false) => {
    if (scenes.length < 1) return;
    
    setIsGenerating(true);
    setError(null);
    setIsSafeModeAttempt(forceSafeMode);
    
    try {
      onUpdateProgress(10, 'Preparing scenes...');
      
      const selectedScenes = scenes.slice(startPage, endPage + 1);
      const sceneTexts = selectedScenes.map(s => s.translations[language]?.text || s.originalText).join(' ');
      
      const firstSceneWithImage = selectedScenes.find(s => s.imageBase64);
      const firstImage = firstSceneWithImage?.imageBase64;
      
      if (!firstImage) {
        throw new Error('No images available in selected scenes. Please wait for images to load.');
      }
      
      onUpdateProgress(30, 'Uploading to S3 and starting Nova Reel...');
      const { generateVideoFromScene } = await import('../services/novaService');
      const videoUrl = await generateVideoFromScene(firstImage, sceneTexts);
      
      onUpdateProgress(80, 'Extracting thumbnail...');
      
      let thumbnailBase64 = firstImage;
      try {
        const response = await fetch(videoUrl);
        const videoBlob = await response.blob();
        const { extractThumbnailFromVideo } = await import('../utils/videoThumbnail');
        const extractedThumbnail = await extractThumbnailFromVideo(videoBlob, 0.5);
        if (extractedThumbnail) {
          thumbnailBase64 = extractedThumbnail;
        }
      } catch (thumbError) {
        console.warn('Failed to extract thumbnail, using first image:', thumbError);
      }
      
      onUpdateProgress(90, 'Finalizing video...');
      const summary: VideoSummary = {
        id: `gen-${Date.now()}`,
        title: `${storyTitle} (Pages ${startPage + 1}-${endPage + 1})`,
        uri: '',
        blobUrl: videoUrl,
        startPage,
        endPage,
        createdAt: Date.now(),
        thumbnailBase64,
        languageCode: language
      };
      
      onVideoGenerated(summary);
      onUpdateProgress(100, 'Complete!');
      setTimeout(() => onUpdateProgress(0, ''), 1000);
    } catch (err: any) {
      console.error('Video generation failed:', err);
      setError(err.message || 'Unknown error');
      onUpdateProgress(0, '');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateWithDID = async () => {
    if (scenes.length < 1) return;
    
    setIsGenerating(true);
    setError(null);
    
    try {
      onUpdateProgress(10, 'Preparing scenes...');
      
      const selectedScenes = scenes.slice(startPage, endPage + 1);
      
      const firstSceneWithImage = selectedScenes.find(s => s.imageBase64);
      const firstImage = firstSceneWithImage?.imageBase64;
      
      if (!firstImage) {
        throw new Error('No images available in selected scenes. Please wait for images to load.');
      }
      
      const firstSceneWithAudio = selectedScenes.find(s => {
        // Look for audio in the current language first
        if (s.translations[language]?.audioBase64) return true;
        // If not found, look for audio in any language
        return Object.values(s.translations).some((t: any) => t.audioBase64);
      });
      
      // Get audio from the appropriate language
      let audioBase64 = firstSceneWithAudio?.translations[language]?.audioBase64;
      if (!audioBase64) {
        // Fallback to any available audio
        for (const lang of Object.keys(firstSceneWithAudio?.translations || {})) {
          const translation = firstSceneWithAudio?.translations[lang] as any;
          if (translation?.audioBase64) {
            audioBase64 = translation.audioBase64;
            break;
          }
        }
      }
      
      if (!audioBase64) {
        throw new Error('No audio available. Please generate audio first.');
      }
      
      onUpdateProgress(20, 'Uploading to D-ID for animation...');
      const { generateAnimatedVideo } = await import('../services/didService');
      const videoUrl = await generateAnimatedVideo(firstImage, audioBase64, (status) => {
        onUpdateProgress(50, status);
      });
      
      onUpdateProgress(80, 'Extracting thumbnail...');
      
      let thumbnailBase64 = firstImage;
      try {
        const response = await fetch(videoUrl);
        const videoBlob = await response.blob();
        const { extractThumbnailFromVideo } = await import('../utils/videoThumbnail');
        const extractedThumbnail = await extractThumbnailFromVideo(videoBlob, 0.5);
        if (extractedThumbnail) {
          thumbnailBase64 = extractedThumbnail;
        }
      } catch (thumbError) {
        console.warn('Failed to extract thumbnail, using first image:', thumbError);
      }
      
      onUpdateProgress(90, 'Finalizing video...');
      const summary: VideoSummary = {
        id: `did-${Date.now()}`,
        title: `${storyTitle} (D-ID Animated - Pages ${startPage + 1}-${endPage + 1})`,
        uri: '',
        blobUrl: videoUrl,
        startPage,
        endPage,
        createdAt: Date.now(),
        thumbnailBase64,
        languageCode: language
      };
      
      onVideoGenerated(summary);
      onUpdateProgress(100, 'Complete!');
      setTimeout(() => onUpdateProgress(0, ''), 1000);
    } catch (err: any) {
      console.error('D-ID animation failed:', err);
      setError(err.message || 'Animation failed');
      onUpdateProgress(0, '');
    } finally {
      setIsGenerating(false);
    }
  };
  
  return (
    <div className="bg-black/30 rounded-lg p-3">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-[9px] text-gray-400 uppercase">Pages</span>
            <select 
              value={startPage} 
              onChange={(e) => setStartPage(Number(e.target.value))}
              className="bg-black/50 text-xs text-white outline-none cursor-pointer px-2 py-1 rounded border border-gray-700 hover:border-purple-500"
            >
              {scenes.map((_, i) => <option key={i} value={i} className="bg-[#151516]">{i + 1}</option>)}
            </select>
            <span className="text-gray-600">→</span>
            <select 
              value={endPage} 
              onChange={(e) => setEndPage(Number(e.target.value))}
              className="bg-black/50 text-xs text-white outline-none cursor-pointer px-2 py-1 rounded border border-gray-700 hover:border-purple-500"
            >
              {scenes.map((_, i) => <option key={i} value={i} disabled={i < startPage} className="bg-[#151516]">{i + 1}</option>)}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isRecordingScreen ? (
            <>
              <button 
                onClick={onStopRecording}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-bold tracking-wider uppercase transition-all bg-red-600 text-white hover:bg-red-500 animate-pulse"
              >
                <StopCircleIcon className="w-3.5 h-3.5" />
                Stop
              </button>
              <button 
                onClick={onCancelRecording}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-bold tracking-wider uppercase transition-all bg-gray-700 text-gray-300 hover:bg-gray-600"
              >
                <XMarkIcon className="w-3.5 h-3.5" />
                Cancel
              </button>
            </>
          ) : (
            <>
              <button 
                onClick={() => onRecordStream(startPage, endPage)}
                disabled={isGenerating || scenes.length < 1}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-bold tracking-wider uppercase transition-all bg-gray-800 hover:bg-gray-700 text-white border border-gray-600 disabled:opacity-30"
              >
                <div className="w-2.5 h-2.5 rounded-full bg-red-500"></div>
                Record Stream
              </button>

              <button 
                onClick={() => useDidAnimation ? handleGenerateWithDID() : handleGenerate(false)}
                disabled={isGenerating || isRecordingScreen || scenes.length < 1}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-bold tracking-wider uppercase transition-all bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-30"
              >
                {isGenerating ? (
                  <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <PlusIcon className="w-3.5 h-3.5" />
                )}
                {useDidAnimation ? 'Animate with D-ID' : 'Synthesize Motion'}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 mt-2">
        <label className="flex items-center gap-2 text-[9px] text-gray-400 cursor-pointer hover:text-gray-300">
          <input 
            type="checkbox" 
            checked={useDidAnimation}
            onChange={(e) => setUseDidAnimation(e.target.checked)}
            className="w-3 h-3 rounded"
          />
          Use D-ID Animation
        </label>
      </div>

      {error && (
        <div className="mt-2 p-2 bg-red-900/20 border border-red-500/30 text-red-400 text-[10px] rounded-lg flex items-start gap-2">
          <ExclamationTriangleIcon className="w-4 h-4 flex-shrink-0" />
          <p>{error}</p>
        </div>
      )}
    </div>
  );
};
