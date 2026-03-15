
import React, { useRef, useState, useEffect } from 'react';
import { PRESET_STYLES } from '../types';
import { playAudio } from '../utils/audioUtils'; // Import playAudio utility
import { 
  PaperAirplaneIcon, 
  PaintBrushIcon, 
  SparklesIcon, 
  ChevronLeftIcon, 
  ChevronRightIcon,
  TagIcon,
  HashtagIcon,
  BoltIcon,
  MicrophoneIcon,
  StopCircleIcon,
  MusicalNoteIcon,
  PlusIcon,
  TrashIcon,
  ArrowUpTrayIcon,
  ExclamationCircleIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  PhotoIcon
} from '@heroicons/react/24/solid';

interface ControlPanelProps {
  onAddSegment: (text: string, sectionTitle?: string, pageTitle?: string, isMarathon?: boolean) => void;
  onStyleChange: (style: string) => void;
  isProcessing: boolean;
  currentStyle: string;
  // Voice input props (for transcription)
  isRecording: boolean;
  onToggleRecording: () => void;
  inputText: string;
  onSetInputText: (text: string) => void;
  // Custom Voice props (for TTS generation)
  customVoiceBase64: string | null;
  isCustomVoiceRecording: boolean;
  onStartCustomVoiceRecording: () => void;
  onStopCustomVoiceRecording: () => void;
  onCustomVoiceUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onClearCustomVoice: () => void;
  isCustomVoiceFeatureSupported: boolean; // New prop for feature flag
  onImageUpload: (file: File) => void;
  customVoiceButton?: React.ReactNode;
  customVoicePanel?: React.ReactNode;
  videoToolsButton?: React.ReactNode;
  videoToolsPanel?: React.ReactNode;
  onToggleVoiceCommand?: () => void;
  isVoiceCommandMode?: boolean;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({ 
  onAddSegment, 
  onStyleChange, 
  isProcessing,
  currentStyle,
  isRecording,
  onToggleRecording,
  inputText,
  onSetInputText,
  customVoiceBase64,
  isCustomVoiceRecording,
  onStartCustomVoiceRecording,
  onStopCustomVoiceRecording,
  onCustomVoiceUpload,
  onClearCustomVoice,
  isCustomVoiceFeatureSupported, // Destructure the new prop
  onImageUpload,
  customVoiceButton,
  customVoicePanel,
  videoToolsButton,
  videoToolsPanel,
  onToggleVoiceCommand,
  isVoiceCommandMode
}) => {
  const [pageTitle, setPageTitle] = useState('');
  const [sectionTitle, setSectionTitle] = useState('');
  const [styleInput, setStyleInput] = useState('');
  const [isMarathonEnabled, setIsMarathonEnabled] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true); // State for collapsible panel
  
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const customVoiceFileInputRef = useRef<HTMLInputElement>(null);

  // Auto-collapse on small vertical screens (e.g. mobile landscape) - RUN ONCE
  useEffect(() => {
    if (window.innerHeight < 640) {
      setIsExpanded(false);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputText.trim()) {
      onAddSegment(
        inputText, 
        sectionTitle.trim() || undefined, 
        pageTitle.trim() || undefined,
        isMarathonEnabled
      );
      onSetInputText('');
      setPageTitle('');
      setSectionTitle('');
    }
  };

  const handleStyleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (styleInput.trim()) {
      onStyleChange(styleInput);
      setStyleInput('');
    }
  };

  const scroll = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const amount = 300;
      scrollContainerRef.current.scrollBy({
        left: direction === 'left' ? -amount : amount,
        behavior: 'smooth'
      });
    }
  };

  const handlePlayCustomVoice = () => {
    if (customVoiceBase64) {
      playAudio(customVoiceBase64);
    }
  };

  // Reorder PRESET_STYLES to move Pixar 3D to the front for correct highlighting behavior
  const orderedStyles = [...PRESET_STYLES];
  const pixarIndex = orderedStyles.findIndex(s => s.name === 'Pixar 3D');
  if (pixarIndex > -1) {
    const [pixar] = orderedStyles.splice(pixarIndex, 1);
    orderedStyles.unshift(pixar);
  }

  return (
    <div className={`fixed bottom-0 left-0 right-0 z-50 transition-all duration-300 ${isExpanded ? 'pt-8 md:pt-12 bg-gradient-to-t from-black via-[#0f0f11] to-transparent p-2 md:p-4' : 'p-2 bg-[#0f0f11] border-t border-gray-800'}`}>
      {/* Vivido AI Nova Edition Branding */}
      <div className="absolute bottom-4 left-4 flex flex-col pointer-events-none select-none">
        <div className="text-white font-bold text-lg tracking-wider" style={{ textShadow: '0 0 20px rgba(16, 185, 129, 0.6)' }}>
          VIVIDO AI
        </div>
        <div className="text-emerald-400 text-xs font-semibold tracking-widest" style={{ textShadow: '0 0 15px rgba(16, 185, 129, 0.8)' }}>
          NOVA EDITION
        </div>
      </div>
      
      <div className="max-w-6xl mx-auto space-y-4 relative">
        
        {/* Collapse Toggle - Positioned safely within view */}
        <div className="absolute left-0 right-0 -top-8 md:-top-10 flex justify-center z-50 pointer-events-none">
            <button 
              onClick={() => setIsExpanded(!isExpanded)}
              className="bg-[#1a1a1c] border border-gray-700 rounded-full p-2 shadow-lg text-gray-400 hover:text-white transition-colors pointer-events-auto"
              title={isExpanded ? "Collapse Controls" : "Expand Controls"}
            >
              {isExpanded ? <ChevronDownIcon className="w-4 h-4" /> : <ChevronUpIcon className="w-4 h-4" />}
            </button>
        </div>

        {/* Collapsible Content Wrapper with Max Height for Landscape */}
        <div className={`space-y-4 transition-all duration-300 overflow-hidden ${isExpanded ? 'max-h-[50vh] md:max-h-[500px] opacity-100 overflow-y-auto no-scrollbar' : 'max-h-0 opacity-0'}`}>
          
          {/* Style Selection Area */}
          <div className="flex flex-col gap-3 pt-2">
            <div className="relative group">
              <div className="flex items-center gap-2">
                <div className="flex-shrink-0 bg-emerald-600/20 border border-emerald-500/30 rounded-full px-3 py-1 flex items-center gap-2 text-[10px] text-emerald-400 font-bold uppercase tracking-widest mr-2">
                  <SparklesIcon className="w-3 h-3" />
                  PIVOT:
                </div>
                
                <button 
                  onClick={() => scroll('left')}
                  className="p-1 text-gray-400 hover:text-white bg-gray-900 border border-gray-800 rounded-full flex-shrink-0"
                  title="Scroll Left"
                >
                  <ChevronLeftIcon className="w-4 h-4" />
                </button>

                <div 
                  ref={scrollContainerRef}
                  className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar flex-1 mask-linear-fade"
                >
                  {orderedStyles.map((style) => (
                    <button
                      key={style.name}
                      onClick={() => onStyleChange(style.name)}
                      className={`flex-shrink-0 px-3 py-1 rounded-full text-[11px] font-medium transition-all border ${
                        currentStyle === style.name 
                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-lg shadow-emerald-900/40' 
                        : 'bg-gray-900/50 border-gray-800 text-gray-400 hover:border-gray-600 hover:text-gray-200'
                      }`}
                    >
                      <span className="mr-1.5">{style.icon}</span>
                      {style.name}
                    </button>
                  ))}
                  <div className="flex-shrink-0 w-32 h-1"></div>
                </div>

                <button 
                  onClick={() => scroll('right')}
                  className="p-1 text-gray-400 hover:text-white bg-gray-900 border border-gray-800 rounded-full flex-shrink-0"
                  title="Scroll Right"
                >
                  <ChevronRightIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Metadata Inputs & Marathon Toggle */}
            <div className="flex flex-wrap items-center gap-3 justify-between">
              <div className="flex flex-wrap items-center gap-2 md:gap-3 flex-1">
                <div className="flex items-center gap-2 bg-gray-900/80 backdrop-blur border border-gray-800 rounded-lg px-2 md:px-3 py-1.5 focus-within:border-emerald-500 transition-all">
                  <HashtagIcon className="w-3 h-3 text-gray-500" />
                  <input 
                    type="text"
                    placeholder="Section"
                    className="bg-transparent border-none outline-none text-[11px] text-white placeholder-gray-600 w-16 md:w-28"
                    value={sectionTitle}
                    onChange={(e) => setSectionTitle(e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2 bg-gray-900/80 backdrop-blur border border-gray-800 rounded-lg px-2 md:px-3 py-1.5 focus-within:border-emerald-500 transition-all">
                  <TagIcon className="w-3 h-3 text-gray-500" />
                  <input 
                    type="text"
                    placeholder="Page"
                    className="bg-transparent border-none outline-none text-[11px] text-white placeholder-gray-600 w-16 md:w-28"
                    value={pageTitle}
                    onChange={(e) => setPageTitle(e.target.value)}
                  />
                </div>
                
                <button 
                  type="button"
                  onClick={() => setIsMarathonEnabled(!isMarathonEnabled)}
                  className={`flex items-center gap-2 px-3 md:px-4 py-1.5 rounded-full border text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap ${
                    isMarathonEnabled 
                    ? 'bg-purple-600 border-purple-400 text-white shadow-lg shadow-purple-900/40' 
                    : 'bg-gray-900 border-gray-800 text-gray-500 hover:border-gray-600'
                  }`}
                >
                  <BoltIcon className={`w-3 h-3 ${isMarathonEnabled ? 'animate-pulse' : ''}`} />
                  <span className="hidden sm:inline">Create Your Imagination</span>
                  <span className="sm:hidden">Imagine</span>
                </button>
              </div>

              <form onSubmit={handleStyleUpdate} className="flex items-center gap-2 bg-black/80 backdrop-blur border border-gray-700 rounded-full px-3 md:px-4 py-2 shadow-lg transition-all focus-within:border-emerald-500 mt-2 md:mt-0 w-full md:w-auto">
                  <PaintBrushIcon className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <input 
                    type="text" 
                    placeholder={`Vibe: ${currentStyle}`} 
                    value={styleInput}
                    onChange={(e) => setStyleInput(e.target.value)}
                    className="bg-transparent border-none outline-none text-xs text-white placeholder-gray-500 w-full md:w-32 focus:w-full md:focus:w-64 transition-all"
                  />
                  <button type="submit" className="text-xs text-emerald-500 font-bold hover:text-emerald-400 uppercase tracking-tighter flex-shrink-0">Pivot</button>
              </form>
            </div>
          </div>
        </div>

        {/* Main Input */}
        <form onSubmit={handleSubmit} className="relative group mt-2">
          <div className={`absolute -inset-0.5 bg-gradient-to-r ${isRecording ? 'from-red-600 via-rose-600 to-red-600' : isMarathonEnabled ? 'from-purple-600 to-emerald-600' : 'from-emerald-600 to-purple-600'} rounded-xl opacity-20 group-focus-within:opacity-100 transition duration-500 blur`}></div>
          <div className="relative flex items-center bg-[#1a1a1c] border border-gray-800 rounded-xl overflow-hidden focus-within:border-gray-600">
             <button 
              type="button"
              onClick={onToggleVoiceCommand}
              disabled={isProcessing}
              className={`px-4 md:px-6 py-4 disabled:opacity-20 transition-all transform hover:scale-110 active:scale-95 self-stretch flex-shrink-0 ${isVoiceCommandMode ? 'text-blue-500 animate-pulse' : 'text-gray-500 hover:text-white'}`}
              title="Voice Commands: Say 'add beach scene' or 'next page'"
            >
              {isVoiceCommandMode ? <StopCircleIcon className="w-6 h-6" /> : <MicrophoneIcon className="w-6 h-6" />}
            </button>
            
            <label className={`px-3 py-4 cursor-pointer transition-all transform hover:scale-110 active:scale-95 self-stretch flex items-center flex-shrink-0 ${isProcessing || isRecording ? 'opacity-20 pointer-events-none' : 'text-gray-500 hover:text-white'}`} title="Upload Image for Scene Analysis">
              <PhotoIcon className="w-6 h-6" />
              <input 
                type="file" 
                accept="image/*" 
                className="hidden" 
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImageUpload(file);
                    e.target.value = ''; // Reset input
                  }
                }}
                disabled={isProcessing || isRecording}
              />
            </label>

            <textarea
              rows={1}
              value={inputText}
              onChange={(e) => onSetInputText(e.target.value)}
              disabled={isProcessing || isRecording || isCustomVoiceRecording} // Disable if custom voice recording is active
              placeholder={
                isProcessing 
                  ? "The Director is working..." 
                  : isRecording
                  ? "Listening for your story..." // Correct placeholder for Live API transcription
                  : isMarathonEnabled 
                    ? "Enter a story concept for multiple scenes..." 
                    : "Write the next scene..."
              }
              className="flex-1 bg-transparent text-white pl-2 pr-6 py-4 outline-none placeholder-gray-600 disabled:opacity-50 font-serif text-lg resize-none min-h-[56px] max-h-32"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
            />
            {customVoiceButton && (
              <div className="self-end pb-2">
                {customVoiceButton}
              </div>
            )}
            {videoToolsButton && (
              <div className="self-end pb-2">
                {videoToolsButton}
              </div>
            )}
            <button 
              type="submit" 
              disabled={isProcessing || !inputText.trim() || isRecording || isCustomVoiceRecording} // Disable if custom voice recording is active
              className={`px-4 md:px-6 py-4 disabled:opacity-20 transition-all transform -rotate-45 hover:scale-110 active:scale-95 self-end ${isMarathonEnabled ? 'text-purple-500' : 'text-emerald-500'}`}
            >
              <PaperAirplaneIcon className="w-6 h-6" />
            </button>
          </div>
          {customVoicePanel}
          {videoToolsPanel}
        </form>
      </div>
    </div>
  );
};
