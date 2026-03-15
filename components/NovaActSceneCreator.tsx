import React, { useState, useRef } from 'react';
import { SparklesIcon, XMarkIcon, MicrophoneIcon, ArrowPathIcon, CheckIcon, PlusIcon } from '@heroicons/react/24/solid';
import { sendNovaActInstruction, executeNovaActActions, parseSceneInstruction } from '../services/novaActService';

interface NovaActSceneCreatorProps {
  onCreateScene?: (text: string) => void;
  onClose?: () => void;
}

export const NovaActSceneCreator: React.FC<NovaActSceneCreatorProps> = ({
  onCreateScene,
  onClose
}) => {
  const [instruction, setInstruction] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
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
      setProgress('');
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
      const parsed = parseSceneInstruction(instruction);
      setProgress(`Creating new scene: ${instruction}`);

      const response = await sendNovaActInstruction(instruction);

      setProgress('Generating scene content...');

      if (onCreateScene) {
        onCreateScene(instruction);
      }

      setProgress('✓ New scene created!');
      setInstruction('');
      
      setTimeout(() => {
        setProgress('');
        setIsExpanded(false);
      }, 2000);
    } catch (error: any) {
      setProgress(`Error: ${error.message}`);
      console.error('Nova Act execution failed:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isExpanded) {
    return (
      <button
        onClick={() => setIsExpanded(true)}
        className="fixed bottom-6 right-24 z-[150] flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold uppercase tracking-wider text-xs shadow-lg shadow-indigo-500/30 transition-all hover:scale-110 animate-in fade-in slide-in-from-right-4 duration-300"
        title="Nova Act - Create new scenes with AI"
      >
        <SparklesIcon className="w-4 h-4" />
        <span>Nova Act</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-24 z-[150] w-96 animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="bg-gradient-to-br from-indigo-900/40 to-purple-900/40 border-2 border-indigo-500/50 rounded-2xl shadow-2xl shadow-indigo-500/20 overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-600/30 to-purple-600/30 border-b border-indigo-500/30 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-indigo-500/20 border-2 border-indigo-500 flex items-center justify-center animate-pulse">
                <SparklesIcon className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <h3 className="text-lg font-serif text-white">Nova Act</h3>
                <p className="text-xs text-indigo-400 font-mono tracking-wider">SCENE CREATOR</p>
              </div>
            </div>
            <button
              onClick={() => {
                setIsExpanded(false);
                setInstruction('');
                setProgress('');
              }}
              className="p-2 hover:bg-white/10 rounded-full transition-colors"
            >
              <XMarkIcon className="w-5 h-5 text-gray-400 hover:text-white" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          <div className="bg-black/40 border border-indigo-500/20 rounded-lg p-3 space-y-2">
            <p className="text-xs text-gray-300">
              Describe a new scene you want to create:
            </p>
            <ul className="text-[10px] text-gray-400 space-y-1 list-disc list-inside">
              <li>"A sunset over the ocean"</li>
              <li>"A futuristic city at night"</li>
              <li>"A cozy library with fireplace"</li>
            </ul>
          </div>

          <div className="space-y-2">
            <div className="flex gap-2">
              <textarea
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Describe your new scene..."
                className="flex-1 bg-black/60 border border-indigo-500/30 rounded-lg p-2 text-white text-sm outline-none focus:border-indigo-500 resize-none min-h-[60px]"
                disabled={isProcessing || isListening}
              />
              <button
                onClick={handleStartListening}
                disabled={isProcessing || isListening}
                className={`px-3 py-2 rounded-lg font-bold uppercase tracking-wider text-xs transition-all flex items-center justify-center ${
                  isListening
                    ? 'bg-red-600 text-white animate-pulse'
                    : 'bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50'
                }`}
                title="Use voice input"
              >
                <MicrophoneIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          {progress && (
            <div className="bg-gradient-to-r from-indigo-950/50 to-purple-950/50 border border-indigo-500/30 rounded-lg p-2 flex items-center gap-2">
              {isProcessing && <ArrowPathIcon className="w-4 h-4 text-indigo-400 animate-spin flex-shrink-0" />}
              {!isProcessing && progress.includes('✓') && <CheckIcon className="w-4 h-4 text-green-400 flex-shrink-0" />}
              <span className="text-xs text-indigo-200">{progress}</span>
            </div>
          )}

          <div className="bg-indigo-900/20 border border-indigo-500/30 rounded-lg p-2 flex items-start gap-2">
            <SparklesIcon className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
            <p className="text-[10px] text-indigo-200">
              Nova Act will create a new scene card with your description and generate all content (text, image, audio, video).
            </p>
          </div>
        </div>

        <div className="border-t border-indigo-500/30 p-4 flex justify-end gap-2">
          <button
            onClick={() => {
              setIsExpanded(false);
              setInstruction('');
              setProgress('');
            }}
            disabled={isProcessing}
            className="px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-white text-xs font-bold uppercase tracking-wider transition-all border border-gray-700 disabled:opacity-50"
          >
            Close
          </button>
          <button
            onClick={handleExecuteInstruction}
            disabled={isProcessing || !instruction.trim()}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold uppercase tracking-wider transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-50 flex items-center gap-2"
          >
            {isProcessing ? (
              <>
                <ArrowPathIcon className="w-3 h-3 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <PlusIcon className="w-3 h-3" />
                Create Scene
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
