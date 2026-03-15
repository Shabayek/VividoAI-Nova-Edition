
import React from 'react';
import { MicrophoneIcon, StopIcon, SignalIcon, SparklesIcon, ComputerDesktopIcon, EyeIcon, EyeSlashIcon } from '@heroicons/react/24/solid';

interface LiveControlPanelProps {
  isConnected: boolean;
  isSpeaking: boolean; // Model is speaking
  isListening: boolean; // User is speaking
  volume: number; // 0 to 1
  onConnect: () => void;
  onDisconnect: () => void;
  isScreenSharing: boolean;
  onToggleScreenShare: () => void;
}

export const LiveControlPanel: React.FC<LiveControlPanelProps> = ({
  isConnected,
  isSpeaking,
  isListening,
  volume,
  onConnect,
  onDisconnect,
  isScreenSharing,
  onToggleScreenShare
}) => {
  return (
    <div className="fixed top-[35%] right-0 transform -translate-y-1/2 z-[100] pointer-events-auto">
      {!isConnected ? (
        <button 
          onClick={onConnect}
          className="bg-gray-900/80 backdrop-blur border-l border-y border-gray-700 rounded-l-xl p-3 text-purple-500 hover:bg-purple-900/50 hover:text-purple-300 hover:w-48 hover:pr-4 group transition-all duration-300 w-12 flex items-center overflow-hidden shadow-[0_0_20px_rgba(168,85,247,0.2)]"
        >
          <div className="flex-shrink-0">
             <MicrophoneIcon className="w-6 h-6" />
          </div>
          <span className="ml-3 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap text-xs font-bold uppercase tracking-widest">
            Live Director
          </span>
        </button>
      ) : (
        <div className="flex flex-col items-end gap-2 bg-gray-900/90 backdrop-blur border-l border-y border-emerald-500/50 rounded-l-2xl p-4 shadow-2xl animate-in slide-in-from-right-10 duration-300 min-w-[200px]">
          
          {/* Header / Status */}
          <div className="flex items-center justify-between w-full mb-2">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${isSpeaking ? 'bg-emerald-400 animate-pulse' : 'bg-emerald-600'}`}></span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-white">
                {isSpeaking ? 'Speaking' : 'Listening'}
              </span>
            </div>
            <div className={`w-6 h-6 rounded-full border border-gray-600 flex items-center justify-center bg-gray-800 ${isSpeaking ? 'ring-1 ring-emerald-500' : ''}`}>
               <SparklesIcon className={`w-3 h-3 text-purple-400 ${isSpeaking ? 'animate-spin-slow' : ''}`} />
            </div>
          </div>

          {/* Audio Visualizer */}
          <div className="flex items-center gap-0.5 h-6 w-full justify-end mb-2 bg-black/40 rounded px-2 py-1">
            {[...Array(20)].map((_, i) => {
              const height = Math.max(10, Math.min(100, volume * 100 * (Math.random() + 0.5)));
              const isActive = volume > 0.01;
              return (
                <div
                  key={i}
                  className={`w-1 rounded-full transition-all duration-75 ${isActive ? 'bg-emerald-400' : 'bg-gray-700'}`}
                  style={{ height: isActive ? `${height}%` : '10%' }}
                ></div>
              );
            })}
          </div>

          {/* Controls */}
          <div className="flex gap-2 w-full">
            <button
              onClick={onToggleScreenShare}
              className={`flex-1 flex items-center justify-center p-2 rounded-lg transition-all duration-300 ${
                isScreenSharing 
                  ? 'bg-emerald-600 text-white shadow-lg animate-pulse' 
                  : 'bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              title={isScreenSharing ? "Stop Sharing" : "Share Screen"}
            >
              {isScreenSharing ? <EyeIcon className="w-4 h-4" /> : <ComputerDesktopIcon className="w-4 h-4" />}
            </button>
            
            <button
              onClick={onDisconnect}
              className="flex-1 flex items-center justify-center p-2 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white transition-all duration-300 border border-red-500/30"
              title="Disconnect"
            >
              <StopIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
