
import React from 'react';

interface ProgressBarProps {
  progress: number;
  label: string;
  visible: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ progress, label, visible }) => {
  if (!visible) return null;

  return (
    <div className="fixed top-16 left-0 right-0 z-50 h-1 bg-gray-900 overflow-hidden shadow-lg">
      <div 
        className="h-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-emerald-600 transition-all duration-300 ease-out relative"
        style={{ width: `${progress}%` }}
      >
        <div className="absolute inset-0 bg-[length:20px_20px] bg-gradient-to-r from-white/10 to-transparent animate-[shimmer_1s_infinite]"></div>
      </div>
      <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-emerald-900/90 border border-emerald-500/30 px-3 py-1 rounded-full text-[9px] font-mono font-bold text-emerald-300 uppercase tracking-[0.2em] backdrop-blur-sm pointer-events-none whitespace-nowrap">
        {label}: {Math.round(progress)}%
      </div>
    </div>
  );
};
