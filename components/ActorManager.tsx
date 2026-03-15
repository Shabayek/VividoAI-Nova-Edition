
import React, { useRef, useState } from 'react';
import { GlobalActor } from '../types';
import { XMarkIcon, IdentificationIcon, TrashIcon, ArrowUpTrayIcon, ArrowPathIcon, CheckIcon, UserGroupIcon, ExclamationTriangleIcon } from '@heroicons/react/24/solid';
import { detectFacesWithRekognition } from '../services/novaService';

interface ActorManagerProps {
  isOpen: boolean;
  onClose: () => void;
  actors: GlobalActor[];
  onUpdateActors: (actors: GlobalActor[]) => void;
  onPaidKeyRequired: () => void;
}

interface PendingActor {
  id: string;
  imageBase64: string;
  name: string;
  isOriginal?: boolean; // To identify the source upload
  isDetecting?: boolean;
  detectError?: string | null;
}

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = error => reject(error);
  });
};

const cropImage = (imageBase64: string, box: { x: number; y: number; width: number; height: number; }): Promise<string> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.src = `data:image/jpeg;base64,${imageBase64}`;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            if (!ctx) return reject('Canvas context not available');

            const sx = img.width * box.x;
            const sy = img.height * box.y;
            const sWidth = img.width * box.width;
            const sHeight = img.height * box.height;

            const size = Math.max(sWidth, sHeight) * 1.2; // Add some padding
            canvas.width = size;
            canvas.height = size;
            
            const destX = (size - sWidth) / 2;
            const destY = (size - sHeight) / 2;

            ctx.drawImage(img, sx, sy, sWidth, sHeight, destX, destY, sWidth, sHeight);
            resolve(canvas.toDataURL('image/jpeg').split(',')[1]);
        };
        img.onerror = reject;
    });
};

export const ActorManager: React.FC<ActorManagerProps> = ({ isOpen, onClose, actors, onUpdateActors, onPaidKeyRequired }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<'idle' | 'processing' | 'confirming'>('idle');
  const [pendingActors, setPendingActors] = useState<PendingActor[]>([]);

  const resetState = () => {
    setView('idle');
    setPendingActors([]);
  };
  
  const handleClose = () => {
    resetState();
    onClose();
  };
  
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setView('processing');
    const newPendingActors: PendingActor[] = [];

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file && file.type.startsWith('image/')) {
            const originalImageBase64 = await fileToBase64(file);
            newPendingActors.push({
                id: `pending-${Date.now()}-${i}`,
                imageBase64: originalImageBase64,
                name: file.name.split('.').slice(0, -1).join('.') || 'New Actor',
                isOriginal: true,
                isDetecting: false,
                detectError: null,
            });
        }
    }
    
    if (newPendingActors.length > 0) {
        setPendingActors(newPendingActors);
        setView('confirming');
    } else {
        setView('idle');
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDetectFacesRequest = async (actorId: string) => {
    const actorToProcess = pendingActors.find(p => p.id === actorId);
    if (!actorToProcess) return;

    setPendingActors(prev => prev.map(p => p.id === actorId ? { ...p, isDetecting: true, detectError: null } : p));

    try {
        const detectedFaces = await detectFacesWithRekognition(actorToProcess.imageBase64);
        
        if (detectedFaces.length > 0) {
            const newFaceActors: PendingActor[] = await Promise.all(detectedFaces.map(async (face, index) => {
                const croppedFaceBase64 = await cropImage(actorToProcess.imageBase64, face.boundingBox);
                return {
                    id: `${actorToProcess.id}-face-${index}`,
                    imageBase64: croppedFaceBase64,
                    name: face.suggestedName,
                    isOriginal: false,
                };
            }));

            setPendingActors(prev => {
                const index = prev.findIndex(p => p.id === actorId);
                if (index === -1) return prev;
                const newActors = [...prev];
                newActors.splice(index, 1, ...newFaceActors);
                return newActors;
            });
        } else {
            setPendingActors(prev => prev.map(p => p.id === actorId ? { ...p, isDetecting: false, detectError: "No faces were detected in this image." } : p));
        }
    } catch (error: any) {
        console.error("Face detection failed:", error);
        const errorText = error?.message || String(error);
        
        let errorMessage = "Face detection failed. Check AWS credentials and Rekognition permissions.";
        if (errorText.includes('credentials') || errorText.includes('403')) {
            errorMessage = "AWS credentials required. Please configure your AWS credentials in the KEY settings.";
            onPaidKeyRequired();
        }

        setPendingActors(prev => prev.map(p => p.id === actorId ? { ...p, isDetecting: false, detectError: errorMessage } : p));
    }
};


  const handlePendingNameChange = (id: string, newName: string) => {
    setPendingActors(prev => prev.map(p => p.id === id ? { ...p, name: newName } : p));
  };
  
  const handleRemovePendingActor = (id: string) => {
    setPendingActors(prev => prev.filter(p => p.id !== id));
  };

  const handleConfirmActors = () => {
    const newActors: GlobalActor[] = pendingActors.map(p => ({
        id: `actor-${Date.now()}-${Math.random()}`,
        name: p.name,
        imageBase64: p.imageBase64
    }));

    onUpdateActors([...actors, ...newActors]);
    resetState();
  };
  
  const handleNameChange = (id: string, newName: string) => {
    const updatedActors = actors.map(actor => 
      actor.id === id ? { ...actor, name: newName } : actor
    );
    onUpdateActors(updatedActors);
  };

  const handleRemoveActor = (id: string) => {
    onUpdateActors(actors.filter(actor => actor.id !== id));
  };

  if (!isOpen) return null;

  const renderContent = () => {
    switch(view) {
      case 'processing':
        return (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-12 text-gray-500">
            <ArrowPathIcon className="w-10 h-10 text-purple-400 animate-spin" />
            <p className="mt-4 font-bold">Loading Images...</p>
            <p className="text-xs mt-1">Preparing your uploads for casting.</p>
          </div>
        );
      case 'confirming':
        return (
          <>
            <div className="flex-1 overflow-y-auto pr-2 space-y-4">
              <div className="text-center p-3 mb-4 bg-purple-900/20 border border-purple-500/30 rounded-lg">
                <p className="text-xs text-purple-300">
                  If an image has multiple people, use <span className="font-bold">Face Detection</span> to identify individual actors.
                </p>
                <p className="text-[10px] text-purple-400/70 mt-1">
                  Note: Requires AWS Rekognition service access.
                </p>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {pendingActors.map(actor => (
                  <div key={actor.id} className="bg-gray-900/50 border border-gray-800 rounded-lg overflow-hidden group relative flex flex-col">
                    <div className="aspect-square relative">
                      <img src={`data:image/jpeg;base64,${actor.imageBase64}`} alt={actor.name} className="w-full h-full object-cover" />
                       {actor.isDetecting && (
                         <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-purple-400">
                            <ArrowPathIcon className="w-6 h-6 animate-spin"/>
                            <span className="text-[9px] mt-2 font-bold uppercase tracking-wider">Detecting...</span>
                         </div>
                       )}
                    </div>
                    <div className="p-2 flex-grow flex flex-col">
                      <input
                        type="text"
                        value={actor.name}
                        onChange={(e) => handlePendingNameChange(actor.id, e.target.value)}
                        placeholder="Actor Name"
                        className="w-full bg-transparent text-white text-xs text-center outline-none border-b border-gray-700 focus:border-purple-400 transition-colors"
                      />
                      {actor.isOriginal && (
                        <button 
                            onClick={() => handleDetectFacesRequest(actor.id)}
                            disabled={actor.isDetecting}
                            className="mt-2 w-full flex items-center justify-center gap-2 bg-purple-600/50 hover:bg-purple-600/80 text-white px-2 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-widest transition-all disabled:opacity-50 disabled:cursor-wait"
                        >
                            <UserGroupIcon className="w-3 h-3"/>
                            Detect Faces
                        </button>
                      )}
                      {actor.detectError && (
                          <div className="mt-2 flex items-start gap-1.5 text-red-400 text-center bg-red-900/30 p-1.5 rounded-md">
                            <ExclamationTriangleIcon className="w-3 h-3 mt-0.5 flex-shrink-0"/>
                            <p className="text-[9px] leading-tight">{actor.detectError}</p>
                          </div>
                      )}
                    </div>
                    <button onClick={() => handleRemovePendingActor(actor.id)} className="absolute top-1 right-1 p-1 bg-red-600/80 hover:bg-red-500 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50" disabled={actor.isDetecting}>
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-6 flex-shrink-0 flex items-center justify-end gap-4">
              <button onClick={resetState} className="text-xs font-bold uppercase tracking-widest text-gray-500 hover:text-white transition-colors">Cancel</button>
              <button onClick={handleConfirmActors} className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-widest transition-all">
                <CheckIcon className="w-4 h-4" />
                Add {pendingActors.length} Actor{pendingActors.length !== 1 && 's'} to Cast
              </button>
            </div>
          </>
        );
      case 'idle':
      default:
        return (
          <>
            <div className="flex-1 overflow-y-auto pr-2 space-y-4">
              {actors.length === 0 ? (
                <div className="text-center py-12 text-gray-600">
                  <p>No global actors defined.</p>
                  <p className="text-xs mt-1">Upload images to create your main cast.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {actors.map(actor => (
                    <div key={actor.id} className="bg-gray-900/50 border border-gray-800 rounded-lg overflow-hidden group relative">
                      <div className="aspect-square">
                        <img src={`data:image/jpeg;base64,${actor.imageBase64}`} alt={actor.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="p-2">
                        <input
                          type="text"
                          value={actor.name}
                          onChange={(e) => handleNameChange(actor.id, e.target.value)}
                          placeholder="Actor Name (e.g. Hero)"
                          className="w-full bg-transparent text-white text-xs text-center outline-none border-b border-gray-700 focus:border-purple-400 transition-colors"
                        />
                      </div>
                      <button onClick={() => handleRemoveActor(actor.id)} className="absolute top-1 right-1 p-1 bg-red-600/80 hover:bg-red-500 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity">
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-6 flex-shrink-0">
              <label 
                htmlFor="actor-upload-input" 
                className="w-full p-4 bg-purple-600/20 hover:bg-purple-600/30 border-2 border-dashed border-purple-500/50 rounded-lg text-center text-purple-400 cursor-pointer transition-colors flex flex-col items-center justify-center"
              >
                <ArrowUpTrayIcon className="w-6 h-6 mb-2" />
                <span className="text-sm font-bold">Upload Actor Images</span>
                <span className="text-xs text-gray-500">You can select multiple files</span>
              </label>
              <input
                ref={fileInputRef}
                id="actor-upload-input"
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
          </>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-[#1a1a1c] border border-gray-700 p-6 rounded-2xl max-w-2xl w-full shadow-2xl flex flex-col max-h-[80vh]">
        <div className="flex items-center justify-between mb-4 flex-shrink-0">
          <div className="flex items-center gap-3">
            <IdentificationIcon className="w-6 h-6 text-purple-400" />
            <h3 className="text-lg font-serif text-white">Manage Story Cast</h3>
          </div>
          <button onClick={handleClose} className="text-gray-500 hover:text-white transition-colors">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
        {renderContent()}
      </div>
    </div>
  );
};