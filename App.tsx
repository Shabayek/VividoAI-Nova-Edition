
import React, { useState, useEffect, useRef } from 'react';
import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Scene, VisualStateSignature, SUPPORTED_LANGUAGES, Language, LanguageVersion, VideoSummary, GlobalActor } from './types';
import { analyzeScene, generateSceneImage, generateSceneAudio, translateText, translateSceneContent, generateStoryArc, generateYouTubeMetadata, analyzeImageForScene, generateVideoFromScene, setAwsCredentials, getAwsConfig } from './services/novaService';
import { parseVoiceCommandFallback } from './services/voiceCommandParser';
import { SceneCard } from './components/SceneCard';
import { ControlPanel } from './components/ControlPanel';
import { VideoGenerator } from './components/VideoGenerator';
import { VideoVault } from './components/VideoVault';
import { ProgressBar } from './components/ProgressBar';
import { StoryNav } from './components/StoryNav';
import { AgentOverlay } from './components/AgentOverlay';
import { ActorManager } from './components/ActorManager';
import { NovaActSceneCreator } from './components/NovaActSceneCreator';
import { SonicBrainstorm } from './components/SonicBrainstorm';
import { playAudio, stopAudio, createPcmBlob, startMediaRecorder, stopMediaRecorder, fileToBase64, enableRecordingMode, disableRecordingMode, getRecordingAudioTrack } from './utils/audioUtils';
import { 
  GlobeAltIcon, 
  ArrowDownTrayIcon, 
  ArrowUpTrayIcon, 
  SpeakerWaveIcon, 
  SpeakerXMarkIcon, 
  Bars3BottomLeftIcon, 
  PencilSquareIcon, 
  ArrowPathIcon, 
  StopIcon as StopOutlineIcon, 
  XMarkIcon, 
  ArrowUturnLeftIcon, 
  LanguageIcon, 
  PlusCircleIcon, 
  PhotoIcon,
  IdentificationIcon,
  ExclamationTriangleIcon,
  ArchiveBoxIcon,
  DocumentTextIcon,
  RectangleStackIcon,
  FilmIcon,
  PlusIcon,
  MicrophoneIcon
} from '@heroicons/react/24/outline';

type PipelineStatus = 'idle' | 'analyzing' | 'painting' | 'narrating' | 'translating' | 'error' | 'printing';

interface UndoAction {
  type: 'DELETE_SCENE';
  scene: Scene;
  index: number;
}

const MAX_UNDO_STACK = 5;

const VIVIDO_AI_LOGO_BASE64 = `data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNDAgNjAiIGZpbGw9Im5vbmUiPjxkZWZzPjxsaW5lYXJHcmFkaWVudCBpZD0iZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iIzEwYjk4MSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzNiODJmNiIvPjwvbGluZWFyR3JhZGllbnQ+PGZpbHRlciBpZD0iZiIgeD0iLTIwJSIgeT0iLTIwJSIgd2lkdGg9IjE0MCUiIGhlaWdodD0iMTQwJSI+PGZlR2F1c3NpYW5CbHVyIHN0ZERldmlhdGlvbj0iMiIgcmVzdWx0PSJiIi8+PGZlQ29tcG9zaXRlIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9ImIiIG9wZXJhdG9yPSJvdmVyIi8+PC9maWx0ZXI+PC9kZWZzPjxjaXJjbGUgY3g9IjMwIiBjeT0iMzAiIHI9IjIwIiBzdHJva2U9InVybCgjZykiIHN0cm9rZS13aWR0aD0iNCIgZmlsbD0ibm9uZSIgZmlsdGVyPSJ1cmwoI2YpIi8+PGNpcmNsZSBjeD0iMzAiIGN5PSIzMCIgcj0iOCIgZmlsbD0iI2ZmZiIvPjx0ZXh0IHg9IjY1IiB5PSIzOCIgZm9udC1mYW1pbHk9InNlcmlmIiBmb250LXdlaWdodD0iYm9sZCIgZm9udC1zaXplPSIyOCIgZmlsbD0iI2ZmZiIgbGV0dGVyLXNwYWNpbmc9IjMiPlZJVklETzwvdGV4dD48dGV4dCB4PSIyMDUiIHk9IjM4IiBmb250LWZhbWlseT0ibW9ub3NwYWNlIiBmb250LXdlaWdodD0iYm9sZCIgZm9udC1zaXplPSIyOCIgZmlsbD0iIzEwYjk4MSIgbGV0dGVyLXNwYWNpbmc9IjEiPkFJPC90ZXh0Pjwvc3ZnPg==`;

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey?: () => Promise<boolean>;
      openSelectKey?: () => Promise<void>;
    };
  }
}

export function App() {
  const [hasApiKey, setHasApiKey] = useState(false);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [originalStoryTitle, setOriginalStoryTitle] = useState('New Story Project');
  const [titleTranslations, setTitleTranslations] = useState<Record<string, string>>({});
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState<PipelineStatus>('idle');
  const [visualState, setVisualState] = useState<VisualStateSignature | undefined>(undefined);
  // Default to Pixar 3D
  const [currentStyle, setCurrentStyle] = useState<string>('Pixar 3D');
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [imageQuality, setImageQuality] = useState<'standard' | 'high'>('standard');
  
  const [globalProgress, setGlobalProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');

  const [videoSummaries, setVideoSummaries] = useState<VideoSummary[]>([]);
  const [activeVideo, setActiveVideo] = useState<VideoSummary | null>(null);

  const [isAutoplayEnabled, setIsAutoplayEnabled] = useState(true);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [lastPlayedIndex, setLastPlayedIndex] = useState<number>(-1);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [isRecordingScreen, setIsRecordingScreen] = useState(false);
  const [recordingEndIndex, setRecordingEndIndex] = useState<number>(-1);
  const screenRecorderRef = useRef<MediaRecorder | null>(null);
  const screenChunksRef = useRef<Blob[]>([]);
  const isRecordingCancelledRef = useRef(false);
  const [isCinemaMode, setIsCinemaMode] = useState(false);
  const [presentationIndex, setPresentationIndex] = useState<number | null>(null);

  const [agentContext, setAgentContext] = useState<{ scene: Scene; index: number } | null>(null);
  const [targetLang, setTargetLang] = useState<Language>(SUPPORTED_LANGUAGES.find(l => l.code === 'en-ruth') || SUPPORTED_LANGUAGES[0]);
  
  const [showLangModal, setShowLangModal] = useState(false);
  const [pendingLang, setPendingLang] = useState<Language | null>(null);
  const [langRangeStart, setLangRangeStart] = useState(1);
  const [langRangeEnd, setLangRangeEnd] = useState(1);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);

  const [undoStack, setUndoStack] = useState<UndoAction[]>([]);
  
  const [globalActors, setGlobalActors] = useState<GlobalActor[]>([]);
  const [isActorManagerOpen, setIsActorManagerOpen] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isVoiceCommandMode, setIsVoiceCommandMode] = useState(false);
  const [voiceCommandTranscript, setVoiceCommandTranscript] = useState('');
  const liveSessionRef = useRef<any>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const speechRecognitionRef = useRef<any>(null);

  const [customVoiceBase64, setCustomVoiceBase64] = useState<string | null>(null);
  const [isCustomVoiceRecording, setIsCustomVoiceRecording] = useState(false);
  const [isCustomVoiceFeatureSupported, setIsCustomVoiceFeatureSupported] = useState(false);

  const [showNewStoryConfirmModal, setShowNewStoryConfirmModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [includeYoutubeMetadata, setIncludeYoutubeMetadata] = useState(true);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [awsRegionInput, setAwsRegionInput] = useState('us-east-1');
  const [awsAccessKeyInput, setAwsAccessKeyInput] = useState('');
  const [awsSecretKeyInput, setAwsSecretKeyInput] = useState('');
  const [didApiKeyInput, setDidApiKeyInput] = useState('');
  const [s3BucketInput, setS3BucketInput] = useState('');
  const [novaLiteModelInput, setNovaLiteModelInput] = useState('us.amazon.nova-lite-v1:0');
  const [novaProModelInput, setNovaProModelInput] = useState('us.amazon.nova-pro-v1:0');
  const [novaMicroModelInput, setNovaMicroModelInput] = useState('us.amazon.nova-micro-v1:0');
  const [novaSonicModelInput, setNovaSonicModelInput] = useState('amazon.nova-2-sonic-v1:0');
  const [novaCanvasModelInput, setNovaCanvasModelInput] = useState('amazon.nova-canvas-v1:0');
  const [novaReelModelInput, setNovaReelModelInput] = useState('amazon.nova-reel-v1:0');
  const [videoTriggerCount, setVideoTriggerCount] = useState(0);
  const [isVideoToolsExpanded, setIsVideoToolsExpanded] = useState(false);
  const [isCustomVoiceExpanded, setIsCustomVoiceExpanded] = useState(false);

  // Check if any scene is currently generating
  const hasActiveGeneration = scenes.some(s => s.isLoading || s.isImageLoading || Object.values(s.translations).some((t: LanguageVersion) => t.isLoading)) || isProcessing;

  const handleMoveScene = (from: number, to: number) => {
    setScenes(prev => {
        if (from < 0 || from >= prev.length || to < 0 || to >= prev.length) return prev;
        const newScenes = [...prev];
        const [movedItem] = newScenes.splice(from, 1);
        newScenes.splice(to, 0, movedItem);
        return newScenes;
    });
  };

  const handleApiKeyError = () => {
    setHasApiKey(false);
    handleSelectKey();
  };



  const storyTitle = targetLang.code === 'en' 
    ? originalStoryTitle 
    : (titleTranslations[targetLang.code] || originalStoryTitle);

  const handleTitleChange = (val: string) => {
    if (targetLang.code === 'en') {
      setOriginalStoryTitle(val);
    } else {
      setTitleTranslations(prev => ({ ...prev, [targetLang.code]: val }));
    }
  };

  useEffect(() => {
    const checkKey = async () => {
      const config = getAwsConfig();
      if (config.credentials?.accessKeyId && config.credentials?.secretAccessKey) {
        setHasApiKey(true);
        return;
      }
      if (window.aistudio && window.aistudio.hasSelectedApiKey) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      } else {
        setHasApiKey(!!process.env.API_KEY);
      }
    };
    checkKey();
  }, []);

  useEffect(() => {
    if (scenes.length > 0) {
      setLangRangeEnd(scenes.length);
    }
  }, [scenes.length]);

  useEffect(() => {
    if (isRecordingScreen && lastPlayedIndex === recordingEndIndex) {
      stopScreenRecording();
      return;
    }
    if ((!isAutoplayEnabled && !isRecordingScreen) || playingIndex !== null || isVideoPlaying) return;
    if (lastPlayedIndex > -1) {
      const nextIndex = lastPlayedIndex + 1;
      if (nextIndex < scenes.length) {
        const nextScene = scenes[nextIndex];
        const version = nextScene.translations[targetLang.code];
        if (!nextScene.isLoading && version && !version.isLoading && version.audioBase64) {
          startSequentialPlay(nextIndex);
        }
      }
    }
  }, [scenes, isAutoplayEnabled, playingIndex, lastPlayedIndex, isVideoPlaying, targetLang.code, isProcessing, isRecordingScreen, recordingEndIndex]);

  useEffect(() => {
    if (presentationIndex !== null && playingIndex !== null) {
      setPresentationIndex(playingIndex);
    }
  }, [playingIndex]);

  const stopAllMedia = () => {
    stopAudio();
    setPlayingIndex(null);
    setIsVideoPlaying(false);
    if (videoRef.current) videoRef.current.pause();
    setActiveVideo(null);
    setIsAutoplayEnabled(false);
  };

  const handleGlobalStop = () => {
    stopAllMedia();
    setIsAutoplayEnabled(false);
    if (isRecordingScreen) {
      stopScreenRecording();
    }
    // Stop all scene generations
    setScenes(prev => prev.map(s => {
      const newTranslations = { ...s.translations };
      Object.keys(newTranslations).forEach(k => {
        if (newTranslations[k].isLoading) {
          newTranslations[k] = { ...newTranslations[k], isLoading: false };
        }
      });
      return { ...s, isLoading: false, isImageLoading: false, translations: newTranslations };
    }));
    setIsProcessing(false);
    setGlobalProgress(0);
    setProgressLabel('');
  };
  
  const handleSetSceneActor = (sceneId: string, imageBase64: string) => {
    setScenes(prev => prev.map(s => s.id === sceneId ? {
        ...s,
        actorImageBase64: imageBase64,
        showRegeneratePrompt: true,
    } : s));
  };

  const handleUploadSceneImage = (sceneId: string, imageBase64: string) => {
    setScenes(prev => prev.map(s => s.id === sceneId ? {
        ...s,
        imageBase64: imageBase64,
        isImageLoading: false,
    } : s));
  };

  const handleAnalyzeSceneImage = async (sceneId: string, imageBase64: string): Promise<string> => {
    try {
      const description = await analyzeImageForScene(imageBase64);
      return description;
    } catch (error: any) {
      throw new Error(error.message || 'Image analysis failed');
    }
  };

  const startSequentialPlay = async (index: number) => {
    if (index < 0 || index >= scenes.length) return;
    stopAudio();
    const scene = scenes[index];
    const version = scene.translations[targetLang.code];
    if (!version?.audioBase64 || version.audioBase64 === "") {
      console.log("No audio available for this scene.");
      return;
    }
    setPlayingIndex(index);
    const element = document.getElementById(`scene-${scene.id}`);
    if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    try {
      const finished = await playAudio(version.audioBase64);
      if (finished) {
        setLastPlayedIndex(index);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setPlayingIndex(prev => prev === index ? null : prev);
    }
  };
  
  const handlePlayVideoForScene = (index: number) => {
    const pageVideos = videoSummaries.filter(v => 
        (v.startPage === index && v.endPage === index) || 
        (v.startPage <= index && v.endPage >= index)
    );
    if (pageVideos.length === 0) {
        alert("No video available for this scene.");
        return;
    }
    const directMatch = pageVideos.find(v => v.languageCode === targetLang.code || v.title.includes(targetLang.name));
    if (directMatch) {
        stopAllMedia();
        setActiveVideo(directMatch);
        setIsVideoPlaying(true);
        return;
    }
    const availableLanguages = Array.from(new Set(pageVideos.map(v => v.languageCode))).filter(code => code && code !== targetLang.code);
    const availableLangNames = availableLanguages.map(code => {
        const lang = SUPPORTED_LANGUAGES.find(l => l.code === code);
        return lang ? lang.name : code;
    });
    if (availableLanguages.length > 0) {
        const confirmMsg = `A video in ${targetLang.name} is unavailable.\n\nWould you like to view a version in: ${availableLangNames.join(', ')}?`;
        if (window.confirm(confirmMsg)) {
            const fallbackVideo = pageVideos.find(v => availableLanguages.includes(v.languageCode));
            if (fallbackVideo) {
                stopAllMedia();
                setActiveVideo(fallbackVideo);
                setIsVideoPlaying(true);
            }
        }
    } else {
        if (window.confirm("A localized version is unavailable. Play the existing visual animation?")) {
             stopAllMedia();
             setActiveVideo(pageVideos[0]); 
             setIsVideoPlaying(true);
        }
    }
  };

  const handleStartScreenRecording = async (start: number, end: number) => {
    try {
      isRecordingCancelledRef.current = false;
      stopAllMedia();
      
      // Enter presentation mode
      setPresentationIndex(start);
      setIsCinemaMode(true);
      setIsRecordingScreen(true);
      setRecordingEndIndex(end);
      setLastPlayedIndex(start - 1);
      
      // Wait for presentation mode to render
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Start screen capture
      enableRecordingMode();
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const tracks = [...displayStream.getVideoTracks()];
      const appAudioTrack = getRecordingAudioTrack();
      if (appAudioTrack) tracks.push(appAudioTrack);
      const combinedStream = new MediaStream(tracks);
      displayStream.getVideoTracks()[0].onended = () => { if (isRecordingScreen) stopScreenRecording(); };
      const recorder = new MediaRecorder(combinedStream, { mimeType: 'video/webm' });
      screenChunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) screenChunksRef.current.push(e.data); };
      recorder.onstop = async () => {
        displayStream.getTracks().forEach(t => t.stop());
        disableRecordingMode();
        setIsRecordingScreen(false);
        setRecordingEndIndex(-1);
        setIsCinemaMode(false);
        setPresentationIndex(null);
        if (isRecordingCancelledRef.current) { screenChunksRef.current = []; return; }
        const blob = new Blob(screenChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const sanitizedTitle = storyTitle.replace(/[^a-zA-Z0-9 ]/g, "").trim();
        const videoTitle = `${sanitizedTitle || 'Recording'}_${targetLang.name}_Pages ${start + 1}-${end + 1}`;
        
        // Extract thumbnail from video
        const { extractThumbnailFromVideo } = await import('./utils/videoThumbnail');
        const thumbnailImage = await extractThumbnailFromVideo(blob, 0.5);
        
        const summary: VideoSummary = {
          id: `rec-${Date.now()}`,
          title: videoTitle,
          uri: '', 
          blobUrl: url,
          startPage: start,
          endPage: end,
          createdAt: Date.now(),
          thumbnailBase64: thumbnailImage || undefined,
          languageCode: targetLang.code 
        };
        setVideoSummaries(prev => [...prev, summary]);
        setActiveVideo(summary);
        setIsVideoPlaying(true);
      };
      screenRecorderRef.current = recorder;
      recorder.start();
      
      // Wait for recorder to fully start, then begin playback
      await new Promise(resolve => setTimeout(resolve, 800));
      startSequentialPlay(start);
    } catch (e: any) {
      console.error("Recording setup failed", e);
      setIsRecordingScreen(false);
      setIsCinemaMode(false);
      setPresentationIndex(null);
      disableRecordingMode();
      if (e.name !== 'NotAllowedError' && e.message !== 'Permission denied by user') { alert("Could not start screen recording."); }
    }
  };

  const stopScreenRecording = () => { if (screenRecorderRef.current && screenRecorderRef.current.state !== 'inactive') screenRecorderRef.current.stop(); setPresentationIndex(null); };
  const cancelScreenRecording = () => { isRecordingCancelledRef.current = true; if (screenRecorderRef.current && screenRecorderRef.current.state !== 'inactive') screenRecorderRef.current.stop(); setPresentationIndex(null); };

  const regenerateAudioForScene = async (index: number) => {
    const scene = scenes[index];
    const langCode = targetLang.code;
    let text = scene.translations[langCode]?.text;
    if (!text || text === 'Translation failed') {
      setGlobalProgress(10); setProgressLabel(`Translating to ${targetLang.name}...`);
      try {
        const translationResult = await translateSceneContent(scene.originalText, targetLang.name, scene.pageTitle, scene.sectionTitle);
        text = translationResult.text;
      } catch (e) { setGlobalProgress(0); return; }
    }
    setScenes(prev => prev.map((s, i) => i === index ? { ...s, translations: { ...s.translations, [langCode]: { ...s.translations[langCode], text, isLoading: true } } } : s));
    setGlobalProgress(30); setProgressLabel('Generating Audio...');
    try {
      const audio = await generateSceneAudio(text, scene.visualSignature.currentMood, isCustomVoiceFeatureSupported ? customVoiceBase64 : null, targetLang.code, 'polly');
      setScenes(prev => prev.map((s, i) => i === index ? { ...s, translations: { ...s.translations, [langCode]: { ...s.translations[langCode], audioBase64: audio, isLoading: false } } } : s));
      setPlayingIndex(index);
      if (audio && audio !== "") {
        try { const finished = await playAudio(audio); if (finished) setLastPlayedIndex(index); } catch (e) { console.error(e); } finally { setPlayingIndex(prev => prev === index ? null : prev); }
      } else {
        console.log("Audio not available for Nova hackathon - feature disabled");
        setPlayingIndex(null);
      }
    } catch (e) { setScenes(prev => prev.map((s, i) => i === index ? { ...s, translations: { ...s.translations, [langCode]: { ...s.translations[langCode], isLoading: false } } } : s)); }
    finally { setGlobalProgress(0); }
  };

  const handleStopScene = (sceneId: string) => {
    setScenes(prev => prev.map(s => {
      if (s.id !== sceneId) return s;
      const newTranslations = { ...s.translations };
      Object.keys(newTranslations).forEach(k => { if (newTranslations[k].isLoading) { newTranslations[k] = { ...newTranslations[k], isLoading: false }; } });
      return { ...s, isLoading: false, isImageLoading: false, translations: newTranslations, error: undefined };
    }));
  };

  const handleRegenerateImage = async (sceneId: string, style: string) => {
    const scene = scenes.find(s => s.id === sceneId); if (!scene) return;
    setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, isImageLoading: true, error: undefined } : s));
    setGlobalProgress(10); setProgressLabel('Re-analyzing Scene');
    try {
      // Re-analyze the scene to get fresh visual signature with current text and actors
      const updatedSignature = await analyzeScene(scene.originalText, scene.visualSignature, style);
      setGlobalProgress(50); setProgressLabel('Painting Scene');
      const imageBase64 = await generateSceneImage(scene.originalText, updatedSignature, imageQuality, scene.actorImageBase64, globalActors);
      setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, visualSignature: updatedSignature, imageBase64, isImageLoading: false, showRegeneratePrompt: false } : s));
      setGlobalProgress(100); setTimeout(() => setGlobalProgress(0), 1000);
    } catch (e: any) { 
        setGlobalProgress(0); 
        const errorMsg = (e.message || "Unknown error").slice(0, 100);
        setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, isImageLoading: false, error: `Re-paint failed: ${errorMsg}` } : s)); 
    }
  };

  const handleLanguageSelect = (lang: Language) => {
    // 1. Always switch the target language immediately
    setTargetLang(lang); 

    // 2. Translate title in background if needed
    if (lang.code !== 'en' && !titleTranslations[lang.code]) {
       translateText(originalStoryTitle, lang.name).then(translatedTitle => {
           setTitleTranslations(prev => ({ ...prev, [lang.code]: translatedTitle }));
       }).catch(console.warn);
    }

    if (scenes.length === 0) return;

    // 3. Check for scenes that need translation (including new content)
    const needsTranslation = scenes.some(scene => {
      // Skip empty pages
      if (!scene.originalText) return false;

      const translation = scene.translations[lang.code];
      // Missing translation or missing text or missing audio
      return !translation || !translation.text || !translation.audioBase64;
    });

    // 4. Show modal if any content is missing
    if (needsTranslation) {
         setPendingLang(lang);
         setLangRangeStart(1); 
         setLangRangeEnd(scenes.length);
         setShowLangModal(true);
    }
  };

  const executeTranslation = async (scope: 'all' | 'current' | 'range', startIdx: number = 0, endIdx: number = 0, force: boolean = false) => {
    if (!pendingLang) return;
    const lang = pendingLang; 
    setTargetLang(lang); 
    setShowLangModal(false);
    
    // Ensure Title is translated
    if (!titleTranslations[lang.code]) {
      try { 
         const translatedStoryTitle = await translateText(originalStoryTitle, lang.name); 
         setTitleTranslations(prev => ({ ...prev, [lang.code]: translatedStoryTitle })); 
      } catch (e) { console.warn("Story title translation failed", e); }
    }

    const indicesToTranslate: number[] = [];
    if (scope === 'all') scenes.forEach((_, i) => indicesToTranslate.push(i));
    else if (scope === 'current') indicesToTranslate.push(playingIndex !== null ? playingIndex : 0);
    else if (scope === 'range') for (let i = startIdx; i <= endIdx; i++) if (i >= 0 && i < scenes.length) indicesToTranslate.push(i);
    if (indicesToTranslate.length === 0) return;
    
    // Reset loading state for all scenes in this language before starting
    setScenes(prev => prev.map(s => ({
      ...s,
      translations: {
        ...s.translations,
        [lang.code]: {
          ...s.translations[lang.code],
          isLoading: false
        }
      }
    })));
    
    setGlobalProgress(10); setProgressLabel(`Translating to ${lang.name}...`);
    
    let completed = 0;
    for (const idx of indicesToTranslate) {
      const scene = scenes[idx]; const existing = scene.translations[lang.code];
      // Skip empty pages for translation
      if (!scene.originalText) { completed++; continue; }

      if (!force && existing && existing.text && existing.audioBase64) { 
        completed++; 
        setGlobalProgress(10 + (completed / indicesToTranslate.length) * 90);
        continue; 
      }
      
      setScenes(prev => prev.map((s, i) => i === idx ? { ...s, translations: { ...s.translations, [lang.code]: { ...s.translations[lang.code], isLoading: true } } } : s));
      
      try {
        const translationResult = await translateSceneContent(scene.originalText, lang.name, scene.pageTitle, scene.sectionTitle);
        const audio = await generateSceneAudio(translationResult.text, scene.visualSignature.currentMood, isCustomVoiceFeatureSupported ? customVoiceBase64 : null, lang.code, 'polly');
        setScenes(prev => prev.map((s, i) => i === idx ? { ...s, translations: { ...s.translations, [lang.code]: { text: translationResult.text, pageTitle: translationResult.pageTitle, sectionTitle: translationResult.sectionTitle, audioBase64: audio, isLoading: false } } } : s));
      } catch (err) { setScenes(prev => prev.map((s, i) => i === idx ? { ...s, translations: { ...s.translations, [lang.code]: { text: "Translation failed", audioBase64: null, isLoading: false } } } : s)); }
      completed++; setGlobalProgress(10 + (completed / indicesToTranslate.length) * 90);
    }
    setGlobalProgress(100); setTimeout(() => setGlobalProgress(0), 1000); setPendingLang(null);
  };

  const handleUpdatePageTitle = (sceneId: string, newTitle: string) => {
    setScenes(prev => prev.map(s => s.id === sceneId ? (targetLang.code === 'en' ? { ...s, pageTitle: newTitle } : { ...s, translations: { ...s.translations, [targetLang.code]: { ...s.translations[targetLang.code], pageTitle: newTitle } } }) : s));
  };

  const handleSaveText = (sceneId: string, newText: string) => {
    setScenes(prev => prev.map(s => {
      if (s.id !== sceneId) return s;
      const updatedTranslations = { ...s.translations, [targetLang.code]: { ...s.translations[targetLang.code], text: newText, isLoading: false } };
      if (targetLang.code === 'en') {
        const updatedHistory = (s.originalText !== newText) ? [...(s.textHistory || []), s.originalText] : s.textHistory;
        return { ...s, originalText: newText, textHistory: updatedHistory, translations: updatedTranslations, error: undefined };
      } return { ...s, translations: updatedTranslations, error: undefined };
    }));
  };

  const handleRegenerateVoice = async (sceneId: string, newText: string) => {
    const idx = scenes.findIndex(s => s.id === sceneId); if (idx === -1) return;
    setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, translations: { ...s.translations, [targetLang.code]: { ...s.translations[targetLang.code], text: newText, isLoading: true } }, ...(targetLang.code === 'en' ? { originalText: newText } : {}) } : s));
    setGlobalProgress(30); setProgressLabel('Narrating...');
    try {
      const audio = await generateSceneAudio(newText, scenes[idx].visualSignature.currentMood, isCustomVoiceFeatureSupported ? customVoiceBase64 : null, targetLang.code, 'polly');
      setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, translations: { ...s.translations, [targetLang.code]: { ...s.translations[targetLang.code], audioBase64: audio, isLoading: false } } } : s));
      setGlobalProgress(100); setTimeout(() => setGlobalProgress(0), 1000);
      stopAllMedia(); setPlayingIndex(idx);
      if (audio && audio !== "") {
        try { const finished = await playAudio(audio); if(finished) setLastPlayedIndex(idx); } catch (e) {} finally { setPlayingIndex(prev => prev === idx ? null : prev); }
      } else {
        console.log("Audio not available for Nova hackathon - feature disabled");
        setPlayingIndex(null);
      }
    } catch (e) { setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, translations: { ...s.translations, [targetLang.code]: { ...s.translations[targetLang.code], isLoading: false } }, error: "Voice gen failed" } : s)); setGlobalProgress(0); }
  };

  const handleRegenerateImageFromText = async (sceneId: string, newText: string) => {
      setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, isImageLoading: true, error: undefined, translations: { ...s.translations, [targetLang.code]: { ...s.translations[targetLang.code], text: newText } }, ...(targetLang.code === 'en' ? { originalText: newText } : {}) } : s));
      const scene = scenes.find(s => s.id === sceneId); if (!scene) return;
      try {
          // Build actor reference string from global actors
          const actorReference = globalActors.length > 0 
            ? globalActors.map(a => `${a.name}: ${a.description}`).join('; ')
            : undefined;
          
          const signature = await analyzeScene(newText, scene.visualSignature, currentStyle, actorReference);
          const imageBase64 = await generateSceneImage(newText, signature, imageQuality, scene.actorImageBase64, globalActors);
          setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, visualSignature: signature, imageBase64, isImageLoading: false, showRegeneratePrompt: false } : s));
      } catch (e: any) { 
        const errorMsg = (e.message || "Unknown error").slice(0, 100);
        setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, isImageLoading: false, error: `Image gen failed: ${errorMsg}` } : s)); 
      }
  };

  const handleRegenerateAll = async (sceneId: string, newText: string) => {
    setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, isLoading: true, error: undefined, translations: { ...s.translations, [targetLang.code]: { ...s.translations[targetLang.code], text: newText, isLoading: true } }, ...(targetLang.code === 'en' ? { originalText: newText } : {}) } : s));
    setGlobalProgress(5); setProgressLabel('Re-Visioning Content');
    try {
      // Build actor reference string from global actors
      const actorReference = globalActors.length > 0 
        ? globalActors.map(a => `${a.name}: ${a.description}`).join('; ')
        : undefined;
      
      const scene = scenes.find(s => s.id === sceneId);
      const signature = await analyzeScene(newText, scene?.visualSignature, currentStyle, actorReference);
      setGlobalProgress(50); setProgressLabel('Painting Scene');
      const imageBase64 = await generateSceneImage(newText, signature, imageQuality, scene?.actorImageBase64, globalActors);
      setGlobalProgress(80); setProgressLabel('Narrating Story');
      const audio = await generateSceneAudio(newText, signature.currentMood, isCustomVoiceFeatureSupported ? customVoiceBase64 : null, targetLang.code, 'polly');
      setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, visualSignature: signature, imageBase64, translations: { ...s.translations, [targetLang.code]: { text: newText, audioBase64: audio, isLoading: false } }, isLoading: false, isImageLoading: false, showRegeneratePrompt: false } : s));
      setGlobalProgress(100); setTimeout(() => setGlobalProgress(0), 2000);
    } catch (e: any) { 
        setGlobalProgress(0); 
        const errorMsg = (e.message || "Unknown error").slice(0, 100);
        setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, isLoading: false, error: `Re-vision failed: ${errorMsg}` } : s)); 
    }
  };

  const handleRestoreText = async (sceneId: string) => {
    const target = scenes.find(s => s.id === sceneId); if (!target || !target.textHistory?.length) return;
    const previousText = target.textHistory[target.textHistory.length - 1];
    setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, isLoading: true, textHistory: target.textHistory?.slice(0, -1), originalText: previousText, translations: { ...s.translations, 'en': { ...s.translations['en'], text: previousText, isLoading: true } }, error: undefined } : s));
    regenerateAssetsForText(sceneId, previousText, target.visualSignature);
  };

  const regenerateAssetsForText = async (sceneId: string, text: string, currentSignature: VisualStateSignature) => {
    setGlobalProgress(5); setProgressLabel('Re-Visioning Content');
    try {
      // Build actor reference string from global actors
      const actorReference = globalActors.length > 0 
        ? globalActors.map(a => `${a.name}: ${a.description}`).join('; ')
        : undefined;
      
      const signature = await analyzeScene(text, currentSignature, currentStyle, actorReference);
      const target = scenes.find(s => s.id === sceneId);
      const img = await generateSceneImage(text, signature, imageQuality, target?.actorImageBase64, globalActors);
      const audio = await generateSceneAudio(text, signature.currentMood, isCustomVoiceFeatureSupported ? customVoiceBase64 : null, targetLang.code, 'polly');
      setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, visualSignature: signature, imageBase64: img, translations: { 'en': { text: text, audioBase64: audio, isLoading: false } }, isLoading: false, isImageLoading: false, showRegeneratePrompt: false } : s));
      if (targetLang.code !== 'en') {
          const translation = await translateSceneContent(text, targetLang.name, target?.pageTitle, target?.sectionTitle);
          const trAudio = await generateSceneAudio(translation.text, signature.currentMood, isCustomVoiceFeatureSupported ? customVoiceBase64 : null, targetLang.code, 'polly');
          setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, translations: { ...s.translations, [targetLang.code]: { text: translation.text, pageTitle: translation.pageTitle, sectionTitle: translation.sectionTitle, audioBase64: trAudio, isLoading: false } } } : s));
      }
      setGlobalProgress(100); setTimeout(() => setGlobalProgress(0), 2000);
    } catch (e: any) { 
        setGlobalProgress(0); 
        const errorMsg = (e.message || "Unknown error").slice(0, 100);
        setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, isLoading: false, error: `Re-vision failed: ${errorMsg}` } : s)); 
    }
  };

  const processNewSegment = async (text: string, sectionTitle?: string, pageTitle?: string, isMarathon: boolean = false) => {
    if (!text.trim()) return;
    if (isMarathon) { const previous = scenes.length > 0 ? scenes.map(s => s.originalText).join('\n') : undefined; await triggerMarathonSequence(text, previous); return; }
    setIsProcessing(true); setGlobalProgress(5); setProgressLabel('Drafting');
    const newId = Date.now().toString();
    const newScene: Scene = { id: newId, originalText: text, sectionTitle, pageTitle, textHistory: [], visualSignature: { characterDescription: '...', lighting: '...', artStyle: currentStyle, currentMood: '...', environment: '...' }, imageBase64: null, translations: { 'en': { text, audioBase64: null, isLoading: true } }, isLoading: true };
    setScenes(prev => [...prev, newScene]);
    setTimeout(() => document.getElementById(`scene-${newId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
    try {
      // Build actor reference string from global actors
      const actorReference = globalActors.length > 0 
        ? globalActors.map(a => `${a.name}: ${a.description}`).join('; ')
        : undefined;
      
      const signature = await analyzeScene(text, visualState, currentStyle, actorReference); setVisualState(signature);
      const img = await generateSceneImage(text, signature, imageQuality, null, globalActors);
      const audio = await generateSceneAudio(text, signature.currentMood, isCustomVoiceFeatureSupported ? customVoiceBase64 : null, targetLang.code, 'polly');
      setScenes(prev => prev.map(s => s.id === newId ? { ...s, visualSignature: signature, imageBase64: img, translations: { ...s.translations, 'en': { text, audioBase64: audio, isLoading: false } }, isLoading: false } : s));
      if (targetLang.code !== 'en') {
        const trans = await translateSceneContent(text, targetLang.name, pageTitle, sectionTitle);
        const trAudio = await generateSceneAudio(trans.text, signature.currentMood, isCustomVoiceFeatureSupported ? customVoiceBase64 : null, targetLang.code, 'polly');
        setScenes(prev => prev.map(s => s.id === newId ? { ...s, translations: { ...s.translations, [targetLang.code]: { text: trans.text, pageTitle: trans.pageTitle, sectionTitle: trans.sectionTitle, audioBase64: trAudio, isLoading: false } } } : s));
      }
      setGlobalProgress(100); setTimeout(() => setGlobalProgress(0), 1000);
    } catch (e: any) { 
        setGlobalProgress(0); 
        const errorMsg = (e.message || "Unknown error").slice(0, 100);
        setScenes(prev => prev.map(s => s.id === newId ? { ...s, isLoading: false, error: `Generation failed: ${errorMsg}` } : s)); 
    }
    finally { setIsProcessing(false); }
  };

  const triggerMarathonSequence = async (concept: string, previous?: string) => {
    setIsProcessing(true); setGlobalProgress(10); setProgressLabel('Marathon Agent: Constructing Arc');
    try {
      // Build actor reference string from global actors
      const actorReference = globalActors.length > 0 
        ? globalActors.map(a => `${a.name}: ${a.description}`).join('; ')
        : undefined;
      
      const arc = await generateStoryArc(concept, previous);
      let currentVis = visualState; setLastPlayedIndex(-1); 
      for (let i = 0; i < arc.scenes.length; i++) {
        const data = arc.scenes[i]; const id = `marathon-${Date.now()}-${i}`;
        const newScene: Scene = { id, originalText: data.text, pageTitle: data.pageTitle, sectionTitle: data.sectionTitle, textHistory: [], visualSignature: { characterDescription: '...', lighting: '...', artStyle: currentStyle, currentMood: '...', environment: '...' }, imageBase64: null, translations: { 'en': { text: data.text, audioBase64: null, isLoading: true } }, isLoading: true };
        setScenes(prev => [...prev, newScene]);
        setGlobalProgress(20 + (i / arc.scenes.length) * 80); setProgressLabel(`Marathon Agent: Producing Page ${i+1}/${arc.scenes.length}`);
        try {
          const sig = await analyzeScene(data.text, currentVis, currentStyle, actorReference); currentVis = sig;
          const img = await generateSceneImage(data.text, sig, imageQuality, null, globalActors);
          const audio = await generateSceneAudio(data.text, sig.currentMood, isCustomVoiceFeatureSupported ? customVoiceBase64 : null, targetLang.code, 'polly');
          setScenes(prev => prev.map(s => s.id === id ? { ...s, visualSignature: sig, imageBase64: img, translations: { ...s.translations, 'en': { text: data.text, audioBase64: audio, isLoading: false } }, isLoading: false } : s));
          if (targetLang.code !== 'en') {
             const trans = await translateSceneContent(data.text, targetLang.name, data.pageTitle, data.sectionTitle);
             const trAudio = await generateSceneAudio(trans.text, sig.currentMood, isCustomVoiceFeatureSupported ? customVoiceBase64 : null, targetLang.code, 'polly');
             setScenes(prev => prev.map(s => s.id === id ? { ...s, translations: { ...s.translations, [targetLang.code]: { text: trans.text, pageTitle: trans.pageTitle, sectionTitle: trans.sectionTitle, audioBase64: trAudio, isLoading: false } } } : s));
          }
          setVisualState(sig);
        } catch (e: any) {
          if (e?.message?.includes("quota") || e?.message?.includes("billing")) { handleApiKeyError(); return; }
          const errorMsg = (e.message || "Unknown error").slice(0, 100);
          setScenes(prev => prev.map(s => s.id === id ? { ...s, isLoading: false, error: `Production interrupted: ${errorMsg}` } : s));
        }
      }
      setGlobalProgress(100); setTimeout(() => setGlobalProgress(0), 2000); setLastPlayedIndex(-1);
    } catch (err: any) { 
        setGlobalProgress(0); 
        if (err?.message?.includes("quota") || err?.message?.includes("billing")) handleApiKeyError(); 
        const errorMsg = (err.message || "Unknown error").slice(0, 100);
        alert(`Marathon failed: ${errorMsg}`);
    }
    finally { setIsProcessing(false); }
  };

  const handleInjectScene = (newScene: Scene) => {
    setScenes(prev => [...prev, newScene]); setVisualState(newScene.visualSignature);
    setTimeout(() => document.getElementById(`scene-${newScene.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
  };

  const handleUpdateScene = async (sceneId: string, newText: string, newImage: string, newSignature: VisualStateSignature) => {
    console.log('[handleUpdateScene] Called with:', { sceneId, newText: newText.substring(0, 50), hasImage: !!newImage });
    
    setScenes(prev => prev.map(s => {
      if (s.id !== sceneId) return s;
      
      const updatedTranslations = { ...s.translations };
      
      // Update English (original)
      updatedTranslations['en'] = { ...updatedTranslations['en'], text: newText, isLoading: false };
      
      // If current language is not English, update it too
      if (targetLang.code !== 'en') {
        updatedTranslations[targetLang.code] = { ...updatedTranslations[targetLang.code], text: newText, isLoading: false };
      }
      
      return { 
        ...s, 
        originalText: newText,
        visualSignature: newSignature,
        imageBase64: newImage,
        translations: updatedTranslations,
        textHistory: [...(s.textHistory || []), s.originalText],
      };
    }));

    // Generate audio for updated text in background
    try {
        const audio = await generateSceneAudio(newText, newSignature.currentMood, isCustomVoiceFeatureSupported ? customVoiceBase64 : null, targetLang.code);
        setScenes(prev => prev.map(s => s.id === sceneId ? { 
            ...s, 
            translations: { ...s.translations, [targetLang.code]: { ...s.translations[targetLang.code], audioBase64: audio, isLoading: false } } 
        } : s));
    } catch (e) {
        console.warn("Audio generation failed for update", e);
    }
  };

  const handleDeleteScene = (sceneId: string) => {
    stopAllMedia(); const idx = scenes.findIndex(s => s.id === sceneId); if (idx === -1) return;
    setUndoStack(prev => [{ type: 'DELETE_SCENE' as const, scene: scenes[idx], index: idx }, ...prev].slice(0, MAX_UNDO_STACK));
    setScenes(prev => prev.filter(s => s.id !== sceneId));
  };

  const handleGlobalUndo = () => {
    if (undoStack.length === 0) return;
    const [action, ...remaining] = undoStack; setUndoStack(remaining);
    if (action.type === 'DELETE_SCENE') {
      setScenes(prev => { const res = [...prev]; res.splice(Math.min(action.index, res.length), 0, action.scene); return res; });
      setTimeout(() => { document.getElementById(`scene-${action.scene.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 100);
    }
  };

  const resetProject = async () => {
    try {
      stopAllMedia(); if (isRecording) await toggleRecording(); if (isCustomVoiceRecording) setIsCustomVoiceRecording(false); if (isRecordingScreen) stopScreenRecording();
      videoSummaries.forEach(v => v.blobUrl && URL.revokeObjectURL(v.blobUrl));
      setScenes([]); setOriginalStoryTitle('New Story Project'); setTitleTranslations({}); setVisualState(undefined); setVideoSummaries([]); setActiveVideo(null); setPlayingIndex(null); setLastPlayedIndex(-1); setIsVideoPlaying(false); setAgentContext(null); setUndoStack([]); setGlobalActors([]); setCustomVoiceBase64(null); setGlobalProgress(0); setProgressLabel('');
    } catch (error) {}
  };

  const confirmAndResetNewStory = async () => { await resetProject(); setShowNewStoryConfirmModal(false); };
  const handleNewStory = async () => { if (scenes.length > 0 || customVoiceBase64 !== null || isRecording || isCustomVoiceRecording) setShowNewStoryConfirmModal(true); else await resetProject(); };

  const handleImageUpload = async (file: File) => {
    try {
      setIsProcessing(true);
      setGlobalProgress(10);
      setProgressLabel('Analyzing Visual Input...');
      
      console.log("[App] Image upload started:", file.name, file.size);
      const base64 = await fileToBase64(file);
      console.log("[App] Base64 conversion complete, length:", base64.length);
      
      setGlobalProgress(40);
      setProgressLabel('Generating Scene Description...');
      
      const description = await analyzeImageForScene(base64);
      console.log("[App] Scene description generated:", description.substring(0, 100));
      
      setInputText(description);
      setGlobalProgress(100);
      setProgressLabel('Scene ready!');
      setTimeout(() => setGlobalProgress(0), 1000);
    } catch (error: any) {
      console.error("[App] Image analysis error:", error);
      setGlobalProgress(0);
      const errorMsg = error.message || "Unknown error";
      alert(`Image analysis failed: ${errorMsg}\n\nCheck AWS credentials and ensure Bedrock is enabled.`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSelectKey = async () => { 
    const config = getAwsConfig(); 
    setAwsRegionInput(config.region || 'us-east-1');
    setAwsAccessKeyInput(config.credentials?.accessKeyId || '');
    setAwsSecretKeyInput(config.credentials?.secretAccessKey || '');
    setDidApiKeyInput(localStorage.getItem('vivido_did_api_key') || '');
    setS3BucketInput(config.s3Bucket || '');
    setNovaLiteModelInput(localStorage.getItem('vivido_nova_lite_model') || 'us.amazon.nova-lite-v1:0');
    setNovaProModelInput(localStorage.getItem('vivido_nova_pro_model') || 'us.amazon.nova-pro-v1:0');
    setNovaMicroModelInput(localStorage.getItem('vivido_nova_micro_model') || 'us.amazon.nova-micro-v1:0');
    setNovaSonicModelInput(localStorage.getItem('vivido_nova_sonic_model') || 'amazon.nova-2-sonic-v1:0');
    setNovaCanvasModelInput(localStorage.getItem('vivido_nova_canvas_model') || 'amazon.nova-canvas-v1:0');
    setNovaReelModelInput(localStorage.getItem('vivido_nova_reel_model') || 'amazon.nova-reel-v1:0');
    setShowApiKeyModal(true); 
  };
  
  const handleSaveApiKey = () => { 
    const region = awsRegionInput.trim(); 
    const accessKey = awsAccessKeyInput.trim(); 
    const secretKey = awsSecretKeyInput.trim(); 
    const s3Bucket = s3BucketInput.trim();
    const liteModel = novaLiteModelInput.trim();
    const proModel = novaProModelInput.trim();
    const microModel = novaMicroModelInput.trim();
    const sonicModel = novaSonicModelInput.trim();
    const canvasModel = novaCanvasModelInput.trim();
    const reelModel = novaReelModelInput.trim();
    
    if (!accessKey || !secretKey) {
      alert('Please provide both AWS Access Key ID and Secret Access Key');
      return;
    }
    
    setAwsCredentials(region, accessKey, secretKey, s3Bucket);
    localStorage.setItem('vivido_nova_lite_model', liteModel);
    localStorage.setItem('vivido_nova_pro_model', proModel);
    localStorage.setItem('vivido_nova_micro_model', microModel);
    localStorage.setItem('vivido_nova_sonic_model', sonicModel);
    localStorage.setItem('vivido_nova_canvas_model', canvasModel);
    localStorage.setItem('vivido_nova_reel_model', reelModel);
    localStorage.setItem('vivido_did_api_key', didApiKeyInput.trim());
    setHasApiKey(true);
    setShowApiKeyModal(false);
  };

  const onDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    handleMoveScene(result.source.index, result.destination.index);
  };

  const insertEmptyPage = (atIndex: number) => {
    const id = `manual-${Date.now()}`;
    const newScene: Scene = { id, originalText: "", textHistory: [], visualSignature: { characterDescription: '', lighting: '', artStyle: currentStyle, currentMood: '', environment: '' }, imageBase64: null, translations: { 'en': { text: "", audioBase64: null, isLoading: false } }, isLoading: false };
    setScenes(prev => { const res = [...prev]; res.splice(atIndex, 0, newScene); return res; });
  };

  const toggleRecording = async () => {
    if (isRecording) { if (liveSessionRef.current) liveSessionRef.current.close(); if (audioStreamRef.current) audioStreamRef.current.getTracks().forEach(t => t.stop()); setIsRecording(false); }
    else {
      try {
        alert("Live Director is currently disabled. Please use scene generation or voice commands instead.");
      } catch (err) { setIsRecording(false); }
    }
  };

  const toggleVoiceCommandMode = async () => {
    if (isVoiceCommandMode) {
      if (speechRecognitionRef.current) {
        speechRecognitionRef.current.stop();
        speechRecognitionRef.current = null;
      }
      setIsVoiceCommandMode(false);
      setVoiceCommandTranscript('');
      return;
    }
    
    // Check for Web Speech API support
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice Command requires Web Speech API support (Chrome, Edge, Safari)");
      return;
    }

    setIsVoiceCommandMode(true);
    setVoiceCommandTranscript('');
    setGlobalProgress(0);
    setProgressLabel('Listening for command...');

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    speechRecognitionRef.current = recognition;
    
    let finalTranscript = ''; // Capture in closure

    recognition.onstart = () => {
      console.log("[Voice] Speech recognition started");
      setProgressLabel('🎙️ Listening...');
    };

    recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript = transcript;
          console.log("[Voice] Final transcript:", transcript);
          setVoiceCommandTranscript(transcript);
          setProgressLabel(`Heard: "${transcript}"`);
        } else {
          interim += transcript;
        }
      }
      if (interim) {
        setProgressLabel(`🎙️ ${interim}`);
      }
    };

    recognition.onerror = (event: any) => {
      console.error("[Voice] Recognition error:", event.error);
      setProgressLabel(`Error: ${event.error}`);
      setTimeout(() => {
        setIsVoiceCommandMode(false);
        setVoiceCommandTranscript('');
        setProgressLabel('');
      }, 2000);
    };

    recognition.onend = async () => {
      console.log("[Voice] Speech recognition ended. Final transcript:", finalTranscript);
      
      if (finalTranscript.trim().length > 0) {
        setProgressLabel('Processing command...');
        try {
          const command = parseVoiceCommandFallback(finalTranscript);
          console.log("[Voice] Parsed command:", command.type, command.parameters);
          setProgressLabel(`Command: ${command.type}`);

          // Execute the command
          switch (command.type) {
            case 'ADD_SCENE':
              if (command.parameters?.sceneDescription) {
                console.log("[Voice] Adding scene:", command.parameters.sceneDescription);
                setProgressLabel('Adding scene...');
                await processNewSegment(command.parameters.sceneDescription);
                setProgressLabel('Scene added!');
              }
              break;
            case 'NEXT':
              console.log("[Voice] Next scene");
              setPlayingIndex(prev => prev !== null && prev < scenes.length - 1 ? prev + 1 : prev);
              setProgressLabel('Next scene');
              break;
            case 'PREVIOUS':
              console.log("[Voice] Previous scene");
              setPlayingIndex(prev => prev !== null && prev > 0 ? prev - 1 : prev);
              setProgressLabel('Previous scene');
              break;
            case 'CHANGE_STYLE':
              if (command.parameters?.style) {
                console.log("[Voice] Changing style to:", command.parameters.style);
                setCurrentStyle(command.parameters.style);
                setProgressLabel(`Style: ${command.parameters.style}`);
              }
              break;
            case 'CLEAR_SCENES':
              if (confirm('Clear all scenes?')) {
                console.log("[Voice] Clearing all scenes");
                setScenes([]);
                setProgressLabel('All scenes cleared');
              }
              break;
            case 'DELETE_LAST':
              if (scenes.length > 0) {
                console.log("[Voice] Deleting last scene");
                setScenes(prev => prev.slice(0, -1));
                setProgressLabel('Last scene deleted');
              }
              break;
            case 'UNKNOWN':
              console.log("[Voice] Command not recognized:", finalTranscript);
              setProgressLabel('Command not recognized. Try: "add a beach scene" or "next page"');
              break;
          }

          setTimeout(() => {
            setIsVoiceCommandMode(false);
            setVoiceCommandTranscript('');
            setProgressLabel('');
          }, 1500);
        } catch (err) {
          console.error('[Voice] Command execution error:', err);
          setProgressLabel('Error processing command');
          setTimeout(() => {
            setIsVoiceCommandMode(false);
            setVoiceCommandTranscript('');
            setProgressLabel('');
          }, 2000);
        }
      } else {
        console.log("[Voice] No transcript captured");
        setIsVoiceCommandMode(false);
        setVoiceCommandTranscript('');
        setProgressLabel('');
      }
      speechRecognitionRef.current = null;
    };

    recognition.start();
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setGlobalProgress(20); setProgressLabel('Decrypting Narrative Archive...');
    try {
      const zip = await JSZip.loadAsync(file);
      let jsonFile = zip.file("project_data.json"); if (!jsonFile) jsonFile = zip.file("story_metadata.json");
      if (!jsonFile) { setGlobalProgress(100); setProgressLabel('Error: Invalid Project Archive'); setTimeout(() => setGlobalProgress(0), 3000); return; }
      const json = JSON.parse(await jsonFile.async("string")); const baseScenes: Scene[] = json.scenes || [];
      setGlobalProgress(40); setProgressLabel('Linking Visual & Audio Assets...');
      for (let i = 0; i < baseScenes.length; i++) {
        const scene = baseScenes[i]; const imgFile = zip.file(`assets/images/scene_${i + 1}.png`);
        if (imgFile) { scene.imageBase64 = await imgFile.async("base64"); }
        for (const lang of Object.keys(scene.translations)) { const audioFile = zip.file(`assets/audio/scene_${i + 1}_${lang}.pcm`); if (audioFile) { scene.translations[lang].audioBase64 = await audioFile.async("base64"); } }
      }
      setScenes(baseScenes); if (json.visualState) setVisualState(json.visualState); if (json.currentStyle) setCurrentStyle(json.currentStyle);
      if (json.storyTitle) setOriginalStoryTitle(json.storyTitle); if (json.titleTranslations) setTitleTranslations(json.titleTranslations);
      if (json.globalActors) setGlobalActors(json.globalActors);
      const importedVideos: VideoSummary[] = [];
      if (json.videoSummaries) { for (const vData of json.videoSummaries) { let vFile = zip.file(`assets/videos/summary_${vData.id}.mp4`) || zip.file(`videos/summary_${vData.id}.mp4`); if (vFile) { const blob = await vFile.async("blob"); importedVideos.push({ ...vData, blobUrl: URL.createObjectURL(blob) }); } } }
      setVideoSummaries(importedVideos); setGlobalProgress(100); setProgressLabel('Narrative Restored Successfully'); setTimeout(() => setGlobalProgress(0), 2000);
    } catch (err) {
      console.error("Import failed", err); setGlobalProgress(100); setProgressLabel('Import Failed: Corrupted Data'); setTimeout(() => setGlobalProgress(0), 4000);
    } finally { e.target.value = ''; }
  };

  const generateBundle = async (): Promise<Blob> => {
     setGlobalProgress(10); setProgressLabel('Packaging Digital Bundle');
     const zip = new JSZip();
     const slimScenes = scenes.map(s => ({ ...s, imageBase64: null, translations: Object.fromEntries((Object.entries(s.translations) as [string, LanguageVersion][]).map(([lang, ver]) => [lang, { ...ver, audioBase64: null }])) }));
     const state = { scenes: slimScenes, visualState, currentStyle, storyTitle: originalStoryTitle, titleTranslations, videoSummaries: videoSummaries.map(v => ({ ...v, blobUrl: undefined })), globalActors };
     zip.file("project_data.json", JSON.stringify(state, null, 2));
     if (includeYoutubeMetadata) {
        setGlobalProgress(30); setProgressLabel('Generating YouTube SEO & Metadata...');
        try { const metadata = await generateYouTubeMetadata(storyTitle, scenes, targetLang.name); zip.file("youtube_metadata.txt", metadata); } catch (e) { console.warn("Failed to generate YouTube metadata for bundle:", e); }
     }
     const imgFolder = zip.folder("assets/images"); const audioFolder = zip.folder("assets/audio"); const videoFolder = zip.folder("assets/videos");
     scenes.forEach((scene, i) => { 
       if (scene.imageBase64) {
         const cleanBase64 = scene.imageBase64.replace(/^data:image\/\w+;base64,/, '');
         imgFolder?.file(`scene_${i + 1}.png`, cleanBase64, { base64: true });
       }
       (Object.entries(scene.translations) as [string, LanguageVersion][]).forEach(([lang, ver]) => { 
         if (ver.audioBase64) {
           const cleanAudio = ver.audioBase64.replace(/^data:audio\/\w+;base64,/, '');
           audioFolder?.file(`scene_${i + 1}_${lang}.pcm`, cleanAudio, { base64: true });
         }
       }); 
     });
     for (const video of videoSummaries) { try { const resp = await fetch(video.blobUrl); const blob = await resp.blob(); videoFolder?.file(`summary_${video.id}.mp4`, blob); } catch (ve) { console.warn(`Could not back up video ${video.id}`, ve); } }
     setGlobalProgress(80); setProgressLabel('Sealing Archive');
     return await zip.generateAsync({ type: "blob" });
  };

  const generatePDF = async (): Promise<jsPDF> => {
    setStatus('printing'); setGlobalProgress(10); setProgressLabel('Engineering High-Resolution PDF');
    const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });
    const pageWidth = pdf.internal.pageSize.getWidth(); const margin = 10; const contentWidth = pageWidth - (margin * 2);
    const container = document.createElement('div'); container.style.position = 'fixed'; container.style.top = '-10000px'; container.style.left = '0'; container.style.width = '800px'; container.style.backgroundColor = '#ffffff'; container.style.color = '#000000'; container.style.fontFamily = "'Inter', 'Noto Sans Arabic', 'Noto Sans JP', sans-serif";
    document.body.appendChild(container);
    const renderPage = async (html: string, isFirstPage: boolean) => {
      if (!isFirstPage) pdf.addPage();
      container.innerHTML = html; await new Promise(r => setTimeout(r, 200));
      const canvas = await html2canvas(container, { scale: 4, useCORS: true, backgroundColor: '#ffffff', logging: false });
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const imgHeight = (canvas.height * contentWidth) / canvas.width;
      pdf.addImage(imgData, 'JPEG', margin, margin, contentWidth, imgHeight);
    };
    const firstSceneImage = scenes[0]?.imageBase64 ? (scenes[0].imageBase64.startsWith('data:') ? scenes[0].imageBase64 : `data:image/png;base64,${scenes[0].imageBase64}`) : null;
    const coverHtml = `
      <div style="padding: 60px 40px; text-align: center; border: 1px solid #e5e7eb; margin: 20px; height: 1050px; display: flex; flex-direction: column; align-items: center; justify-content: center; box-sizing: border-box; background: #fff;">
        <img src="${VIVIDO_AI_LOGO_BASE64}" style="height: 60px; margin-bottom: 40px; filter: invert(1); display: block;" />
        <h1 style="font-size: 48px; margin: 0 0 20px 0; color: #111827; font-family: 'Cinzel', serif; font-weight: bold; line-height: 1.2; text-transform: uppercase;">${storyTitle}</h1>
        <div style="width: 60px; height: 4px; background: #10b981; margin: 20px auto 40px auto;"></div>
        ${firstSceneImage ? `<div style="width: 100%; max-width: 700px; margin-bottom: 40px; border-radius: 4px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04); border: 8px solid #f9fafb;"><img src="${firstSceneImage}" style="width: 100%; height: auto; display: block;" /></div>` : ''}
        <p style="font-size: 18px; color: #6b7280; font-style: italic; margin-bottom: 10px;">A Multi-Modal AI Visual Narrative</p>
        <div style="margin-top: auto; text-align: center;"><p style="font-size: 12px; color: #9ca3af; letter-spacing: 2px; font-weight: bold; margin-bottom: 8px;">DIRECTED BY VIVIDO AI</p><p style="font-size: 10px; color: #d1d5db;">${new Date().toLocaleDateString()}</p></div>
      </div>`;
    await renderPage(coverHtml, true);
    setGlobalProgress(15); setProgressLabel('Generating Table of Contents...');
    let tocRows = '';
    scenes.forEach((s, i) => {
        const title = s.translations[targetLang.code]?.pageTitle || s.pageTitle || `Scene ${i + 1}`;
        const section = s.translations[targetLang.code]?.sectionTitle || s.sectionTitle;
        if (section) tocRows += `<div style="margin-top: 20px; margin-bottom: 10px; font-size: 14px; font-weight: bold; color: #10b981; text-transform: uppercase; letter-spacing: 1px; border-bottom: 1px solid #f3f4f6; padding-bottom: 4px;">${section}</div>`;
        tocRows += `<div style="display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 12px; font-family: 'Inter', sans-serif;"><span style="font-size: 16px; color: #374151; font-weight: 500;">${title}</span><span style="flex: 1; border-bottom: 1px dotted #d1d5db; margin: 0 10px;"></span><span style="font-size: 16px; color: #6b7280; font-variant-numeric: tabular-nums;">Page ${i + 1}</span></div>`;
    });
    const tocHtml = `<div style="padding: 60px 50px; background: white; min-height: 1050px; display: flex; flex-direction: column; box-sizing: border-box;"><h2 style="font-size: 32px; font-family: 'Cinzel', serif; color: #111827; margin-bottom: 40px; text-align: center;">Table of Contents</h2><div style="flex-grow: 1;">${tocRows}</div><div style="text-align: center; font-size: 10px; color: #d1d5db; margin-top: 40px;">- i -</div></div>`;
    await renderPage(tocHtml, false);
    for (const [idx, scene] of scenes.entries()) {
      setGlobalProgress(20 + (idx / scenes.length) * 75); setProgressLabel(`Rasterizing Page ${idx + 1}...`);
      const version = scene.translations[targetLang.code] || { text: scene.originalText };
      const isRtl = ['ar', 'fa', 'ur'].includes(targetLang.code);
      const displayPageTitle = version.pageTitle || scene.pageTitle || '';
      const displaySectionTitle = version.sectionTitle || scene.sectionTitle || '';
      const sceneHtml = `<div style="padding: 50px; background: white; min-height: 1050px; display: flex; flex-direction: column; box-sizing: border-box;">${displaySectionTitle ? `<div style="text-align: center; margin-bottom: 30px;"><span style="font-size: 16px; color: #10b981; font-weight: bold; border-bottom: 2px solid #ecfdf5; padding-bottom: 12px; display: inline-block; letter-spacing: 2px;">${displaySectionTitle.toUpperCase()}</span></div>` : ''}<div style="margin-bottom: 40px; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.15);">${scene.imageBase64 ? `<img src="${scene.imageBase64.startsWith('data:') ? scene.imageBase64 : `data:image/png;base64,${scene.imageBase64}`}" style="width: 100%; height: auto; display: block;" />` : ''}</div><div style="text-align: ${isRtl ? 'right' : 'left'}; direction: ${isRtl ? 'rtl' : 'ltr'}; flex-grow: 1;"><h3 style="font-size: 14px; color: #10b981; margin-bottom: 20px; font-weight: bold; letter-spacing: 1px;">PAGE ${idx + 1} ${displayPageTitle ? `— ${displayPageTitle.toUpperCase()}` : ''}</h3><p style="font-size: 22px; line-height: 1.8; color: #111827; margin: 0; font-family: inherit;">${version.text}</p></div><div style="margin-top: 40px; border-top: 1px solid #f3f4f6; padding-top: 20px; display: flex; justify-content: space-between; font-size: 10px; color: #9ca3af; font-family: 'Inter', sans-serif;"><span>${storyTitle.toUpperCase()}</span><span>DIRECTOR'S CUT • ${idx + 1}</span></div></div>`;
      await renderPage(sceneHtml, false);
    }
    document.body.removeChild(container); setStatus('idle'); return pdf;
  };

  const performExport = async (type: 'bundle' | 'pdf' | 'all' | 'youtube') => {
    setShowExportModal(false); setGlobalProgress(5); setProgressLabel("Initializing Export...");
    try {
      if (type === 'youtube') {
        setGlobalProgress(20); setProgressLabel('Generating YouTube SEO & Metadata...');
        const metadata = await generateYouTubeMetadata(storyTitle, scenes, targetLang.name);
        const blob = new Blob([metadata], { type: "text/plain" });
        const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `${storyTitle.replace(/\s+/g, '_')}_YouTube_Kit.txt`; document.body.appendChild(link); link.click(); document.body.removeChild(link); setTimeout(() => URL.revokeObjectURL(url), 100);
      }
      if (type === 'bundle' || type === 'all') {
        const zipBlob = await generateBundle();
        const zipUrl = URL.createObjectURL(zipBlob); const zipLink = document.createElement('a'); zipLink.href = zipUrl; zipLink.download = `${storyTitle.replace(/\s+/g, '_')}_Vault_Bundle.zip`; document.body.appendChild(zipLink); zipLink.click(); document.body.removeChild(zipLink); setTimeout(() => URL.revokeObjectURL(zipUrl), 100);
      }
      if (type === 'pdf' || type === 'all') {
        const pdf = await generatePDF();
        pdf.save(`${storyTitle.replace(/\s+/g, '_')}_Master_Copy.pdf`);
      }
      setProgressLabel("Export Complete!"); setGlobalProgress(100); setTimeout(() => { setGlobalProgress(0); }, 1500);
    } catch (err) {
      console.error("Export failed", err); setGlobalProgress(0); setProgressLabel('Export Error'); alert("Export failed. Please check the console for more details.");
    }
  };

  const handleExportClick = () => { setShowExportModal(true); };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0e27] via-[#1a0b2e] to-[#16213e] pb-64 relative overflow-hidden">
      <header className={`fixed top-0 left-0 right-0 z-[100] bg-[#0f0f11]/90 backdrop-blur-md border-b border-gray-800 h-16 flex items-center justify-between px-2 md:px-6 gap-2 ${isCinemaMode ? 'hidden' : ''}`}>
        <div className="flex items-center gap-2 md:gap-4 flex-shrink-0 sm:flex-1 min-w-0">
          <button onClick={() => setIsNavOpen(true)} className="p-2 text-gray-400 hover:text-white transition-colors"><Bars3BottomLeftIcon className="w-6 h-6" /></button>
          <button onClick={handleNewStory} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-wider transition-all"><PlusCircleIcon className="w-4 h-4" /><span className="hidden md:inline">New Story</span></button>
          <div className="flex items-center gap-2 group min-w-0 flex-1">
            {isEditingTitle ? <input autoFocus className="bg-gray-900 border border-emerald-500/50 rounded px-2 py-1 text-white text-sm outline-none w-full" value={storyTitle} onChange={(e) => handleTitleChange(e.target.value)} onBlur={() => setIsEditingTitle(false)} /> : <div className="flex items-center gap-2 cursor-pointer w-full overflow-hidden" onClick={() => setIsEditingTitle(true)}><h1 className="text-sm font-serif text-emerald-500 tracking-wider truncate uppercase">{storyTitle}</h1><PencilSquareIcon className="w-4 h-4 text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity" /></div>}
          </div>
        </div>
        <div className="flex-1 min-w-0 mx-2 sm:mx-4 sm:w-auto sm:flex-none">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar w-full touch-pan-x" style={{ maskImage: 'linear-gradient(to right, transparent 0%, black 10px, black calc(100% - 10px), transparent 100%)', WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 10px, black calc(100% - 10px), transparent 100%)' }}>
            <div className="flex-shrink-0 w-1"></div>
            <button onClick={() => setIsActorManagerOpen(true)} className="relative flex items-center gap-2 px-3 py-1.5 rounded-lg border bg-purple-600/10 border-purple-500/50 text-purple-400 hover:bg-purple-600/20 shadow-[0_0_15px_rgba(192,132,252,0.2)] transition-all flex-shrink-0"><IdentificationIcon className="w-4 h-4" /><span className="hidden lg:inline">CAST</span>{globalActors.length > 0 && (<span className="absolute -top-1.5 -right-1.5 bg-purple-500 text-black text-[9px] font-extrabold w-4 h-4 rounded-full flex items-center justify-center shadow-lg border border-black">{globalActors.length}</span>)}</button>
            <div className="flex items-center bg-gray-900 border border-gray-800 rounded-lg p-1 flex-shrink-0">
              <button onClick={handleExportClick} disabled={status === 'printing'} className="p-1.5 hover:bg-gray-800 text-gray-400 hover:text-white rounded transition-colors disabled:opacity-50" title="Export Options">{status === 'printing' ? <ArrowPathIcon className="w-5 h-5 animate-spin" /> : <ArrowDownTrayIcon className="w-5 h-5" />}</button>
              <label htmlFor="import-archive-input" className="p-1.5 hover:bg-gray-800 text-gray-400 hover:text-white rounded transition-colors cursor-pointer" title="Import Archive"><ArrowUpTrayIcon className="w-5 h-5" /><input id="import-archive-input" type="file" accept=".zip" className="hidden" onChange={handleImport} /></label>
            </div>
            <button onClick={handleGlobalUndo} disabled={undoStack.length === 0} className={`relative flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all text-xs font-bold flex-shrink-0 ${undoStack.length > 0 ? 'bg-amber-600/10 border-amber-500/50 text-amber-500 hover:bg-amber-600/20 shadow-[0_0_15px_rgba(245,158,11,0.2)]' : 'bg-gray-900 border-gray-800 text-gray-600 opacity-50 cursor-not-allowed'}`}><ArrowUturnLeftIcon className="w-4 h-4" /><span className="hidden lg:inline">UNDO</span>{undoStack.length > 0 && (<span className="absolute -top-1.5 -right-1.5 bg-amber-500 text-black text-[9px] font-extrabold w-4 h-4 rounded-full flex items-center justify-center shadow-lg border border-black animate-in zoom-in">{undoStack.length}</span>)}</button>
            <button onClick={handleGlobalStop} disabled={playingIndex === null && !isVideoPlaying && !isRecordingScreen && !hasActiveGeneration} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all text-xs font-bold flex-shrink-0 ${(playingIndex !== null || isVideoPlaying || isRecordingScreen || hasActiveGeneration) ? 'bg-red-600/10 border-red-500/50 text-red-500 hover:bg-red-600/20' : 'bg-gray-900 border-gray-800 text-gray-600 opacity-50 cursor-not-allowed'}`}><StopOutlineIcon className="w-4 h-4" /><span className="hidden lg:inline">STOP ALL</span></button>
            <button onClick={() => { if (isAutoplayEnabled) stopAllMedia(); setIsAutoplayEnabled(!isAutoplayEnabled); }} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all text-xs font-bold flex-shrink-0 ${isAutoplayEnabled ? 'bg-emerald-600/10 border-emerald-500/50 text-emerald-500' : 'bg-gray-900 border-gray-800 text-gray-500'}`}>{isAutoplayEnabled ? <SpeakerWaveIcon className="w-4 h-4" /> : <SpeakerXMarkIcon className="w-4 h-4" />}<span className="hidden lg:inline">AUTOPLAY</span></button>
            <button onClick={() => setImageQuality(prev => prev === 'standard' ? 'high' : 'standard')} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all text-xs font-bold flex-shrink-0 ${imageQuality === 'high' ? 'bg-purple-600/20 border-purple-500 text-purple-400' : 'bg-gray-900 border-gray-800 text-gray-500'}`} title="Image Quality: SD (Fast) / HD (High Res)"><PhotoIcon className="w-4 h-4" /><span className="hidden lg:inline">{imageQuality === 'high' ? 'HD' : 'SD'}</span></button>
            <button onClick={toggleVoiceCommandMode} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all text-xs font-bold flex-shrink-0 ${isVoiceCommandMode ? 'bg-blue-600/20 border-blue-500 text-blue-400 animate-pulse' : 'bg-gray-900 border-gray-800 text-gray-500'}`} title="Voice Commands: Say commands like 'add beach scene' or 'next page'"><MicrophoneIcon className="w-4 h-4" /><span className="hidden lg:inline">{isVoiceCommandMode ? 'LISTENING...' : 'VOICE'}</span></button>
            <button onClick={handleSelectKey} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all text-xs font-bold flex-shrink-0 ${hasApiKey ? 'bg-emerald-600/10 border-emerald-500/50 text-emerald-500' : 'bg-yellow-600/10 border-yellow-500/50 text-yellow-500'}`} title={hasApiKey ? "API Key Active" : "Set API Key"}><PlusCircleIcon className="w-4 h-4" /><span className="hidden lg:inline">KEY</span></button>
            <div className="flex-shrink-0 w-1"></div>
          </div>
        </div>
        <div className="relative flex-shrink-0 pl-1 border-l border-gray-800">
          <button onClick={() => setIsLangMenuOpen(!isLangMenuOpen)} className={`flex items-center gap-2 bg-gray-900 border border-gray-700 px-3 py-1.5 rounded-lg text-xs hover:border-emerald-500 transition-colors ${isLangMenuOpen ? 'border-emerald-500 ring-1 ring-emerald-500' : ''}`}><GlobeAltIcon className="w-4 h-4 text-emerald-500" /><span className="hidden lg:inline">{targetLang.flag} {targetLang.code.toUpperCase()}</span></button>
          {isLangMenuOpen && (
              <>
                <div className="fixed inset-0 z-[105]" onClick={() => setIsLangMenuOpen(false)}></div>
                <div className="absolute top-full right-0 mt-2 bg-gray-900 border border-gray-700 rounded-xl overflow-hidden shadow-2xl transition-all z-[110] min-w-[200px] max-h-[70vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                  <div className="px-3 py-2 bg-emerald-600/10 border-b border-gray-700">
                    <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Natural Voice</div>
                  </div>
                  {/* English with multiple voices */}
                  {SUPPORTED_LANGUAGES.filter(l => l.voiceQuality === 'neural' && l.name === 'English').map(lang => (
                    <button key={lang.code} onClick={() => { handleLanguageSelect(lang); setIsLangMenuOpen(false); }} className={`w-full text-left px-4 py-2 text-xs hover:bg-emerald-600 transition-colors flex items-center justify-between ${targetLang.code === lang.code ? 'bg-emerald-950 text-emerald-400' : 'text-gray-400'}`}>
                      <div className="flex items-center gap-2"><span>{lang.flag}</span><span>{lang.voiceLabel || lang.name}</span></div>
                    </button>
                  ))}
                  {/* Other neural languages */}
                  {SUPPORTED_LANGUAGES.filter(l => l.voiceQuality === 'neural' && l.name !== 'English').map(lang => (
                    <button key={lang.code} onClick={() => { handleLanguageSelect(lang); setIsLangMenuOpen(false); }} className={`w-full text-left px-4 py-2 text-xs hover:bg-emerald-600 transition-colors flex items-center gap-2 ${targetLang.code === lang.code ? 'bg-emerald-950 text-emerald-400' : 'text-gray-400'}`}><span>{lang.flag}</span><span>{lang.name}</span></button>
                  ))}
                  
                  <div className="px-3 py-2 bg-blue-600/10 border-b border-t border-gray-700 mt-1">
                    <div className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">Standard Voice</div>
                  </div>
                  {SUPPORTED_LANGUAGES.filter(l => l.voiceQuality === 'standard').map(lang => (
                    <button key={lang.code} onClick={() => { handleLanguageSelect(lang); setIsLangMenuOpen(false); }} className={`w-full text-left px-4 py-2 text-xs hover:bg-blue-600 transition-colors flex items-center gap-2 ${targetLang.code === lang.code ? 'bg-blue-950 text-blue-400' : 'text-gray-400'}`}><span>{lang.flag}</span><span>{lang.name}</span></button>
                  ))}
                  
                  <div className="px-3 py-2 bg-gray-700/10 border-b border-t border-gray-700 mt-1">
                    <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Voice Not Supported</div>
                  </div>
                  {SUPPORTED_LANGUAGES.filter(l => l.voiceQuality === 'none').map(lang => (
                    <button key={lang.code} onClick={() => { handleLanguageSelect(lang); setIsLangMenuOpen(false); }} className={`w-full text-left px-4 py-2 text-xs hover:bg-gray-700 transition-colors flex items-center gap-2 ${targetLang.code === lang.code ? 'bg-gray-800 text-gray-400' : 'text-gray-600'}`}><span>{lang.flag}</span><span>{lang.name}</span></button>
                  ))}
                </div>
              </>
            )}
        </div>
      </header>
      
      {/* ... (Rest of component same as before, ensuring SceneCard receives onSummonAgent and DnD logic works) */}
      <ProgressBar visible={globalProgress > 0} progress={globalProgress} label={progressLabel} />
      <StoryNav isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} scenes={scenes} onSelect={(idx) => { stopAllMedia(); document.getElementById(`scene-${scenes[idx].id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setIsNavOpen(false); }} storyTitle={storyTitle} />
      <VideoVault videos={videoSummaries} onPlay={(v) => { stopAllMedia(); setActiveVideo(v); setIsVideoPlaying(true); }} onRename={(id, t) => setVideoSummaries(prev => prev.map(v => v.id === id ? { ...v, title: t } : v))} onDelete={(id) => setVideoSummaries(prev => prev.filter(v => v.id !== id))} />
      
      <NovaActSceneCreator 
        onCreateScene={(text) => {
          const newScene: Scene = {
            id: `nova-${Date.now()}`,
            originalText: text,
            textHistory: [],
            visualSignature: {
              characterDescription: '...',
              lighting: '...',
              artStyle: currentStyle,
              currentMood: '...',
              environment: '...'
            },
            imageBase64: null,
            translations: { 'en': { text, audioBase64: null, isLoading: true } },
            isLoading: true
          };
          setScenes(prev => [...prev, newScene]);
          // Trigger generation for the new scene
          setTimeout(() => {
            handleRegenerateAll(newScene.id, text);
          }, 500);
        }}
      />

      {presentationIndex !== null && scenes[presentationIndex] && (
        <div className="fixed inset-0 z-[100] bg-black flex items-center justify-center">
          <div className="w-full h-full flex items-center justify-center p-8">
            <div className="max-w-5xl w-full">
              <SceneCard 
                scene={scenes[presentationIndex]} 
                index={presentationIndex} 
                language={targetLang.code} 
                isActive={playingIndex === presentationIndex}
                onManualPlay={() => {}}
                onRegenerateImage={() => {}}
                onUpdatePageTitle={() => {}}
                onSaveText={() => {}}
                onRegenerateVoice={() => {}}
                onDelete={() => {}}
                onPlayVideo={() => {}}
                onRegenerateImageFromText={() => {}}
                onRegenerateAll={() => {}}
                onSummonAgent={() => {}}
                onUndo={() => {}}
                onStop={() => {}}
                onClearError={() => {}}
                onSetSceneActor={() => {}}
                hasVideo={false}
              />
            </div>
          </div>
        </div>
      )}

      <main className={`pt-24 px-4 container mx-auto ${isCinemaMode && presentationIndex === null ? 'fixed inset-0 z-[100] bg-black flex items-center justify-center p-0 w-screen h-screen' : 'max-w-6xl'}`}>
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="story-board">
            {(provided) => (
              <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-4">
                {scenes.length === 0 ? (
                  <div className="text-center mt-32 space-y-8">
                    <h2 className="text-6xl font-serif text-gray-800 tracking-tighter uppercase opacity-40 animate-pulse">The Director Awaits</h2>
                    <div className="flex justify-center mt-8">
                      <button onClick={() => insertEmptyPage(0)} className="bg-emerald-600/20 hover:bg-emerald-600 p-4 rounded-full text-emerald-500 hover:text-white transition-all transform hover:scale-110 border-2 border-emerald-500 shadow-lg group relative">
                        <PlusIcon className="w-8 h-8" />
                        <span className="absolute left-1/2 -translate-x-1/2 top-full mt-3 bg-emerald-600 text-white text-xs font-bold py-2 px-3 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">INSERT FIRST PAGE</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-center -mb-4">
                        <button onClick={() => insertEmptyPage(0)} className="bg-gray-800/50 hover:bg-emerald-600 p-2 rounded-full text-gray-500 hover:text-white transition-all transform hover:scale-110 border border-gray-700 shadow-lg group relative">
                            <PlusIcon className="w-6 h-6" />
                            <span className="absolute left-1/2 -translate-x-1/2 top-full mt-2 bg-emerald-600 text-white text-[8px] font-bold py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">INSERT PAGE</span>
                        </button>
                    </div>
                    {scenes.map((scene, index) => (
                      // @ts-ignore
                      <Draggable key={scene.id} draggableId={scene.id} index={index}>
                        {(p, snapshot) => (
                          <div ref={p.innerRef} {...p.draggableProps} {...p.dragHandleProps} className={`transition-transform ${snapshot.isDragging ? 'z-[100]' : ''}`}>
                            <div id={`scene-${scene.id}`}>
                              <SceneCard 
                                scene={scene} index={index} language={targetLang.code} isActive={playingIndex === index}
                                onManualPlay={() => playingIndex === index ? stopAllMedia() : startSequentialPlay(index)}
                                onRegenerateImage={(s) => handleRegenerateImage(scene.id, s)}
                                onUpdatePageTitle={(t) => handleUpdatePageTitle(scene.id, t)}
                                onSaveText={(t) => handleSaveText(scene.id, t)}
                                onRegenerateVoice={(t) => handleRegenerateVoice(scene.id, t)}
                                onDelete={() => handleDeleteScene(scene.id)}
                                onPlayVideo={() => handlePlayVideoForScene(index)}
                                onRegenerateImageFromText={(t) => handleRegenerateImageFromText(scene.id, t)}
                                onRegenerateAll={(t) => handleRegenerateAll(scene.id, t)}
                                onSummonAgent={(scene, index) => setAgentContext({ scene, index })}
                                onUndo={() => handleRestoreText(scene.id)}
                                onStop={() => handleStopScene(scene.id)}
                                onClearError={() => setScenes(prev => prev.map(s => s.id === scene.id ? { ...s, error: undefined } : s))}
                                onSetSceneActor={(base64) => handleSetSceneActor(scene.id, base64)}
                                onUploadSceneImage={(base64) => handleUploadSceneImage(scene.id, base64)}
                                onAnalyzeImage={(base64) => handleAnalyzeSceneImage(scene.id, base64)}
                                hasVideo={videoSummaries.some(v => (v.startPage <= index && v.endPage >= index))}
                              />
                            </div>
                            <div className="flex justify-center -mt-8 mb-4">
                                <button onClick={() => insertEmptyPage(index + 1)} className="bg-gray-800/50 hover:bg-emerald-600 p-2 rounded-full text-gray-500 hover:text-white transition-all transform hover:scale-110 border border-gray-700 shadow-lg group relative">
                                    <PlusIcon className="w-6 h-6" />
                                    <span className="absolute left-1/2 -translate-x-1/2 top-full mt-2 bg-emerald-600 text-white text-[8px] font-bold py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">INSERT PAGE</span>
                                </button>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </>
                )}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      </main>
      
      {!isCinemaMode && (
        <ControlPanel 
          onAddSegment={processNewSegment} 
          onStyleChange={(s) => setCurrentStyle(s)} 
          isProcessing={isProcessing} 
          currentStyle={currentStyle} 
          isRecording={isRecording} 
          onToggleRecording={toggleRecording} 
          inputText={inputText} 
          onSetInputText={setInputText} 
          customVoiceBase64={customVoiceBase64} 
          isCustomVoiceRecording={isCustomVoiceRecording} 
          onStartCustomVoiceRecording={() => setIsCustomVoiceRecording(true)} 
          onStopCustomVoiceRecording={() => setIsCustomVoiceRecording(false)} 
          onCustomVoiceUpload={(e) => {}} 
          onClearCustomVoice={() => setCustomVoiceBase64(null)} 
          isCustomVoiceFeatureSupported={isCustomVoiceFeatureSupported} 
          onImageUpload={handleImageUpload}
          onToggleVoiceCommand={toggleVoiceCommandMode}
          isVoiceCommandMode={isVoiceCommandMode}
          customVoiceButton={
            <button
              onClick={() => setIsCustomVoiceExpanded(!isCustomVoiceExpanded)}
              className="bg-gradient-to-r from-blue-900/90 to-gray-900/90 backdrop-blur-md border border-blue-500/50 rounded-lg px-3 py-2 flex items-center gap-2 hover:from-blue-900 hover:to-gray-900 transition-all shadow-lg"
              title="Voice Customization"
            >
              <MicrophoneIcon className="w-5 h-5 text-blue-400" />
              <svg className={`w-4 h-4 text-blue-400 transition-transform ${isCustomVoiceExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          }
          customVoicePanel={isCustomVoiceExpanded ? (
            <div className="absolute bottom-full left-0 right-0 mb-2 bg-gradient-to-r from-blue-900/90 to-gray-900/90 backdrop-blur-md border border-blue-500/50 rounded-xl p-4 shadow-2xl">
              <div className="flex items-center gap-3 text-amber-400 text-sm">
                <ExclamationTriangleIcon className="w-5 h-5 flex-shrink-0" />
                <p>Voice customization is currently not supported by Amazon Nova models.</p>
              </div>
            </div>
          ) : null}
          videoToolsButton={
            <button
              onClick={() => setIsVideoToolsExpanded(!isVideoToolsExpanded)}
              className="bg-gradient-to-r from-purple-900/90 to-gray-900/90 backdrop-blur-md border border-purple-500/50 rounded-lg px-3 py-2 flex items-center gap-2 hover:from-purple-900 hover:to-gray-900 transition-all shadow-lg"
              title="Video Tools"
            >
              <FilmIcon className="w-5 h-5 text-purple-400" />
              {isRecordingScreen && <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>}
              <svg className={`w-4 h-4 text-purple-400 transition-transform ${isVideoToolsExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          }
          videoToolsPanel={isVideoToolsExpanded ? (
            <div className="absolute bottom-full left-0 right-0 mb-2 bg-gradient-to-r from-purple-900/90 to-gray-900/90 backdrop-blur-md border border-purple-500/50 rounded-xl p-4 shadow-2xl">
              <VideoGenerator scenes={scenes} storyTitle={storyTitle} language={targetLang.name} onVideoGenerated={(v) => { const s = { ...v, languageCode: targetLang.code }; setVideoSummaries(prev => [...prev, s]); setActiveVideo(s); setIsVideoPlaying(true); }} onUpdateProgress={(p, s) => { setGlobalProgress(p); setProgressLabel(s); }} onPlay={(v) => { stopAllMedia(); setActiveVideo(v); setIsVideoPlaying(true); }} onPaidKeyRequired={handleApiKeyError} onRecordStream={handleStartScreenRecording} isRecordingScreen={isRecordingScreen} onStopRecording={stopScreenRecording} onCancelRecording={cancelScreenRecording} videoTriggerCount={videoTriggerCount} />
            </div>
          ) : null}
        />
      )}
      <AgentOverlay onInjectScene={handleInjectScene} onUpdateScene={handleUpdateScene} currentStyle={currentStyle} context={agentContext} onClearContext={() => setAgentContext(null)} imageQuality={imageQuality} globalActors={globalActors} scenes={scenes} targetLang={targetLang}/>
      <ActorManager isOpen={isActorManagerOpen} onClose={() => setIsActorManagerOpen(false)} actors={globalActors} onUpdateActors={setGlobalActors} onPaidKeyRequired={handleApiKeyError} />
      <SonicBrainstorm onScenesGenerated={(scenes) => {
        setScenes(prev => [...prev, ...scenes]);
        setTimeout(() => {
          if (scenes.length > 0) {
            document.getElementById(`scene-${scenes[0].id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 100);
      }} />

      {activeVideo && <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/98 p-4"><video ref={videoRef} autoPlay controls src={activeVideo.blobUrl} className="w-full h-full object-contain" /><button onClick={() => setActiveVideo(null)} className="absolute top-6 right-6 p-3 bg-black/60 rounded-full text-white"><XMarkIcon className="w-8 h-8" /></button></div>}
      
      {showApiKeyModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#1a1a1c] border border-gray-700 p-6 rounded-2xl max-w-md w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-serif text-white flex items-center gap-2"><span>⚡</span>AWS & Nova Configuration</h3>
            <p className="text-xs text-gray-400">Configure your AWS IAM credentials and Nova model IDs for multimodal AI features</p>
            
            <div className="bg-amber-900/20 border border-amber-500/30 rounded-lg p-3 space-y-2">
              <div className="flex items-center gap-2">
                <ExclamationTriangleIcon className="w-4 h-4 text-amber-400" />
                <span className="text-amber-400 text-sm font-bold">IAM Permissions Required</span>
              </div>
              <p className="text-xs text-gray-300">Your IAM user must have these policies:</p>
              <ul className="text-xs text-gray-400 list-disc list-inside space-y-1">
                <li><strong className="text-white">bedrock:InvokeModel</strong> - For all Nova models</li>
                <li><strong className="text-white">s3:PutObject</strong> - For Nova Reel videos</li>
                <li><strong className="text-white">rekognition:DetectFaces</strong> - For actor detection</li>
              </ul>
            </div>
            
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-400 block mb-1">AWS Region</label>
                <input type="text" placeholder="e.g., us-east-1" className="w-full bg-black border border-gray-600 rounded-lg p-2 text-white outline-none focus:border-emerald-500 font-mono text-sm" value={awsRegionInput} onChange={(e) => setAwsRegionInput(e.target.value)} />
                <p className="text-[10px] text-gray-500 mt-1">Nova models available in: us-east-1, us-west-2</p>
              </div>
              
              <div>
                <label className="text-xs text-emerald-400 block mb-1 font-bold">AWS Access Key ID (Required)</label>
                <input type="password" placeholder="AKIA..." className="w-full bg-black border border-emerald-600 rounded-lg p-2 text-white outline-none focus:border-emerald-500 font-mono text-sm" value={awsAccessKeyInput} onChange={(e) => setAwsAccessKeyInput(e.target.value)} />
                <p className="text-[10px] text-gray-500 mt-1">From AWS Console → IAM → Users → Security Credentials</p>
              </div>
              <div>
                <label className="text-xs text-emerald-400 block mb-1 font-bold">AWS Secret Access Key (Required)</label>
                <input type="password" placeholder="Your AWS Secret Access Key" className="w-full bg-black border border-emerald-600 rounded-lg p-2 text-white outline-none focus:border-emerald-500 font-mono text-sm" value={awsSecretKeyInput} onChange={(e) => setAwsSecretKeyInput(e.target.value)} />
              </div>
              
              <div className="border-t border-gray-700 pt-3">
                <label className="text-xs text-gray-400 block mb-1">S3 Bucket (for Nova Reel videos)</label>
                <input type="text" placeholder="e.g., my-vivido-bucket" className="w-full bg-black border border-gray-600 rounded-lg p-2 text-white outline-none focus:border-emerald-500 font-mono text-sm" value={s3BucketInput} onChange={(e) => setS3BucketInput(e.target.value)} />
              </div>
              
              <div className="border-t border-gray-700 pt-3">
                <label className="text-xs text-gray-400 block mb-1">D-ID API Key (for video animation)</label>
                <input type="password" placeholder="Your D-ID API key" className="w-full bg-black border border-gray-600 rounded-lg p-2 text-white outline-none focus:border-emerald-500 font-mono text-sm" value={didApiKeyInput} onChange={(e) => setDidApiKeyInput(e.target.value)} />
                <p className="text-[10px] text-gray-500 mt-1">Get your API key from <a href="https://www.d-id.com/" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">D-ID Console</a></p>
              </div>
              
              <div className="border-t border-gray-700 pt-3">
                <p className="text-xs text-emerald-400 font-bold mb-2">Nova Model Configuration</p>
                <div className="space-y-2">
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1">Nova Micro (Fastest, lowest cost)</label>
                    <input type="text" placeholder="us.amazon.nova-micro-v1:0" className="w-full bg-black border border-gray-600 rounded-lg p-1.5 text-white outline-none focus:border-emerald-500 font-mono text-xs" value={novaMicroModelInput} onChange={(e) => setNovaMicroModelInput(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1">Nova Lite (Fast text generation)</label>
                    <input type="text" placeholder="us.amazon.nova-lite-v1:0" className="w-full bg-black border border-gray-600 rounded-lg p-1.5 text-white outline-none focus:border-emerald-500 font-mono text-xs" value={novaLiteModelInput} onChange={(e) => setNovaLiteModelInput(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1">Nova Pro (Multimodal: text + image analysis)</label>
                    <input type="text" placeholder="us.amazon.nova-pro-v1:0" className="w-full bg-black border border-gray-600 rounded-lg p-1.5 text-white outline-none focus:border-emerald-500 font-mono text-xs" value={novaProModelInput} onChange={(e) => setNovaProModelInput(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1">Nova Sonic (Text-to-speech)</label>
                    <input type="text" placeholder="amazon.nova-2-sonic-v1:0" className="w-full bg-black border border-gray-600 rounded-lg p-1.5 text-white outline-none focus:border-emerald-500 font-mono text-xs" value={novaSonicModelInput} onChange={(e) => setNovaSonicModelInput(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1">Nova Canvas (Image generation)</label>
                    <input type="text" placeholder="amazon.nova-canvas-v1:0" className="w-full bg-black border border-gray-600 rounded-lg p-1.5 text-white outline-none focus:border-emerald-500 font-mono text-xs" value={novaCanvasModelInput} onChange={(e) => setNovaCanvasModelInput(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1">Nova Reel (Video generation)</label>
                    <input type="text" placeholder="amazon.nova-reel-v1:0" className="w-full bg-black border border-gray-600 rounded-lg p-1.5 text-white outline-none focus:border-emerald-500 font-mono text-xs" value={novaReelModelInput} onChange={(e) => setNovaReelModelInput(e.target.value)} />
                  </div>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setShowApiKeyModal(false)} className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-white uppercase tracking-widest transition-colors">Cancel</button>
              <button onClick={handleSaveApiKey} className="px-6 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-widest shadow-lg shadow-emerald-900/20 transition-all hover:scale-[1.02]">Save Configuration</button>
            </div>
          </div>
        </div>
      )}

      {showNewStoryConfirmModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#1a1a1c] border border-gray-700 p-6 rounded-2xl max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-lg font-serif text-white">Confirm New Story?</h3>
            <p className="text-gray-400 text-sm">Are you sure you want to start a new story? All unsaved progress will be lost.</p>
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setShowNewStoryConfirmModal(false)} className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-white uppercase tracking-widest transition-colors">Cancel</button>
              <button onClick={confirmAndResetNewStory} className="px-6 py-3 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-widest shadow-lg shadow-red-900/20 transition-all hover:scale-[1.02]">Start New Story</button>
            </div>
          </div>
        </div>
      )}

      {showLangModal && pendingLang && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#1a1a1c] border border-gray-700 p-6 rounded-2xl max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <LanguageIcon className="w-6 h-6 text-emerald-500" />
              <h3 className="text-lg font-serif text-white">Translation Options</h3>
            </div>
            <p className="text-gray-400 text-sm">
              How would you like to translate your story into <strong>{pendingLang.name}</strong>?
            </p>
            
            <div className="space-y-3 pt-2">
              <button onClick={() => executeTranslation('all')} className="w-full flex items-center justify-between p-3 bg-gray-800 hover:bg-emerald-900/30 border border-gray-700 hover:border-emerald-500 rounded-lg text-left transition-all group">
                <div>
                  <div className="text-xs font-bold text-white uppercase tracking-wider">Translate All Pages</div>
                  <div className="text-[10px] text-gray-500">The entire story arc will be localized.</div>
                </div>
                <div className="text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity">
                  <PlusCircleIcon className="w-5 h-5" />
                </div>
              </button>

              <button onClick={() => executeTranslation('range', langRangeStart - 1, langRangeEnd - 1)} className="w-full p-3 bg-gray-800 hover:bg-emerald-900/30 border border-gray-700 hover:border-emerald-500 rounded-lg text-left transition-all group">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-xs font-bold text-white uppercase tracking-wider">Translate Range</div>
                    <div className="text-[10px] text-gray-500">Localize specific pages in the narrative.</div>
                  </div>
                </div>
                <div className="flex items-center gap-4 px-2 py-2 bg-black/40 rounded-lg border border-gray-700/50" onClick={(e) => e.stopPropagation()}>
                   <div className="flex flex-col gap-1">
                      <label className="text-[8px] text-gray-500 uppercase font-bold">Start Page</label>
                      <input type="number" min="1" max={scenes.length} value={langRangeStart} onChange={(e) => setLangRangeStart(Number(e.target.value))} className="w-16 bg-gray-900 border border-gray-700 rounded p-1 text-xs text-white outline-none focus:border-emerald-500" />
                   </div>
                   <div className="flex flex-col gap-1">
                      <label className="text-[8px] text-gray-500 uppercase font-bold">End Page</label>
                      <input type="number" min="1" max={scenes.length} value={langRangeEnd} onChange={(e) => setLangRangeEnd(Number(e.target.value))} className="w-16 bg-gray-900 border border-gray-700 rounded p-1 text-xs text-white outline-none focus:border-emerald-500" />
                   </div>
                </div>
              </button>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-gray-800">
              <button onClick={() => { setShowLangModal(false); setPendingLang(null); }} className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-white uppercase tracking-widest transition-colors">Skip</button>
              <button onClick={() => executeTranslation('all', 0, 0, true)} className="px-4 py-2 text-xs font-bold text-emerald-500 hover:text-emerald-400 uppercase tracking-widest transition-colors flex items-center gap-2">
                <ArrowPathIcon className="w-4 h-4" />
                Force Refresh All
              </button>
            </div>
          </div>
        </div>
      )}

      {showExportModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={() => setShowExportModal(false)}>
          <div className="bg-[#1a1a1c] border border-gray-700 p-6 rounded-2xl max-w-md w-full shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-2">
              <ArrowDownTrayIcon className="w-6 h-6 text-emerald-500" />
              <h3 className="text-lg font-serif text-white">Export Options</h3>
            </div>
            <p className="text-gray-400 text-xs leading-relaxed">
              Choose your preferred format for "{storyTitle}".
            </p>
            
            <div className="space-y-3 pt-2">
              <button 
                onClick={() => performExport('bundle')} 
                className="w-full flex flex-col gap-2 p-3 bg-gray-800 hover:bg-emerald-900/30 border border-gray-700 hover:border-emerald-500 rounded-lg text-left transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gray-900 rounded-lg text-gray-400 group-hover:text-emerald-400 border border-gray-800 group-hover:border-emerald-500/30">
                    <ArchiveBoxIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white uppercase tracking-wider">Project Bundle</div>
                    <div className="text-[10px] text-gray-500">JSON Data + Assets (ZIP)</div>
                  </div>
                </div>
                {/* Checkbox for Youtube Metadata in Bundle */}
                <div className="flex items-center gap-2 ml-1 mt-1" onClick={(e) => e.stopPropagation()}>
                  <input 
                    type="checkbox" 
                    id="includeYoutube" 
                    checked={includeYoutubeMetadata} 
                    onChange={(e) => setIncludeYoutubeMetadata(e.target.checked)}
                    className="w-3 h-3 rounded border-gray-600 text-emerald-600 focus:ring-emerald-500 bg-gray-700 cursor-pointer"
                  />
                  <label htmlFor="includeYoutube" className="text-[10px] text-gray-400 cursor-pointer hover:text-gray-300">
                    Include AI-Generated YouTube Metadata
                  </label>
                </div>
              </button>

              <button 
                onClick={() => performExport('pdf')} 
                className="w-full flex items-center gap-3 p-3 bg-gray-800 hover:bg-emerald-900/30 border border-gray-700 hover:border-emerald-500 rounded-lg text-left transition-all group"
              >
                <div className="p-2 bg-gray-900 rounded-lg text-gray-400 group-hover:text-emerald-400 border border-gray-800 group-hover:border-emerald-500/30">
                  <DocumentTextIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white uppercase tracking-wider">Visual Script</div>
                  <div className="text-[10px] text-gray-500">High-Res Document (PDF)</div>
                </div>
              </button>

              <button 
                onClick={() => performExport('youtube')} 
                className="w-full flex items-center gap-3 p-3 bg-gray-800 hover:bg-emerald-900/30 border border-gray-700 hover:border-emerald-500 rounded-lg text-left transition-all group"
              >
                <div className="p-2 bg-gray-900 rounded-lg text-gray-400 group-hover:text-emerald-400 border border-gray-800 group-hover:border-emerald-500/30">
                  <FilmIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white uppercase tracking-wider">YouTube Kit</div>
                  <div className="text-[10px] text-gray-500">SEO Metadata & Transcripts (TXT)</div>
                </div>
              </button>

              <button 
                onClick={() => performExport('all')} 
                className="w-full flex items-center gap-3 p-3 bg-gray-800 hover:bg-emerald-900/30 border border-gray-700 hover:border-emerald-500 rounded-lg text-left transition-all group"
              >
                <div className="p-2 bg-gray-900 rounded-lg text-gray-400 group-hover:text-emerald-400 border border-gray-800 group-hover:border-emerald-500/30">
                  <RectangleStackIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white uppercase tracking-wider">Everything</div>
                  <div className="text-[10px] text-gray-500">Bundle + PDF</div>
                </div>
              </button>
            </div>

            <div className="flex justify-end pt-2">
              <button 
                onClick={() => setShowExportModal(false)} 
                className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-white uppercase tracking-widest transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
