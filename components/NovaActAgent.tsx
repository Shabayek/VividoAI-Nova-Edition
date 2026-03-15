import React, { useState, useRef } from 'react';
import { Scene } from '../types';
import { SparklesIcon, XMarkIcon, MicrophoneIcon, ArrowPathIcon, CheckIcon } from '@heroicons/react/24/solid';
import { sendNovaActInstruction, executeNovaActActions, parseSceneInstruction } from '../services/novaActService';

interface NovaActAgentProps {
  scene: Scene;
  sceneIndex: number;
  onClose: () => void;
  onAddScene?: () => void;
  onGenerateImage?: () => void;
  onGenerateAudio?: () => void;
  onGenerateVideo?: () => void;
  onUpdateText?: (text: string) => void;
}

export const NovaActAgent: React.FC<NovaActAgentProps> = ({
  scene,
  sceneIndex,
  onClose,
  onAddScene,
  onGenerateImage,
  onGenerateAudio,
  onGenerateVideo,
  onUpdateText
}) => {
  const [instruction, setInstruction] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const handleStartListening = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Speech recognition not supported in your browser');
      return;
    }

    const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    recognitionRef.current = new SpeechRecognition();
    recognitionRef.current.continuous = false;
    recognitionRef.current.interimResults = false;
    recognitionRef.current.lang = 'en-US';

    recognitionRef.current.onstart = () => {
      setIsListening(true);
      setProgress('Listening...');
    };

    recognitionRef.current.onresult = (event: any) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setInstruction(transcript);
      setIsListening(false);
    };

    recognitionRef.current.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      setIsListening(false);
      setProgress(`Error: ${event.error}`);
    };

    recognitionRef.current.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current.start();
  };

  const handleExecuteInstruction = async () => {
    if (!instruction.trim()) {
      setProgress('Please enter an instruction');
      return;
    }

    setIsProcessing(true);
    setProgress('Analyzing instruction...');

    try {
      // Parse the instruction
      const parsed = parseSceneInstruction(instruction);
      setProgress(`Understood: ${parsed.action} ${parsed.contentType}`);

      // Send to Nova Act
      const response = await sendNovaActInstruction(instruction, {
        currentSceneIndex: sceneIndex,
        sceneCount: 1
      });

      setProgress('Executing automation...');

      // Execute the actions
      await executeNovaActActions(response.actions, {
        onAddScene,
        onGenerateImage,
        onGenerateAudio,
        onGenerateVideo,
        onUpdateText,
        onProgress: (msg) => setProgress(msg)
      });

      setProgress('✓ Automation complete!');
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (error: any) {
      setProgress(`Error: ${error.message}`);
      console.error('Nova Act execution failed:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="bg-gradient-to-br from-purple-900/40 to-blue-900/40 border-2 border-purple-500/50 rounded-2xl max-w-2xl w-full shadow-2xl shadow-purple-500/20 animate-in zoom-in-95 duration-300">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600/30 to-blue-600/30 border-b border-purple-500/30 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-purple-500/20 border-2 border-purple-500 flex items-center justify-center animate-pulse">
                <SparklesIcon className="w-6 h-6 text-purple-400" />
              </div>
              <div>
                <h3 className="text-xl font-serif text-white">Nova Act Agent</h3>
                <p className="text-xs text-purple-400 font-mono tracking-wider">AI-POWERED SCENE AUTOMATION</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/10 rounded-full transition-colors"
            >
              <XMarkIcon className="w-6 h-6 text-gray-400 hover:text-white" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Instructions */}
          <div className="bg-black/40 border border-purple-500/20 rounded-lg p-4 space-y-3">
            <p className="text-sm text-gray-300">
              Tell Nova Act what you want to do with this scene. Examples:
            </p>
            <ul className="text-xs text-gray-400 space-y-1 list-disc list-inside">
              <li>"Add a new scene about a sunset beach"</li>
              <li>"Generate an image for this scene"</li>
              <li>"Create audio narration for this page"</li>
              <li>"Generate video animation"</li>
              <li>"Add text and generate all content"</li>
            </ul>
          </div>

          {/* Input Area */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-purple-400 uppercase tracking-wider">
              Your Instruction
            </label>
            <div className="flex gap-2">
              <textarea
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Describe what you want Nova Act to do..."
                className="flex-1 bg-black/60 border border-purple-500/30 rounded-lg p-3 text-white text-sm outline-none focus:border-purple-500 resize-none min-h-[80px]"
                disabled={isProcessing || isListening}
              />
              <button
                onClick={handleStartListening}
                disabled={isProcessing || isListening}
                className={`px-4 py-3 rounded-lg font-bold uppercase tracking-wider text-xs transition-all flex items-center gap-2 ${
                  isListening
                    ? 'bg-red-600 text-white animate-pulse'
                    : 'bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50'
                }`}
                title="Use voice input"
              >
                <MicrophoneIcon className="w-4 h-4" />
                {isListening ? 'Listening...' : 'Voice'}
              </button>
            </div>
          </div>

          {/* Progress */}
          {progress && (
            <div className="bg-gradient-to-r from-purple-950/50 to-blue-950/50 border border-purple-500/30 rounded-lg p-3 flex items-center gap-2">
              {isProcessing && <ArrowPathIcon className="w-4 h-4 text-purple-400 animate-spin" />}
              {!isProcessing && progress.includes('✓') && <CheckIcon className="w-4 h-4 text-green-400" />}
              <span className="text-sm text-purple-200">{progress}</span>
            </div>
          )}

          {/* Info */}
          <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-3 flex items-start gap-3">
            <SparklesIcon className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-200">
              Nova Act will automate the UI to execute your instruction. It can add scenes, generate images, audio, and videos.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="border-t border-purple-500/30 p-6 flex justify-end gap-3">
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="px-6 py-3 rounded-lg bg-gray-800 hover:bg-gray-700 text-white text-sm font-bold uppercase tracking-wider transition-all border border-gray-700 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleExecuteInstruction}
            disabled={isProcessing || !instruction.trim()}
            className="px-6 py-3 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-sm font-bold uppercase tracking-wider transition-all shadow-lg shadow-purple-500/20 disabled:opacity-50 flex items-center gap-2"
          >
            {isProcessing ? (
              <>
                <ArrowPathIcon className="w-4 h-4 animate-spin" />
                Executing...
              </>
            ) : (
              <>
                <SparklesIcon className="w-4 h-4" />
                Execute with Nova Act
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
