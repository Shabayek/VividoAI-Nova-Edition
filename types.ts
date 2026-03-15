
export interface Scene {
  id: string;
  originalText: string;
  sectionTitle?: string;
  pageTitle?: string;
  visualSignature: VisualStateSignature;
  imageBase64: string | null;
  translations: Record<string, LanguageVersion>;
  isLoading: boolean;
  isImageLoading?: boolean;
  isAnimating?: boolean;
  error?: string;
  textHistory?: string[];
  showRegeneratePrompt?: boolean;
  actorImageBase64?: string | null;
}

export interface LanguageVersion {
  text: string;
  sectionTitle?: string;
  pageTitle?: string;
  audioBase64: string | null;
  isLoading: boolean;
}

export interface VisualStateSignature {
  characterDescription: string;
  environment: string;
  artStyle: string;
  lighting: string;
  currentMood: string;
}

export interface Language {
  code: string;
  name: string;
  flag: string;
  voiceQuality: 'neural' | 'standard' | 'none';
  voiceId?: string;
  voiceLabel?: string;
}

export const SUPPORTED_LANGUAGES: Language[] = [
  { code: 'en', name: 'English', flag: '🇺🇸', voiceQuality: 'neural', voiceId: 'Matthew', voiceLabel: 'Matthew (Natural)' },
  { code: 'en-joanna', name: 'English', flag: '🇺🇸', voiceQuality: 'neural', voiceId: 'Joanna', voiceLabel: 'Joanna (Professional)' },
  { code: 'en-ruth', name: 'English', flag: '🇺🇸', voiceQuality: 'neural', voiceId: 'Ruth', voiceLabel: 'Ruth (Warm)' },
  { code: 'en-stephen', name: 'English', flag: '🇺🇸', voiceQuality: 'neural', voiceId: 'Stephen', voiceLabel: 'Stephen (Authoritative)' },
  { code: 'es', name: 'Spanish', flag: '🇪🇸', voiceQuality: 'neural', voiceId: 'Lucia', voiceLabel: 'Lucia' },
  { code: 'de', name: 'German', flag: '🇩🇪', voiceQuality: 'neural', voiceId: 'Vicki', voiceLabel: 'Vicki' },
  { code: 'it', name: 'Italian', flag: '🇮🇹', voiceQuality: 'neural', voiceId: 'Bianca', voiceLabel: 'Bianca' },
  { code: 'pt', name: 'Portuguese', flag: '🇵🇹', voiceQuality: 'neural', voiceId: 'Camila', voiceLabel: 'Camila' },
  { code: 'fr', name: 'French', flag: '🇫🇷', voiceQuality: 'standard', voiceId: 'Lea', voiceLabel: 'Lea' },
  { code: 'ar', name: 'Arabic', flag: '🇸🇦', voiceQuality: 'standard', voiceId: 'Zeina', voiceLabel: 'Zeina' },
  { code: 'zh', name: 'Chinese', flag: '🇨🇳', voiceQuality: 'standard', voiceId: 'Zhiyu', voiceLabel: 'Zhiyu' },
  { code: 'ja', name: 'Japanese', flag: '🇯🇵', voiceQuality: 'standard', voiceId: 'Mizuki', voiceLabel: 'Mizuki' },
  { code: 'hi', name: 'Hindi', flag: '🇮🇳', voiceQuality: 'standard', voiceId: 'Aditi', voiceLabel: 'Aditi' },
  { code: 'ru', name: 'Russian', flag: '🇷🇺', voiceQuality: 'none' },
  { code: 'ko', name: 'Korean', flag: '🇰🇷', voiceQuality: 'none' },
  { code: 'tr', name: 'Turkish', flag: '🇹🇷', voiceQuality: 'none' },
  { code: 'nl', name: 'Dutch', flag: '🇳🇱', voiceQuality: 'none' },
  { code: 'sv', name: 'Swedish', flag: '🇸🇪', voiceQuality: 'none' },
  { code: 'pl', name: 'Polish', flag: '🇵🇱', voiceQuality: 'none' },
  { code: 'fa', name: 'Farsi', flag: '🇮🇷', voiceQuality: 'none' },
  { code: 'ur', name: 'Urdu', flag: '🇵🇰', voiceQuality: 'none' },
  { code: 'lb', name: 'Luxembourgish', flag: '🇱🇺', voiceQuality: 'none' }
];

export interface StoryArc {
  title: string;
  scenes: {
    text: string;
    pageTitle: string;
    sectionTitle: string;
  }[];
}

export interface VideoSummary {
  id: string;
  title: string;
  uri: string;
  blobUrl?: string; // For local playback
  startPage: number;
  endPage: number;
  createdAt: number;
  thumbnailBase64?: string;
  languageCode: string; // Ensure this is definitely here!
}

export interface GlobalActor {
  id: string;
  name: string;
  description: string;
  imageBase64: string;
  isLoading?: boolean;
}

export const PRESET_STYLES = [
  { name: 'Pixar 3D', icon: '🧸' },
  { name: 'Cinematic Realism', icon: '🎬' },
  { name: 'Studio Ghibli', icon: '🍃' },
  { name: 'Cyberpunk Neon', icon: '🌃' },
  { name: 'Watercolor Dream', icon: '🎨' },
  { name: 'Noir Film', icon: '🕵️' },
  { name: 'Vintage 1950s', icon: '📺' },
  { name: 'Oil Painting', icon: '🖼️' },
  { name: 'Comic Book', icon: '💥' },
  { name: 'Abstract Expressionism', icon: '🌀' }
];
