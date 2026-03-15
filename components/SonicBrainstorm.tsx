import React, { useState, useRef, useEffect } from 'react';
import { ChatBubbleLeftIcon, PaperAirplaneIcon, MicrophoneIcon, StopIcon, XMarkIcon, SpeakerWaveIcon, SparklesIcon } from '@heroicons/react/24/outline';
import { brainstormScene, generateSceneAudio, analyzeScene, generateSceneImage } from '../services/novaService';
import { playAudio, stopAudio } from '../utils/audioUtils';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  audioBase64?: string;
  timestamp: Date;
  isPlaying?: boolean;
}

interface SonicBrainstormProps {
  onScenesGenerated?: (scenes: any[]) => void;
}

export const SonicBrainstorm: React.FC<SonicBrainstormProps> = ({ onScenesGenerated }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingScenes, setIsGeneratingScenes] = useState(false);
  const [recordedAudio, setRecordedAudio] = useState<Blob | null>(null);
  const [currentlyPlayingId, setCurrentlyPlayingId] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        setRecordedAudio(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('Unable to access microphone. Please check permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() && !recordedAudio) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: inputText || '[Voice message]',
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setRecordedAudio(null);
    setIsLoading(true);

    try {
      const conversationContext = messages
        .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
        .join('\n');

      const responseText = await brainstormScene(inputText, conversationContext);

      let audioBase64: string | undefined;
      try {
        audioBase64 = await generateSceneAudio(responseText, 'neutral', null, 'en', 'polly');
      } catch (audioError) {
        console.warn('Audio generation failed:', audioError);
      }

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: responseText,
        audioBase64,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);

      if (audioBase64) {
        setTimeout(() => {
          playAssistantAudio(assistantMessage.id, audioBase64);
        }, 300);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: 'Sorry, I encountered an error. Please check your AWS credentials and try again.',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const playAssistantAudio = async (messageId: string, audioBase64: string) => {
    try {
      setCurrentlyPlayingId(messageId);
      setMessages(prev => prev.map(m => m.id === messageId ? { ...m, isPlaying: true } : m));
      await playAudio(audioBase64);
      setMessages(prev => prev.map(m => m.id === messageId ? { ...m, isPlaying: false } : m));
      setCurrentlyPlayingId(null);
    } catch (error) {
      console.error('Error playing audio:', error);
      setMessages(prev => prev.map(m => m.id === messageId ? { ...m, isPlaying: false } : m));
      setCurrentlyPlayingId(null);
    }
  };

  const stopPlayingAudio = () => {
    stopAudio();
    setMessages(prev => prev.map(m => ({ ...m, isPlaying: false })));
    setCurrentlyPlayingId(null);
  };

  const generateScenesFromBrainstorm = async () => {
    if (messages.length === 0) {
      alert('Please have a brainstorm conversation first');
      return;
    }

    setIsGeneratingScenes(true);
    try {
      const lastAssistantMessage = [...messages].reverse().find(m => m.role === 'assistant');
      if (!lastAssistantMessage) {
        alert('No brainstorm response found');
        return;
      }

      const brainstormIdea = lastAssistantMessage.text;
      const sceneGenerationPrompt = `You are a creative scene writer. Based on this idea: "${brainstormIdea}"

Generate exactly 4 distinct scene descriptions. Each scene must be a complete visual moment.

IMPORTANT: Return ONLY valid JSON array, nothing else. No markdown, no explanation, just the JSON.

[
  {"text": "detailed scene description here", "title": "scene title"},
  {"text": "detailed scene description here", "title": "scene title"},
  {"text": "detailed scene description here", "title": "scene title"},
  {"text": "detailed scene description here", "title": "scene title"}
]`;

      const sceneDescriptions = await brainstormScene(sceneGenerationPrompt, '');
      console.log('Scene generation response:', sceneDescriptions);
      
      let scenesData: any[] = [];
      try {
        const jsonMatch = sceneDescriptions.match(/\[\s*\{[\s\S]*\}\s*\]/);
        if (jsonMatch) {
          scenesData = JSON.parse(jsonMatch[0]);
        } else {
          console.error('No JSON array found in response:', sceneDescriptions);
          alert('Failed to generate scene data. Please try again.');
          return;
        }
      } catch (e) {
        console.error('Failed to parse scenes JSON:', e, 'Response:', sceneDescriptions);
        alert('Failed to parse scene data. Please try again.');
        return;
      }

      if (!Array.isArray(scenesData) || scenesData.length === 0) {
        console.error('No valid scenes data:', scenesData);
        alert('Failed to generate scene data. Please try again.');
        return;
      }

      const generatedScenes = [];

      for (let i = 0; i < scenesData.length; i++) {
        const sceneData = scenesData[i];
        if (!sceneData.text) continue;
        
        const sceneId = `sonic-${Date.now()}-${i}`;

        try {
          const signature = await analyzeScene(sceneData.text, undefined, 'Pixar 3D');
          const imageBase64 = await generateSceneImage(sceneData.text, signature, 'standard', null, []);
          const audioBase64 = await generateSceneAudio(sceneData.text, signature.currentMood, null, 'en', 'polly');

          generatedScenes.push({
            id: sceneId,
            originalText: sceneData.text,
            pageTitle: sceneData.title || `Scene ${i + 1}`,
            textHistory: [],
            visualSignature: signature,
            imageBase64,
            translations: {
              'en': {
                text: sceneData.text,
                audioBase64,
                isLoading: false
              }
            },
            isLoading: false
          });
        } catch (error) {
          console.error(`Failed to generate scene ${i + 1}:`, error);
        }
      }

      if (generatedScenes.length > 0) {
        if (onScenesGenerated) {
          onScenesGenerated(generatedScenes);
        }
        setIsOpen(false);
      } else {
        alert('Failed to generate any scenes. Please try again.');
      }
    } catch (error) {
      console.error('Error generating scenes:', error);
      alert(`Failed to generate scenes: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsGeneratingScenes(false);
    }
  };

  const messageClass = (msg: Message) => {
    if (msg.role === 'user') {
      return 'bg-blue-500 text-white rounded-br-none';
    }
    return 'bg-gray-200 text-gray-900 rounded-bl-none';
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full shadow-lg hover:shadow-xl transition-all flex items-center justify-center text-white z-50 hover:scale-110"
        title="Nova 2 Sonic Brainstorm"
      >
        <ChatBubbleLeftIcon className="w-6 h-6" />
      </button>

      {isOpen && (
        <div className="fixed bottom-24 right-6 w-96 h-[600px] bg-white rounded-lg shadow-2xl flex flex-col z-50 border border-gray-200">
          <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white p-4 rounded-t-lg flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ChatBubbleLeftIcon className="w-5 h-5" />
              <div>
                <h3 className="font-semibold">Nova 2 Sonic</h3>
                <p className="text-xs opacity-90">Story Brainstorm</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {currentlyPlayingId && (
                <button
                  onClick={stopPlayingAudio}
                  className="hover:bg-white/20 p-1 rounded transition-colors"
                  title="Stop audio"
                >
                  <StopIcon className="w-5 h-5" />
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="hover:bg-white/20 p-1 rounded transition-colors"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
            {messages.length === 0 && (
              <div className="text-center text-gray-500 mt-8">
                <ChatBubbleLeftIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Start a conversation to brainstorm your story ideas</p>
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-xs px-4 py-2 rounded-lg ${messageClass(msg)}`}>
                  <p className="text-sm">{msg.text}</p>
                  {msg.role === 'assistant' && msg.audioBase64 && (
                    <button
                      onClick={() => playAssistantAudio(msg.id, msg.audioBase64!)}
                      disabled={msg.isPlaying}
                      className="mt-2 flex items-center gap-1 text-xs bg-blue-500 text-white px-2 py-1 rounded hover:bg-blue-600 disabled:opacity-50 transition-colors"
                      title="Play audio response"
                    >
                      <SpeakerWaveIcon className="w-3 h-3" />
                      {msg.isPlaying ? 'Playing...' : 'Play'}
                    </button>
                  )}
                  <p className="text-xs opacity-70 mt-1">
                    {msg.timestamp.toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-gray-200 text-gray-900 px-4 py-2 rounded-lg rounded-bl-none">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" />
                    <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                    <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-gray-200 p-4 space-y-3">
            {recordedAudio && (
              <div className="bg-blue-50 p-2 rounded flex items-center justify-between">
                <span className="text-sm text-blue-700">Audio recorded</span>
                <button
                  onClick={() => setRecordedAudio(null)}
                  className="text-xs text-blue-600 hover:text-blue-800"
                >
                  Clear
                </button>
              </div>
            )}

            {messages.length > 0 && (
              <button
                onClick={generateScenesFromBrainstorm}
                disabled={isGeneratingScenes || isLoading}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-lg font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                title="Generate scenes from brainstorm"
              >
                <SparklesIcon className="w-4 h-4" />
                {isGeneratingScenes ? 'Generating...' : 'Generate Scenes'}
              </button>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                placeholder="Type your idea..."
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-black"
                disabled={isLoading}
              />
              <button
                onClick={isRecording ? stopRecording : startRecording}
                className={`p-2 rounded-lg transition-colors ${
                  isRecording
                    ? 'bg-red-500 text-white hover:bg-red-600'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
                title={isRecording ? 'Stop recording' : 'Start recording'}
              >
                {isRecording ? <StopIcon className="w-5 h-5" /> : <MicrophoneIcon className="w-5 h-5" />}
              </button>
              <button
                onClick={sendMessage}
                disabled={isLoading || (!inputText.trim() && !recordedAudio)}
                className="p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                title="Send message"
              >
                <PaperAirplaneIcon className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
