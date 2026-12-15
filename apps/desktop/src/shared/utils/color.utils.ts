export const DEFAULT_DRAFT_COLOR = "#ffffff";
export const DEFAULT_DRAFT_BRIGHTNESS = 100;

// Returns the "#rrggbb" form required by color inputs, or null if unreadable.
export const toHexColor = (value: string | null): string | null => {
  const match = value?.trim().match(/^#?([0-9a-f]{6})$/i);

  return match ? `#${match[1].toLowerCase()}` : null;
};
