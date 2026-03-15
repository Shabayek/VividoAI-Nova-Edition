
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { SparklesIcon, XMarkIcon, PlusIcon, ChatBubbleLeftRightIcon, CpuChipIcon, CheckIcon, ArrowPathIcon, BeakerIcon } from '@heroicons/react/24/solid';
import { Scene, VisualStateSignature, GlobalActor, Language, SUPPORTED_LANGUAGES } from '../types';
import { analyzeScene, generateSceneImage, generateSceneAudio, brainstormScene } from '../services/novaService';

interface Agent {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  name: string;
  // Persistent state for each agent
  prompt: string;
  previewScene: { text: string; imageBase64: string; signature: VisualStateSignature } | null;
  isThinking: boolean;
  isBrainstorming: boolean;
  isInjecting: boolean;
}

interface AgentOverlayProps {
  onInjectScene: (scene: Scene) => void;
  onUpdateScene?: (sceneId: string, newText: string, newImage: string, newSignature: VisualStateSignature) => void;
  currentStyle: string;
  context?: { scene: Scene; index: number } | null;
  onClearContext: () => void;
  imageQuality: 'standard' | 'high';
  globalActors: GlobalActor[];
  scenes?: Scene[];
  targetLang?: Language;
}

const AGENT_NAMES = ['Muse', 'Oracle', 'Bard', 'Weaver', 'Echo', 'Cipher'];
const AGENT_COLORS = ['bg-purple-500', 'bg-emerald-500', 'bg-blue-500', 'bg-rose-500', 'bg-amber-500', 'bg-cyan-500'];

export const AgentOverlay: React.FC<AgentOverlayProps> = ({ onInjectScene, onUpdateScene, currentStyle, context, onClearContext, imageQuality, globalActors, scenes, targetLang }) => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null);
  const requestRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Derived state for the currently active agent's properties
  const activeAgent = activeAgentId ? agents.find(a => a.id === activeAgentId) : null;

  // Retrieve the freshest version of the context scene from the scenes list
  const contextScene = context && scenes 
    ? scenes.find(s => s.id === context.scene.id) || context.scene 
    : context?.scene;

  // Stable addAgent function
  const addAgent = useCallback(() => {
    const size = 64;
    const newAgent: Agent = {
      id: Date.now().toString(),
      x: window.innerWidth / 2 - size / 2,
      y: window.innerHeight / 2 - size / 2,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (Math.random() - 0.5) * 0.5,
      size,
      color: AGENT_COLORS[Math.floor(Math.random() * AGENT_COLORS.length)],
      name: AGENT_NAMES[Math.floor(Math.random() * AGENT_NAMES.length)],
      prompt: '',
      previewScene: null,
      isThinking: false,
      isBrainstorming: false,
      isInjecting: false,
    };
    setAgents(prev => [...prev, newAgent]);
  }, []);

  // Handle Context-based Activation
  useEffect(() => {
    if (context && !activeAgentId) {
      if (agents.length === 0) {
        // Force spawn and activate immediately if no agents exist
        const size = 64;
        const newAgent: Agent = {
          id: Date.now().toString(),
          x: window.innerWidth / 2 - size / 2,
          y: window.innerHeight / 2 - size / 2,
          vx: (Math.random() - 0.5) * 0.5,
          vy: (Math.random() - 0.5) * 0.5,
          size,
          color: AGENT_COLORS[Math.floor(Math.random() * AGENT_COLORS.length)],
          name: AGENT_NAMES[Math.floor(Math.random() * AGENT_NAMES.length)],
          prompt: '',
          previewScene: null,
          isThinking: false,
          isBrainstorming: false,
          isInjecting: false,
        };
        setAgents([newAgent]);
        setActiveAgentId(newAgent.id);
      } else {
        // Activate the first available agent
        setActiveAgentId(agents[0].id);
      }
    }
  }, [context, activeAgentId, agents.length]); 

  // --- Google Antigravity Physics Simulation ---
  const updatePhysics = useCallback(() => {
    setAgents(prevAgents => {
      const width = window.innerWidth;
      const height = window.innerHeight;

      return prevAgents.map(agent => {
        let { x, y, vx, vy, size } = agent;

        // Update Position
        x += vx;
        y += vy;

        // Wall Bouncing (Antigravity bounce)
        if (x <= 0) { x = 0; vx = Math.abs(vx); }
        if (x + size >= width) { x = width - size; vx = -Math.abs(vx); }
        if (y <= 0) { y = 0; vy = Math.abs(vy); }
        if (y + size >= height) { y = height - size; vy = -Math.abs(vy); }

        // SLOWER DRIFT: Gentle perturbation to simulate life
        vx += (Math.random() - 0.5) * 0.01;
        vy += (Math.random() - 0.5) * 0.01;

        // SLOWER MAX SPEED: Cap velocity much lower
        const maxSpeed = 0.5;
        vx = Math.max(Math.min(vx, maxSpeed), -maxSpeed);
        vy = Math.max(Math.min(vy, maxSpeed), -maxSpeed);

        return { ...agent, x, y, vx, vy };
      });
    });
    requestRef.current = requestAnimationFrame(updatePhysics);
  }, []);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(updatePhysics);
    return () => cancelAnimationFrame(requestRef.current);
  }, [updatePhysics]);

  const removeAgent = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setAgents(prev => prev.filter(a => a.id !== id));
    if (activeAgentId === id) setActiveAgentId(null);
  };

  const handleAgentClick = (id: string) => {
    setActiveAgentId(id);
  };

  const updateActiveAgentState = (newState: Partial<Agent>) => {
    if (!activeAgentId) return;
    setAgents(prev => prev.map(agent => 
      agent.id === activeAgentId ? { ...agent, ...newState } : agent
    ));
  };

  const handleBrainstorm = async () => {
    if (!activeAgent) return;
    updateActiveAgentState({ isBrainstorming: true });

    try {
        let brainstormingContext = "";
        
        // Add target language instruction
        const targetLanguage = SUPPORTED_LANGUAGES.find(l => l.code === targetLang.code)?.name || 'English';
        brainstormingContext += `[Language]: Generate response in ${targetLanguage}\n\n`;
        
        // Add story style and tone
        brainstormingContext += `[Story Style]: ${currentStyle}\n\n`;
        
        // Add current page context
        if (context && contextScene) {
            brainstormingContext += `[Current Page ${context.index + 1}]: "${contextScene.originalText}"\n\n`;
        }
        
        // Add recent pages for continuity (last 3 pages)
        if (scenes && scenes.length > 0) {
            const recentScenes = scenes.slice(-3);
            const recentContext = recentScenes.map((s, i) => `Page ${scenes.length - recentScenes.length + i + 1}: ${s.originalText}`).join('\n');
            brainstormingContext += `[Recent Pages]:\n${recentContext}\n\n`;
        }

        const instruction = activeAgent.prompt.trim() 
            ? `${activeAgent.prompt}. Keep it concise (2-3 sentences max), matching the ${currentStyle} style. Write in ${targetLanguage}.` 
            : `Suggest a brief, creative continuation (2-3 sentences) in ${currentStyle} style that flows naturally from the current story. Write in ${targetLanguage}.`;
        
        const idea = await brainstormScene(instruction, brainstormingContext);
        updateActiveAgentState({ prompt: idea });
    } catch (e) {
      console.error("Brainstorm failed", e);
    } finally {
      updateActiveAgentState({ isBrainstorming: false });
    }
  };

  const handleImagine = async () => {
    if (!activeAgent || !activeAgent.prompt.trim()) return;
    updateActiveAgentState({ isThinking: true, previewScene: null });

    try {
      // Use the fresh visual signature and actor settings from contextScene
      const signature = await analyzeScene(activeAgent.prompt, contextScene?.visualSignature, currentStyle);
      const imageBase64 = await generateSceneImage(
        activeAgent.prompt, 
        signature, 
        imageQuality, 
        contextScene?.actorImageBase64, // Pass the specific actor for this scene if it exists
        globalActors
      );
      
      // Remove data:image/png;base64, prefix if present
      const cleanImageBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      
      updateActiveAgentState({
        previewScene: {
          text: activeAgent.prompt,
          imageBase64: cleanImageBase64,
          signature
        }
      });
    } catch (error) {
      console.error("Agent failed to imagine:", error);
    } finally {
      updateActiveAgentState({ isThinking: false });
    }
  };

  const confirmAddToStory = async (mode: 'inject' | 'update' | 'update_text_only' = 'inject') => {
    if (!activeAgent) return;
    updateActiveAgentState({ isInjecting: true });

    try {
      if (mode === 'update_text_only' && context && onUpdateScene && contextScene) {
          // Use the current prompt text from activeAgent
          const textToUpdate = activeAgent.prompt.trim();
          if (!textToUpdate) {
            console.warn("No text to update");
            return;
          }
          onUpdateScene(
              context.scene.id,
              textToUpdate, 
              contextScene.imageBase64 || '', 
              contextScene.visualSignature 
          );
          updateActiveAgentState({ prompt: '' }); 
          closeModal();
      } else if (mode === 'update' && context && onUpdateScene && activeAgent.previewScene) {
          onUpdateScene(
              context.scene.id,
              activeAgent.previewScene.text,
              activeAgent.previewScene.imageBase64,
              activeAgent.previewScene.signature
          );
          updateActiveAgentState({ previewScene: null, prompt: '' }); 
          closeModal();
      } else if (mode === 'inject' && activeAgent.previewScene) {
          const isEnglish = targetLang?.code === 'en';
          const textContent = activeAgent.previewScene.text;
          
          let audioBase64 = null;
          try {
            audioBase64 = await generateSceneAudio(textContent, activeAgent.previewScene.signature.currentMood, null, targetLang?.code || 'en');
          } catch (e) {
            console.warn("Audio generation skipped for agent scene");
          }

          const newScene: Scene = {
            id: Date.now().toString(),
            originalText: isEnglish ? textContent : '',
            visualSignature: activeAgent.previewScene.signature,
            imageBase64: activeAgent.previewScene.imageBase64,
            translations: {
              'en': {
                text: isEnglish ? textContent : '',
                audioBase64: isEnglish ? audioBase64 : null,
                isLoading: false
              },
              ...(isEnglish ? {} : {
                [targetLang?.code || 'en']: {
                  text: textContent,
                  audioBase64: audioBase64,
                  isLoading: false
                }
              })
            },
            isLoading: false,
            isImageLoading: false
          };

          onInjectScene(newScene);
          updateActiveAgentState({ previewScene: null, prompt: '' }); 
          closeModal();
      }
    } finally {
      updateActiveAgentState({ isInjecting: false });
    }
  };

  const closeModal = () => {
    setActiveAgentId(null);
    onClearContext();
  };

  // Increased Z-Index to 150 to ensure visibility over other elements
  if (!activeAgent) return (
    <div ref={containerRef} className="fixed inset-0 pointer-events-none z-[150] overflow-hidden">
      {/* Side Button to Spawn Agents */}
      <div className="absolute top-1/2 right-0 transform -translate-y-1/2 pointer-events-auto">
        <button 
          onClick={addAgent}
          className="bg-gray-900/80 backdrop-blur border-l border-y border-gray-700 rounded-l-xl p-3 text-emerald-500 hover:bg-emerald-900/50 hover:text-emerald-300 hover:w-48 hover:pr-4 group transition-all duration-300 w-12 flex items-center overflow-hidden shadow-[0_0_20px_rgba(16,185,129,0.2)]"
        >
          <div className="flex-shrink-0">
             <PlusIcon className="w-6 h-6" />
          </div>
          <span className="ml-3 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap text-xs font-bold uppercase tracking-widest">
            Summon Agent
          </span>
        </button>
      </div>

      {/* Agents */}
      {agents.map(agent => (
        <div
          key={agent.id}
          style={{
            transform: `translate(${agent.x}px, ${agent.y}px)`,
            width: agent.size,
            height: agent.size,
          }}
          className="absolute top-0 left-0 pointer-events-auto cursor-pointer group"
          onClick={() => handleAgentClick(agent.id)}
        >
          <div className={`absolute inset-0 rounded-full blur-xl opacity-40 group-hover:opacity-80 transition-opacity animate-pulse ${agent.color}`}></div>
          <div className={`relative w-full h-full rounded-full border-2 border-white/20 bg-black/60 backdrop-blur-md flex items-center justify-center shadow-2xl transition-transform transform group-hover:scale-110 ${activeAgentId === agent.id ? 'ring-4 ring-emerald-400 scale-110' : ''}`}>
             <CpuChipIcon className={`w-8 h-8 text-white/80 ${agent.isThinking || agent.isBrainstorming ? 'animate-spin' : ''}`} />
             <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[9px] font-mono font-bold text-white/70 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity bg-black/80 px-2 py-0.5 rounded">
               {agent.name}
             </div>
             <button 
               onClick={(e) => removeAgent(agent.id, e)}
               className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
             >
               <XMarkIcon className="w-3 h-3" />
             </button>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div ref={containerRef} className="fixed inset-0 pointer-events-none z-[150] overflow-hidden">
      
      {/* Side Button to Spawn Agents */}
      <div className="absolute top-1/2 right-0 transform -translate-y-1/2 pointer-events-auto">
        <button 
          onClick={addAgent}
          className="bg-gray-900/80 backdrop-blur border-l border-y border-gray-700 rounded-l-xl p-3 text-emerald-500 hover:bg-emerald-900/50 hover:text-emerald-300 hover:w-48 hover:pr-4 group transition-all duration-300 w-12 flex items-center overflow-hidden shadow-[0_0_20px_rgba(16,185,129,0.2)]"
        >
          <div className="flex-shrink-0">
             <PlusIcon className="w-6 h-6" />
          </div>
          <span className="ml-3 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap text-xs font-bold uppercase tracking-widest">
            Summon Agent
          </span>
        </button>
      </div>

      {/* Agents */}
      {agents.map(agent => (
        <div
          key={agent.id}
          style={{
            transform: `translate(${agent.x}px, ${agent.y}px)`,
            width: agent.size,
            height: agent.size,
          }}
          className="absolute top-0 left-0 pointer-events-auto cursor-pointer group"
          onClick={() => handleAgentClick(agent.id)}
        >
          <div className={`absolute inset-0 rounded-full blur-xl opacity-40 group-hover:opacity-80 transition-opacity animate-pulse ${agent.color}`}></div>
          <div className={`relative w-full h-full rounded-full border-2 border-white/20 bg-black/60 backdrop-blur-md flex items-center justify-center shadow-2xl transition-transform transform group-hover:scale-110 ${activeAgentId === agent.id ? 'ring-4 ring-emerald-400 scale-110' : ''}`}>
             <CpuChipIcon className={`w-8 h-8 text-white/80 ${agent.isThinking || agent.isBrainstorming ? 'animate-spin' : ''}`} />
             <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[9px] font-mono font-bold text-white/70 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity bg-black/80 px-2 py-0.5 rounded">
               {agent.name}
             </div>
             <button 
               onClick={(e) => removeAgent(agent.id, e)}
               className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
             >
               <XMarkIcon className="w-3 h-3" />
             </button>
          </div>
        </div>
      ))}

      {/* Interaction Modal */}
      {activeAgent && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[2px] pointer-events-auto z-[200]">
          <div className="bg-[#1a1a1c] border border-gray-700 rounded-2xl w-full max-w-lg shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-800 bg-gray-900/50">
              <div className="flex items-center gap-3">
                 <SparklesIcon className="w-5 h-5 text-emerald-400" />
                 <h3 className="text-sm font-bold text-white uppercase tracking-widest">
                   Link to {activeAgent.name}
                 </h3>
              </div>
              <button onClick={closeModal} className="text-gray-500 hover:text-white">
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {!activeAgent.previewScene ? (
                <>
                  <div className="space-y-2">
                    <div className="flex justify-between items-end">
                      <label className="text-xs text-gray-400 font-mono uppercase tracking-wider">Describe your vision</label>
                      {context && (
                        <span className="text-[9px] text-purple-400 font-bold uppercase mb-1">Context: Page {context.index + 1}</span>
                      )}
                    </div>
                    <textarea 
                      autoFocus
                      className="w-full bg-black/50 border border-gray-700 rounded-xl p-4 text-white placeholder-gray-600 outline-none focus:border-emerald-500 transition-colors h-32 resize-none"
                      placeholder="e.g., A futuristic city floating in the clouds..."
                      value={activeAgent.prompt}
                      onChange={(e) => updateActiveAgentState({ prompt: e.target.value })}
                      onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleImagine()}
                    />
                  </div>
                  <div className="flex justify-between gap-3 flex-wrap">
                    <div className="flex gap-2">
                      <button 
                        onClick={handleBrainstorm}
                        disabled={activeAgent.isThinking || activeAgent.isBrainstorming}
                        className="flex items-center gap-2 bg-purple-600/20 hover:bg-purple-600/40 border border-purple-500/30 text-purple-400 px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all"
                      >
                        {activeAgent.isBrainstorming ? <ArrowPathIcon className="w-3 h-3 animate-spin" /> : <BeakerIcon className="w-3 h-3" />}
                        Brainstorm Idea
                      </button>
                      
                      {/* Update Text Only Button - Now visible if prompt exists and context is available */}
                      {context && activeAgent.prompt.trim() && (
                        <button
                          onClick={() => confirmAddToStory('update_text_only')}
                          disabled={activeAgent.isThinking || activeAgent.isBrainstorming || activeAgent.isInjecting}
                          className="flex items-center gap-2 bg-blue-600/20 hover:bg-blue-600/40 border border-blue-500/30 text-blue-400 px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all"
                          title="Apply this text to the page without generating a new image"
                        >
                          {activeAgent.isInjecting ? <ArrowPathIcon className="w-3 h-3 animate-spin" /> : <CheckIcon className="w-3 h-3" />}
                          Update Text Only
                        </button>
                      )}
                    </div>

                    <button 
                      onClick={handleImagine}
                      disabled={activeAgent.isThinking || activeAgent.isBrainstorming || !activeAgent.prompt.trim()}
                      className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-2 rounded-lg text-xs font-bold uppercase tracking-widest disabled:opacity-50 transition-all shadow-lg shadow-emerald-900/20 ml-auto"
                    >
                      {activeAgent.isThinking ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <ChatBubbleLeftRightIcon className="w-4 h-4" />}
                      {activeAgent.isThinking ? 'Dreaming...' : 'Imagine'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4">
                  <div className="aspect-video rounded-xl overflow-hidden border border-gray-800 relative group">
                    <img src={`data:image/png;base64,${activeAgent.previewScene.imageBase64}`} alt="Preview" className="w-full h-full object-cover" />
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black/80 to-transparent p-4">
                       <p className="text-xs text-white/90 line-clamp-2 italic">{activeAgent.previewScene.text}</p>
                    </div>
                  </div>
                  
                  <div className="flex gap-3">
                    <button 
                      onClick={() => updateActiveAgentState({ previewScene: null })}
                      className="py-3 px-4 rounded-lg border border-gray-700 text-gray-400 hover:text-white hover:bg-gray-800 text-xs font-bold uppercase tracking-widest transition-colors"
                    >
                      Discard
                    </button>
                    
                    {context && (
                        <button 
                        onClick={() => confirmAddToStory('update')}
                        disabled={activeAgent.isInjecting}
                        className="flex-1 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-widest shadow-lg shadow-emerald-900/20 flex items-center justify-center gap-2 transition-all hover:scale-[1.02] disabled:opacity-50"
                        >
                        {activeAgent.isInjecting ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <ArrowPathIcon className="w-4 h-4" />}
                        <span>Update Page {context.index + 1}</span>
                        </button>
                    )}

                    <button 
                      onClick={() => confirmAddToStory('inject')}
                      disabled={activeAgent.isInjecting}
                      className="py-3 px-6 rounded-lg bg-gray-800 hover:bg-gray-700 text-white text-xs font-bold uppercase tracking-widest border border-gray-600 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                    >
                      <PlusIcon className="w-4 h-4" />
                      <span>Insert New</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
