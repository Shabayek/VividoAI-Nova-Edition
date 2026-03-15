
import React, { useState, useEffect } from 'react';
import { VideoSummary } from '../types';
import { VideoCameraIcon, ChevronUpIcon, ChevronDownIcon, PlayIcon, ClockIcon, SparklesIcon, TrashIcon, PencilSquareIcon, CheckIcon, XMarkIcon } from '@heroicons/react/24/solid';

interface VideoVaultProps {
  videos: VideoSummary[];
  onPlay: (video: VideoSummary) => void;
  onRename: (id: string, newTitle: string) => void;
  onDelete: (id: string) => void;
}

export const VideoVault: React.FC<VideoVaultProps> = ({ videos, onPlay, onRename, onDelete }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasNew, setHasNew] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempTitle, setTempTitle] = useState('');

  // Trigger arrival highlight and auto-open when the video count increases
  useEffect(() => {
    if (videos.length > 0) {
      setHasNew(true);
      setIsOpen(true); // Auto-open when a new video arrives
      const timer = setTimeout(() => {
        setHasNew(false);
        // We don't auto-close, just stop highlighting
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [videos.length]);

  const handleEditClick = (e: React.MouseEvent, video: VideoSummary) => {
    e.stopPropagation();
    e.preventDefault();
    setEditingId(video.id);
    setTempTitle(video.title);
  };

  const handleSaveEdit = (e: React.MouseEvent | React.FormEvent, id: string) => {
    e.stopPropagation();
    e.preventDefault();
    if (tempTitle.trim()) {
      onRename(id, tempTitle.trim());
    }
    setEditingId(null);
  };

  const handleCancelEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setEditingId(null);
  };

  const handleDeleteClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    e.preventDefault();
    // Explicitly use window.confirm to avoid TS issues and potential scope conflicts
    if (window.confirm("Are you sure you want to delete this video? This action cannot be undone.")) {
      onDelete(id);
    }
  };

  if (videos.length === 0) return null;

  return (
    <div className={`fixed bottom-24 right-6 z-[150] transition-all duration-700 ease-in-out ${isOpen ? 'w-80' : 'w-16'}`}>
      <div className={`bg-[#151516]/95 backdrop-blur-xl border rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col max-h-[70vh] transition-all duration-500 ${hasNew && !isOpen ? 'border-emerald-500 ring-4 ring-emerald-500/20 scale-110' : 'border-gray-800 scale-100'}`}>
        
        {/* Control Handle */}
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className={`p-4 flex items-center justify-between hover:bg-gray-800 transition-colors bg-gradient-to-r ${hasNew ? 'from-emerald-900/40' : 'from-gray-900/40'} to-transparent w-full`}
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <VideoCameraIcon className={`w-6 h-6 transition-colors ${hasNew ? 'text-emerald-400 animate-bounce' : 'text-purple-400'}`} />
              {hasNew && (
                <SparklesIcon className="absolute -top-2 -right-2 w-4 h-4 text-emerald-300 animate-pulse" />
              )}
            </div>
            {isOpen && <span className="text-xs font-bold text-gray-200 tracking-[0.2em] uppercase">Director's Vault</span>}
          </div>
          {isOpen ? <ChevronDownIcon className="w-5 h-5 text-gray-600" /> : <ChevronUpIcon className="w-5 h-5 text-gray-600" />}
        </button>

        {/* Cinematic List */}
        {isOpen && (
          <div className="flex-1 overflow-y-auto p-4 space-y-6 border-t border-gray-800/50">
            {videos.slice().reverse().map((video) => (
              <div 
                key={video.id}
                onClick={() => onPlay(video)}
                className="group cursor-pointer space-y-3"
              >
                <div className="aspect-video bg-black rounded-xl overflow-hidden border border-gray-800 group-hover:border-emerald-500/50 transition-all relative shadow-lg">
                  {video.thumbnailBase64 ? (
                    <img src={`data:image/png;base64,${video.thumbnailBase64}`} className="w-full h-full object-cover opacity-50 group-hover:opacity-100 transition-opacity" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gray-900">
                      <VideoCameraIcon className="w-10 h-10 text-gray-800" />
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all bg-black/40 backdrop-blur-[2px]">
                    <div className="p-3 bg-emerald-500 rounded-full shadow-[0_0_20px_rgba(16,185,129,0.5)] transform scale-75 group-hover:scale-100 transition-transform">
                      <PlayIcon className="w-8 h-8 text-white" />
                    </div>
                  </div>
                  <div className="absolute top-2 left-2 px-2 py-0.5 bg-emerald-600/90 rounded text-[9px] font-mono font-bold text-white uppercase tracking-tighter">
                    PP {video.startPage+1}-{video.endPage+1}
                  </div>
                  {/* Display Language Badge */}
                   {video.languageCode && (
                    <div className="absolute bottom-2 right-2 px-2 py-0.5 bg-gray-800/90 rounded text-[9px] font-mono font-bold text-gray-300 uppercase tracking-tighter border border-gray-600">
                      {video.languageCode.toUpperCase()}
                    </div>
                  )}
                </div>
                
                <div className="px-1">
                  {editingId === video.id ? (
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <input 
                        type="text" 
                        value={tempTitle}
                        onChange={(e) => setTempTitle(e.target.value)}
                        className="bg-gray-900 border border-emerald-500 rounded px-2 py-1 text-xs text-white w-full outline-none"
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                      />
                      <button onClick={(e) => handleSaveEdit(e, video.id)} className="text-emerald-500 hover:text-emerald-400 p-1">
                        <CheckIcon className="w-4 h-4" />
                      </button>
                      <button onClick={handleCancelEdit} className="text-gray-500 hover:text-gray-300 p-1">
                        <XMarkIcon className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex justify-between items-start gap-4">
                      <div className="min-w-0 flex-1">
                        <h4 className="text-[11px] font-serif text-gray-100 truncate group-hover:text-emerald-400 transition-colors" title={video.title}>{video.title}</h4>
                        <div className="flex items-center gap-1.5 text-[9px] text-gray-500 font-mono mt-1">
                          <ClockIcon className="w-3 h-3" />
                          {new Date(video.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={(e) => handleEditClick(e, video)} 
                          className="p-1.5 hover:bg-gray-800 rounded text-gray-500 hover:text-white transition-colors"
                          title="Rename"
                        >
                          <PencilSquareIcon className="w-3 h-3" />
                        </button>
                        <button 
                          onClick={(e) => handleDeleteClick(e, video.id)} 
                          className="p-1.5 hover:bg-red-900/30 rounded text-gray-500 hover:text-red-400 transition-colors"
                          title="Delete"
                        >
                          <TrashIcon className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      
      {/* Dynamic Badge */}
      {!isOpen && (
        <div className={`absolute -top-2 -right-2 bg-emerald-600 text-white text-[10px] font-bold w-6 h-6 flex items-center justify-center rounded-full border-2 border-[#0f0f11] shadow-[0_0_15px_rgba(16,185,129,0.3)] pointer-events-none z-10 transition-transform ${hasNew ? 'scale-125' : 'scale-100'}`}>
          {videos.length}
        </div>
      )}
    </div>
  );
};
