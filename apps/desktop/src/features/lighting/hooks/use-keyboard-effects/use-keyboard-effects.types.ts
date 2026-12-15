export interface KeyboardEffectsDraft {
  color: string;
  brightness: number;
  zone: number;
  effect: string;
  speed: number;
  // Used only by wave.
  direction: number;
}

export interface UseKeyboardEffectsResult {
  draft: KeyboardEffectsDraft;
  updateDraft: (change: Partial<KeyboardEffectsDraft>) => void;
  applyZone: () => Promise<void>;
  applyEffect: () => Promise<void>;
}
