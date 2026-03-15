
import { Scene, PRESET_STYLES } from '../types';
import { SpeakerWaveIcon, PhotoIcon, ExclamationCircleIcon, ChevronDoubleRightIcon, StopIcon, SparklesIcon, XMarkIcon, PencilSquareIcon, CheckIcon, CpuChipIcon, TrashIcon, ArrowUturnLeftIcon, ArrowPathIcon, UserCircleIcon, FilmIcon, ExclamationTriangleIcon } from '@heroicons/react/24/solid';
import React, { useState, useRef, useEffect } from 'react';

interface SceneCardProps {
  scene: Scene;
  index: number;
  language: string;
  isActive?: boolean;
  onManualPlay?: () => void;
  onNext?: () => void;
  onRegenerateImage?: (style: string) => void;
  onUpdatePageTitle?: (newTitle: string) => void;
  onSaveText?: (newText: string) => void;
  onRegenerateVoice?: (newText: string) => void;
  onRegenerateImageFromText?: (newText: string) => void;
  onRegenerateAll?: (newText: string) => void;
  onSummonAgent?: (scene: Scene, index: number) => void;
  onDelete?: () => void;
  onUndo?: () => void;
  onStop?: () => void;
  onClearError?: () => void;
  onSetSceneActor?: (imageBase64: string) => void;
  onUploadSceneImage?: (imageBase64: string) => void;
  onAnalyzeImage?: (imageBase64: string) => Promise<string>;
  onPlayVideo?: () => void;
  hasVideo?: boolean;
  hasNext?: boolean;
  isCinemaMode?: boolean;
}

export const SceneCard: React.FC<SceneCardProps> = ({ 
  scene, 
  index, 
  language, 
  isActive, 
  onManualPlay, 
  onNext, 
  onRegenerateImage,
  onUpdatePageTitle,
  onSaveText,
  onRegenerateVoice,
  onRegenerateImageFromText,
  onRegenerateAll,
  onSummonAgent,
  onDelete,
  onUndo,
  onStop,
  onClearError,
  onSetSceneActor,
  onUploadSceneImage,
  onAnalyzeImage,
  onPlayVideo,
  hasVideo,
  hasNext,
  isCinemaMode = false
}) => {
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [showAnalysisModal, setShowAnalysisModal] = useState(false);
  const [analyzedText, setAnalyzedText] = useState('');
  const version = scene.translations[language] || { text: scene.originalText, audioBase64: null, isLoading: true };

  const displayPageTitle = version.pageTitle || scene.pageTitle || '';
  const displaySectionTitle = version.sectionTitle || scene.sectionTitle || '';

  const [isEditingPageTitle, setIsEditingPageTitle] = useState(false);
  const [editedPageTitle, setEditedPageTitle] = useState(displayPageTitle);
  
  const [isEditingText, setIsEditingText] = useState(false);
  const [editedText, setEditedText] = useState(version.text);
  
  const [isDeleting, setIsDeleting] = useState(false);
  
  const titleInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLTextAreaElement>(null);
  const editContainerRef = useRef<HTMLDivElement>(null);
  const actorFileInputRef = useRef<HTMLInputElement>(null);
  const imageUploadInputRef = useRef<HTMLInputElement>(null);

  const isRtl = language === 'ar' || language === 'fa' || language === 'ur';
  const isImageBusy = scene.isLoading || scene.isImageLoading;
  
  // Only consider text busy if it's loading AND there's actual content to load or translate.
  // Empty text usually means a manually inserted page waiting for input.
  const isTextBusy = version.isLoading && (!!version.text || !!scene.originalText);

  useEffect(() => {
    setEditedPageTitle(displayPageTitle);
  }, [displayPageTitle]);

  useEffect(() => {
    if (!isEditingText) {
      setEditedText(version.text || scene.originalText);
    }
  }, [version.text, scene.originalText, isEditingText]); 

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        isEditingText && 
        editContainerRef.current && 
        !editContainerRef.current.contains(event.target as Node)
      ) {
        setEditedText(version.text || scene.originalText); 
        setIsEditingText(false);
      }
    };

    if (isEditingText) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isEditingText, version.text, scene.originalText]);

  const handleRegenerate = (style: string) => {
    if (onRegenerateImage) onRegenerateImage(style);
    setShowStyleMenu(false);
  };

  const handleAnalyzeImage = async () => {
    if (!scene.imageBase64 || !onAnalyzeImage) return;
    
    setIsAnalyzingImage(true);
    try {
      const imageData = scene.imageBase64.startsWith('data:') 
        ? scene.imageBase64.split(',')[1] 
        : scene.imageBase64;
      
      const result = await onAnalyzeImage(imageData);
      setAnalyzedText(result);
      setShowAnalysisModal(true);
    } catch (error: any) {
      alert(`Image analysis failed: ${error.message || 'Unknown error'}`);
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  const handleAcceptAnalysis = () => {
    setEditedText(analyzedText);
    if (onSaveText) {
      onSaveText(analyzedText);
    }
    setShowAnalysisModal(false);
    setAnalyzedText('');
  };

  const handleRejectAnalysis = () => {
    setShowAnalysisModal(false);
    setAnalyzedText('');
  };

  const handleSavePageTitle = () => {
    if (onUpdatePageTitle && editedPageTitle !== displayPageTitle) {
      onUpdatePageTitle(editedPageTitle);
    }
    setIsEditingPageTitle(false);
  };

  const handleAction = (action?: (text: string) => void) => {
    if (action) { 
      action(editedText);
    }
    setIsEditingText(false); 
  };

  const cancelEditText = () => {
    setEditedText(version.text || scene.originalText); 
    setIsEditingText(false);
  };

  const handleActorUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && onSetSceneActor) {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64String = (reader.result as string).split(',')[1];
            onSetSceneActor(base64String);
        };
        reader.readAsDataURL(file);
    }
    if (event.target) event.target.value = '';
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && onUploadSceneImage) {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64String = (reader.result as string);
            onUploadSceneImage(base64String);
        };
        reader.readAsDataURL(file);
    }
    if (event.target) event.target.value = '';
  };

  return (
    <div className={`w-full ${isCinemaMode ? 'max-w-5xl' : 'max-w-6xl mx-auto mb-16'} transition-all duration-700 ${isActive && !isCinemaMode ? 'scale-[1.02]' : ''} ${!isActive && !isCinemaMode ? 'opacity-90 grayscale-[0.2]' : ''}`}>
      
      {displaySectionTitle && !isCinemaMode && (
        <div className="mb-6 flex items-center gap-4">
          <div className="h-[1px] flex-1 bg-gray-800"></div>
          <h2 className="text-xs font-mono text-emerald-600 tracking-[0.3em] uppercase whitespace-nowrap">{displaySectionTitle}</h2>
          <div className="h-[1px] flex-1 bg-gray-800"></div>
        </div>
      )}

      <div className={`bg-[#1a1a1c] overflow-hidden ${isCinemaMode ? 'rounded-3xl border-0 shadow-[0_0_50px_rgba(0,0,0,0.5)]' : `border rounded-2xl shadow-2xl ${isActive ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-emerald-500/20' : 'border-gray-800'}`} transition-all`}>
        
        {/* Image Section */}
        <div className="relative aspect-video bg-black group overflow-hidden">
          {isImageBusy ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-emerald-400 space-y-4 bg-black/40 backdrop-blur-sm z-10">
               <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
               <p className="text-sm font-mono tracking-widest uppercase animate-pulse">
                {scene.isImageLoading ? 'RE-PAINTING...' : `PAINTING PAGE ${index + 1}...`}
               </p>
               {onStop && (
                 <button 
                   onClick={(e) => { e.stopPropagation(); onStop(); }}
                   className="mt-2 px-4 py-2 bg-red-600/80 hover:bg-red-500 text-white text-[10px] font-bold uppercase tracking-widest rounded-lg transition-colors flex items-center gap-2 border border-red-500/50 shadow-lg"
                 >
                   <StopIcon className="w-4 h-4" />
                   Stop Generation
                 </button>
               )}
            </div>
          ) : (
            <>
              {scene.imageBase64 ? (
                <img 
                  key={`${scene.id}-${scene.imageBase64.substring(0, 50)}`}
                  src={scene.imageBase64.startsWith('data:') ? scene.imageBase64 : `data:image/png;base64,${scene.imageBase64}`} 
                  alt={displayPageTitle || `Scene ${index + 1}`}
                  className="w-full h-full object-contain bg-[#0a0a0b] animate-in fade-in duration-500" 
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-700 space-y-3 p-4">
                  <PhotoIcon className="w-16 h-16 opacity-20" />
                  <p className="text-xs uppercase tracking-widest opacity-50">No Visual Data</p>
                  {scene.error && (
                    <div className="flex items-center gap-2 text-red-500 px-4 text-center mt-2 bg-red-950/50 border border-red-500/20 py-2 rounded-lg">
                      <ExclamationTriangleIcon className="w-4 h-4 flex-shrink-0" />
                      <span className="text-[10px] font-bold uppercase tracking-tighter">{scene.error}</span>
                    </div>
                  )}
                </div>
              )}
              
              {!isCinemaMode && <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 pointer-events-none"></div>}
              
              {/* Error Overlay if image exists but last regeneration failed */}
              {scene.error && scene.imageBase64 && !isCinemaMode && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm z-10 p-4">
                   <div className="flex flex-col items-center gap-3">
                     <div className="flex items-center gap-2 text-red-500 px-4 text-center bg-red-950/50 border border-red-500/20 py-2 rounded-lg">
                        <ExclamationTriangleIcon className="w-5 h-5 flex-shrink-0" />
                        <span className="text-xs font-bold uppercase tracking-tight">{scene.error}</span>
                      </div>
                      {onClearError && (
                        <button
                          onClick={onClearError}
                          className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-white text-[10px] font-bold uppercase tracking-wider rounded-lg transition-colors"
                        >
                          Dismiss
                        </button>
                      )}
                   </div>
                </div>
              )}
              
              {/* Controls - Always visible on hover, stop button always visible when active */}
              {!isCinemaMode && (
                <div className={`absolute top-4 right-4 z-20 flex flex-col gap-2 pointer-events-auto transition-opacity ${
                  (isImageBusy || isTextBusy) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}>
                {/* Stop button - always visible when onStop is available */}
                {onStop && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); onStop(); }}
                    disabled={!isImageBusy && !isTextBusy}
                    className={`px-3 py-2 rounded-full shadow-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-all ${
                      isImageBusy || isTextBusy 
                        ? 'bg-red-600/90 hover:bg-red-500 text-white animate-pulse' 
                        : 'bg-gray-800/50 text-gray-600 cursor-not-allowed opacity-50'
                    }`}
                    title={isImageBusy || isTextBusy ? "Stop ongoing generation" : "No active generation"}
                  >
                    <StopIcon className="w-4 h-4" />
                    <span>Stop</span>
                  </button>
                )}
                {!showStyleMenu ? (
                  <>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setShowStyleMenu(true); }}
                      className="bg-emerald-600/90 hover:bg-emerald-500 text-white p-2 rounded-full shadow-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-transform hover:scale-110"
                      title="Generate or Regenerate Image"
                    >
                      <SparklesIcon className="w-4 h-4" />
                      <span>{scene.imageBase64 ? 'Regenerate' : 'Generate'}</span>
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); imageUploadInputRef.current?.click(); }}
                      className="bg-yellow-500/90 hover:bg-yellow-400 text-black p-2 rounded-full shadow-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-transform hover:scale-110"
                      title="Upload custom image for this scene"
                    >
                      <PhotoIcon className="w-4 h-4" />
                      <span>Upload Image</span>
                      <input ref={imageUploadInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleAnalyzeImage(); }}
                      disabled={!scene.imageBase64 || isAnalyzingImage}
                      className="bg-cyan-500/90 hover:bg-cyan-400 text-white p-2 rounded-full shadow-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-transform hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Analyze image and extract scene description"
                    >
                      <SparklesIcon className={`w-4 h-4 ${isAnalyzingImage ? 'animate-spin' : ''}`} />
                      <span>{isAnalyzingImage ? 'Analyzing...' : 'Analyze Image'}</span>
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); actorFileInputRef.current?.click(); }}
                      className="bg-purple-500/90 hover:bg-purple-400 text-white p-2 rounded-full shadow-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-transform hover:scale-110"
                      title="Personalize with actor reference"
                    >
                      <UserCircleIcon className="w-4 h-4" />
                      <span>Personalize</span>
                      <input ref={actorFileInputRef} type="file" accept="image/*" className="hidden" onChange={handleActorUpload} />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); onSummonAgent && onSummonAgent(scene, index); }}
                      className="bg-purple-600/90 hover:bg-purple-500 text-white p-2 rounded-full shadow-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-transform hover:scale-110"
                    >
                      <CpuChipIcon className="w-4 h-4" />
                      <span>Agent Muse</span>
                    </button>
                    {hasVideo && (
                      <button 
                        onClick={(e) => { e.stopPropagation(); onPlayVideo && onPlayVideo(); }}
                        className="bg-red-600/90 hover:bg-red-500 text-white p-2 rounded-full shadow-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-transform hover:scale-110 animate-in zoom-in duration-300"
                      >
                        <FilmIcon className="w-4 h-4" />
                        <span>Play Video</span>
                      </button>
                    )}
                  </>
                ) : (
                  <div className="bg-black/90 border border-emerald-500/50 rounded-xl p-3 shadow-2xl flex flex-col gap-2 max-w-[200px] backdrop-blur-md pointer-events-auto" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-between items-center mb-1">
                       <span className="text-[9px] text-emerald-400 font-mono tracking-widest uppercase">Choose Style</span>
                       <button onClick={(e) => { e.stopPropagation(); setShowStyleMenu(false); }}><XMarkIcon className="w-4 h-4 text-gray-500 hover:text-white" /></button>
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {PRESET_STYLES.map(style => (
                        <button 
                          key={style.name}
                          onClick={(e) => { e.stopPropagation(); handleRegenerate(style.name); }}
                          className="text-left px-2 py-1.5 rounded text-[10px] text-gray-300 hover:bg-emerald-600/30 hover:text-white transition-colors flex items-center gap-2"
                        >
                          <span>{style.icon}</span>
                          <span>{style.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              )}
            </>
          )}

          {scene.actorImageBase64 && !isCinemaMode && (
            <div className="absolute bottom-4 left-4 z-20 flex items-center gap-3 pointer-events-none">
              <img src={scene.actorImageBase64.startsWith('data:') ? scene.actorImageBase64 : `data:image/jpeg;base64,${scene.actorImageBase64}`} className="w-10 h-10 rounded-full border-2 border-purple-400 object-cover shadow-lg" alt="Custom Actor" />
              {scene.showRegeneratePrompt && (
                <span className="bg-purple-600 text-white text-[10px] font-bold py-1 px-3 rounded-full shadow-lg animate-pulse">
                  Regenerate to see your actor in this scene!
                </span>
              )}
            </div>
          )}
        </div>

        {/* Text & Controls */}
        <div className={`p-8 relative ${isCinemaMode ? 'bg-[#151516]' : ''}`}>
          <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${isActive ? 'from-emerald-400' : 'from-emerald-600'} to-transparent opacity-50`}></div>
          
          <div className={`flex justify-between items-start gap-6 ${isRtl ? 'flex-row-reverse' : 'flex-row'}`}>
            <div className={`flex-1 ${isRtl ? 'text-right' : 'text-left'}`}>
              <div className={`flex items-center gap-3 mb-2 ${isRtl ? 'flex-row-reverse' : 'flex-row'}`}>
                <div className="flex items-center gap-2 group/title cursor-pointer" onClick={() => !isCinemaMode && !isEditingPageTitle && setIsEditingPageTitle(true)}>
                  {isEditingPageTitle ? (
                    <input 
                      ref={titleInputRef}
                      autoFocus
                      className="bg-gray-900 border border-emerald-500/50 rounded px-2 py-0.5 text-[10px] text-white outline-none font-mono uppercase tracking-[0.2em]"
                      value={editedPageTitle}
                      onChange={(e) => setEditedPageTitle(e.target.value)}
                      onBlur={handleSavePageTitle}
                      onKeyDown={(e) => e.key === 'Enter' && handleSavePageTitle()}
                    />
                  ) : (
                    <>
                      <h3 className="text-[10px] font-mono text-emerald-500 uppercase tracking-[0.2em]">
                        PAGE {index + 1} {displayPageTitle ? `— ${displayPageTitle}` : ''}
                      </h3>
                      {!isCinemaMode && <PencilSquareIcon className="w-3 h-3 text-gray-700 opacity-0 group-hover/title:opacity-100 transition-opacity flex-shrink-0" />}
                    </>
                  )}
                </div>
              </div>

              {isEditingText ? (
                <div className="space-y-4" ref={editContainerRef}>
                  <textarea
                    ref={textInputRef}
                    autoFocus
                    className="w-full bg-gray-950 border border-emerald-500/50 rounded-xl p-4 text-white text-lg font-serif leading-relaxed outline-none min-h-[120px]"
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                  />
                   <div className="flex items-center gap-3 flex-wrap">
                     <button 
                       onClick={() => handleAction(onSaveText)}
                       className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all"
                       title="Save text changes without regenerating assets"
                     >
                       <CheckIcon className="w-4 h-4" />
                       Save Text
                     </button>
                      <button 
                       onClick={() => handleAction(onRegenerateVoice)}
                       className="flex items-center gap-2 bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all"
                       title="Save and regenerate audio only"
                     >
                       <SpeakerWaveIcon className="w-4 h-4" />
                       Gen Voice
                     </button>
                     <button 
                       onClick={() => handleAction(onRegenerateImageFromText)}
                       className="flex items-center gap-2 bg-purple-600/20 hover:bg-purple-600/40 text-purple-400 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all"
                       title="Save and regenerate image only"
                     >
                       <PhotoIcon className="w-4 h-4" />
                       Gen Image
                     </button>
                      <button 
                       onClick={() => handleAction(onRegenerateAll)}
                       className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all"
                       title="Save and regenerate both image and audio"
                     >
                       <SparklesIcon className="w-4 h-4" />
                       Gen All
                     </button>
                     <button 
                       onClick={cancelEditText}
                       className="text-[10px] text-gray-500 hover:text-white uppercase font-bold tracking-widest"
                     >
                       Cancel
                     </button>
                   </div>
                </div>
              ) : (
                <div className="group/text relative cursor-pointer" onClick={() => !isCinemaMode && !isTextBusy && setIsEditingText(true)}>
                    <p className={`text-xl md:text-2xl font-serif leading-relaxed max-w-4xl ${(!version.text && !scene.originalText) ? 'text-gray-600 italic' : 'text-gray-100'} ${isTextBusy ? 'opacity-50' : ''}`}>
                      {version.text || scene.originalText || "[Click here to write your story...]"}
                    </p>
                  
                  {isTextBusy && (
                     <div className="flex items-center gap-2 text-emerald-500 mt-4 animate-pulse">
                        <ArrowPathIcon className="w-4 h-4 animate-spin" />
                        <span className="text-[10px] font-mono uppercase tracking-widest">Translating / Narrating...</span>
                     </div>
                  )}
                  {!isTextBusy && !isCinemaMode && (
                    <div className="absolute -right-8 top-1 opacity-0 group-hover/text:opacity-100 transition-opacity">
                      <PencilSquareIcon className="w-5 h-5 text-gray-700 hover:text-emerald-500" />
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className={`flex flex-col gap-3 items-center ${isCinemaMode ? 'opacity-0 pointer-events-none' : ''}`}>
              <button 
                onClick={onManualPlay}
                disabled={isTextBusy && !isActive} 
                className={`w-12 h-12 md:w-14 md:h-14 rounded-full flex items-center justify-center transition-all ${isActive ? 'bg-red-600 text-white scale-110' : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/20'} ${isTextBusy && !isActive ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {isTextBusy ? (
                  <ArrowPathIcon className="w-6 h-6 animate-spin text-white" />
                ) : isActive ? (
                  <StopIcon className="w-6 h-6" />
                ) : (
                  <SpeakerWaveIcon className="w-6 h-6" />
                )}
              </button>

              {hasNext && (
                <button 
                  onClick={onNext}
                  className="w-12 h-12 md:w-14 md:h-14 rounded-full flex items-center justify-center bg-gray-900 border border-gray-800 text-gray-400 hover:border-emerald-500 hover:text-emerald-500 transition-all"
                  title="Next Page"
                >
                  <ChevronDoubleRightIcon className="w-6 h-6" />
                </button>
              )}
              
              {onUndo && scene.textHistory && scene.textHistory.length > 0 && (
                 <button 
                  onClick={onUndo}
                  disabled={isTextBusy || isImageBusy}
                  className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-900 border border-gray-800 text-amber-500 hover:border-amber-500 hover:text-amber-400 transition-all shadow-lg"
                  title="Undo Last Edit"
                 >
                   <ArrowUturnLeftIcon className="w-5 h-5" />
                 </button>
              )}

              {isDeleting ? (
                <div className="flex flex-col gap-2 bg-gray-900 border border-red-900/50 p-1.5 rounded-full items-center animate-in slide-in-from-right-4 fade-in">
                  <button 
                    onClick={() => { onDelete && onDelete(); setIsDeleting(false); }} 
                    className="p-2 bg-red-600 hover:bg-red-500 rounded-full text-white transition-colors"
                    title="Confirm Delete"
                  >
                    <CheckIcon className="w-4 h-4"/>
                  </button>
                  <button 
                    onClick={() => setIsDeleting(false)} 
                    className="p-2 bg-gray-800 hover:bg-gray-700 rounded-full text-gray-300 transition-colors"
                    title="Cancel"
                  >
                    <XMarkIcon className="w-4 h-4"/>
                  </button>
                </div>
              ) : (
                <button 
                  onClick={() => setIsDeleting(true)}
                  className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-900 border border-gray-800 text-gray-400 hover:border-red-500/50 hover:text-red-500 transition-all mt-2"
                  title="Delete Page"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {showAnalysisModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="bg-gradient-to-br from-[#1a1a2e] to-[#16213e] border-2 border-cyan-500/50 rounded-2xl max-w-3xl w-full shadow-2xl shadow-cyan-500/20 animate-in zoom-in-95 duration-300">
            {/* Header */}
            <div className="bg-gradient-to-r from-cyan-600/20 to-purple-600/20 border-b border-cyan-500/30 p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-cyan-500/20 border-2 border-cyan-500 flex items-center justify-center">
                    <SparklesIcon className="w-6 h-6 text-cyan-400" />
                  </div>
                  <div>
                    <h3 className="text-xl font-serif text-white">Image Analysis Complete</h3>
                    <p className="text-xs text-cyan-400 font-mono tracking-wider">NOVA PRO VISION • PAGE {index + 1}</p>
                  </div>
                </div>
                <button 
                  onClick={handleRejectAnalysis}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors"
                >
                  <XMarkIcon className="w-6 h-6 text-gray-400 hover:text-white" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Current Text (if exists) */}
              {(version.text || scene.originalText) && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Current Scene Text</label>
                  <div className="bg-black/40 border border-gray-700 rounded-lg p-4">
                    <p className="text-sm text-gray-300 leading-relaxed">{version.text || scene.originalText}</p>
                  </div>
                </div>
              )}

              {/* Analyzed Text */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                  <SparklesIcon className="w-4 h-4" />
                  Extracted Description
                </label>
                <div className="bg-gradient-to-br from-cyan-950/50 to-purple-950/50 border-2 border-cyan-500/30 rounded-lg p-4">
                  <p className="text-base text-white leading-relaxed font-serif">{analyzedText}</p>
                </div>
              </div>

              {/* Info Message */}
              <div className="bg-amber-900/20 border border-amber-500/30 rounded-lg p-3 flex items-start gap-3">
                <ExclamationCircleIcon className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-200">
                  {(version.text || scene.originalText) 
                    ? 'Accepting will replace your current scene text with the analyzed description.'
                    : 'This description will be added to your scene card.'}
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="border-t border-cyan-500/30 p-6 flex justify-end gap-3">
              <button
                onClick={handleRejectAnalysis}
                className="px-6 py-3 rounded-lg bg-gray-800 hover:bg-gray-700 text-white text-sm font-bold uppercase tracking-wider transition-all border border-gray-700"
              >
                Keep Current Text
              </button>
              <button
                onClick={handleAcceptAnalysis}
                className="px-6 py-3 rounded-lg bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 text-white text-sm font-bold uppercase tracking-wider transition-all shadow-lg shadow-cyan-500/20"
              >
                {(version.text || scene.originalText) ? 'Replace Text' : 'Add Text'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
