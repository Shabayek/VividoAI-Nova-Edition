import { brainstormScene } from './novaService';

export interface VoiceCommand {
  type: 'ADD_SCENE' | 'NEXT' | 'PREVIOUS' | 'CHANGE_STYLE' | 'CLEAR_SCENES' | 'DELETE_LAST' | 'UNKNOWN';
  parameters?: {
    sceneDescription?: string;
    style?: string;
  };
}

/**
 * Uses Nova to parse natural language voice commands into structured actions
 */
export const parseVoiceCommand = async (transcript: string): Promise<VoiceCommand> => {
  const prompt = `You are a voice command parser for a visual storytelling application. Parse this user voice command into a structured action.

User said: "${transcript}"

Available commands:
1. ADD_SCENE: User wants to add/create a new scene (extract scene description)
2. NEXT: User wants to go to the next scene
3. PREVIOUS: User wants to go to the previous scene
4. CHANGE_STYLE: User wants to change the art style (extract style name)
5. CLEAR_SCENES: User wants to clear/reset all scenes
6. DELETE_LAST: User wants to delete the last scene
7. UNKNOWN: Command doesn't match any of the above

Return ONLY a valid JSON response with this exact structure:
{
  "type": "ADD_SCENE|NEXT|PREVIOUS|CHANGE_STYLE|CLEAR_SCENES|DELETE_LAST|UNKNOWN",
  "parameters": {
    "sceneDescription": "extracted scene text if ADD_SCENE",
    "style": "extracted style name if CHANGE_STYLE"
  }
}

Examples:
- "add a beach at sunset" → {"type": "ADD_SCENE", "parameters": {"sceneDescription": "a beautiful beach at sunset with golden light reflecting off the water"}}
- "next page" → {"type": "NEXT"}
- "use cyberpunk style" → {"type": "CHANGE_STYLE", "parameters": {"style": "Cyberpunk Neon"}}
- "clear everything" → {"type": "CLEAR_SCENES"}
- "who is the president" → {"type": "UNKNOWN"}`;

  try {
    // Use brainstormScene to get Nova's interpretation, but we need it as JSON
    // For now, use a direct prompt to Nova
    const response = await brainstormScene(prompt, '');
    
    // Try to extract JSON from the response
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return parsed as VoiceCommand;
    }
    
    return { type: 'UNKNOWN' };
  } catch (error) {
    console.error('[VoiceCommandParser] Failed to parse command:', error);
    return { type: 'UNKNOWN' };
  }
};

/**
 * Keyword-based fallback command parser (no API call needed)
 */
export const parseVoiceCommandFallback = (transcript: string): VoiceCommand => {
  const lower = transcript.toLowerCase().trim();
  
  // NEXT
  if (lower.match(/\b(next|skip|forward|next page|next scene)\b/)) {
    return { type: 'NEXT' };
  }
  
  // PREVIOUS
  if (lower.match(/\b(previous|back|backward|previous page|previous scene|go back|rewind)\b/)) {
    return { type: 'PREVIOUS' };
  }
  
  // CLEAR
  if (lower.match(/\b(clear|reset|new story|start over|delete all)\b/)) {
    return { type: 'CLEAR_SCENES' };
  }
  
  // DELETE LAST
  if (lower.match(/\b(delete last|remove last|undo|delete scene)\b/)) {
    return { type: 'DELETE_LAST' };
  }
  
  // CHANGE STYLE (try to match a known style)
  const styles = [
    'Pixar 3D', 'Cinematic Realism', 'Studio Ghibli', 'Cyberpunk Neon',
    'Watercolor Dream', 'Noir Film', 'Vintage 1950s', 'Oil Painting',
    'Comic Book', 'Abstract Expressionism'
  ];
  
  for (const style of styles) {
    if (lower.includes(style.toLowerCase()) || lower.includes(style.split(' ')[0].toLowerCase())) {
      return { type: 'CHANGE_STYLE', parameters: { style } };
    }
  }
  
  // ADD_SCENE (default for anything with substantial content)
  // Matches: "create", "add", "new", "story", "show", "scene", "imagine", etc.
  if (lower.match(/\b(create|add|new|show|imagine|make|tell|write|generate|scene|story|make a|add a|create a|show me|tell me)\b/) && transcript.length > 3) {
    return { type: 'ADD_SCENE', parameters: { sceneDescription: transcript } };
  }
  
  // Fallback: if it's any meaningful text, treat as scene description
  if (transcript.length > 5) {
    return { type: 'ADD_SCENE', parameters: { sceneDescription: transcript } };
  }
  
  return { type: 'UNKNOWN' };
};
