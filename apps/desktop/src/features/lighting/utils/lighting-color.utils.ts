export interface HsvColor {
  hue: number;
  saturation: number;
  value: number;
}

export const hexToRgb = (hex: string): [number, number, number] => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

export const hexToHsv = (hex: string, neutralHue = 0): HsvColor => {
  const [red, green, blue] = hexToRgb(hex);
  const max = Math.max(red, green, blue);
  const chroma = max - Math.min(red, green, blue);
  let hue = neutralHue;

  if (chroma > 0) {
    if (max === red) hue = (green - blue) / chroma;
    else if (max === green) hue = (blue - red) / chroma + 2;
    else hue = (red - green) / chroma + 4;
    hue = (hue * 60 + 360) % 360;
  }

  return {
    hue,
    saturation: max === 0 ? 0 : (chroma / max) * 100,
    value: (max / 255) * 100,
  };
};

export const hsvToHex = ({ hue, saturation, value }: HsvColor): string => {
  const level = value / 100;
  const channel = (offset: number): string => {
    const position = (offset + hue / 60) % 6;
    const intensity = level - level * (saturation / 100) *
      Math.max(0, Math.min(position, 4 - position, 1));

    return Math.round(intensity * 255).toString(16).padStart(2, "0");
  };

  return `#${channel(5)}${channel(3)}${channel(1)}`;
};
