
import React from 'react';
import { Scene } from '../types';
import { XMarkIcon, PlayIcon, PhotoIcon, BookOpenIcon } from '@heroicons/react/24/outline';

interface StoryNavProps {
  isOpen: boolean;
  onClose: () => void;
  scenes: Scene[];
  onSelect: (index: number) => void;
  storyTitle: string;
}

export const StoryNav: React.FC<StoryNavProps> = ({ isOpen, onClose, scenes, onSelect, storyTitle }) => {
  return (
    <>
      {/* Backdrop */}
      <div 
        className={`fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />
      
      {/* Sidebar */}
      <div 
        className={`fixed top-0 left-0 bottom-0 z-[60] w-80 bg-[#0a0a0c] border-r border-gray-800 transition-transform duration-500 ease-out transform flex flex-col ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex-shrink-0 flex items-center justify-between p-6 border-b border-gray-800 bg-[#0a0a0c]">
          <div className="flex items-center gap-2 overflow-hidden">
            <BookOpenIcon className="w-5 h-5 text-emerald-500 flex-shrink-0" />
            <h2 className="text-gray-300 font-serif text-sm tracking-widest uppercase truncate">{storyTitle}</h2>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-800 rounded-lg text-gray-500 hover:text-white transition-colors">
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>
        
        {/* Scrollable Area */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4">
          <div className="mb-4">
             <h3 className="text-[10px] font-mono text-gray-500 tracking-[0.3em] uppercase px-2 mb-4">Scene Index</h3>
          </div>

          {scenes.length === 0 ? (
            <div className="p-8 text-center text-gray-600 text-sm italic">
              No scenes generated yet.
            </div>
          ) : (
            <div className="grid gap-4 pb-24">
              {scenes.map((scene, idx) => (
                <div key={scene.id} className="space-y-2">
                  {scene.sectionTitle && (
                    <div className="text-[9px] font-mono text-emerald-600/60 tracking-widest uppercase px-2 pt-2 pb-1 border-b border-gray-800/50">
                      {scene.sectionTitle}
                    </div>
                  )}
                  <button
                    onClick={() => onSelect(idx)}
                    className="group flex flex-col bg-gray-900/40 border border-gray-800 hover:border-emerald-500/50 rounded-xl overflow-hidden transition-all text-left w-full"
                  >
                    <div className="aspect-video bg-black relative w-full">
                      {scene.imageBase64 ? (
                        <img 
                          src={scene.imageBase64.startsWith('data:') ? scene.imageBase64 : `data:image/png;base64,${scene.imageBase64}`} 
                          alt="" 
                          className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <PhotoIcon className="w-8 h-8 text-gray-800" />
                        </div>
                      )}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                        <PlayIcon className="w-10 h-10 text-emerald-500" />
                      </div>
                      <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/80 rounded text-[9px] text-emerald-400 font-mono">
                        PAGE {idx + 1}
                      </div>
                    </div>
                    <div className="p-3">
                      <p className="text-[10px] text-white font-serif mb-1 truncate">
                        {scene.pageTitle || `Page ${idx + 1}`}
                      </p>
                      <p className="text-[10px] text-gray-500 line-clamp-1 leading-relaxed italic">
                        {scene.originalText}
                      </p>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
