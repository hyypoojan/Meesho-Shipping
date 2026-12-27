export interface SolidColorPreset {
  id: string;
  name: string;
  hex: string;
  luminance: 'light' | 'mid' | 'dark';
}

export interface GradientPreset {
  id: string;
  name: string;
  colors: string[];
  angle: number;
  luminance: 'light' | 'mid' | 'dark';
}

export const SOLID_COLORS: SolidColorPreset[] = [
  { id: 'white', name: 'Pure White', hex: '#FFFFFF', luminance: 'light' },
  { id: 'ivory', name: 'Warm Ivory', hex: '#FAF6F0', luminance: 'light' },
  { id: 'beige', name: 'Soft Beige', hex: '#E8DDD0', luminance: 'light' },
  { id: 'sand', name: 'Warm Sand', hex: '#D9C8B4', luminance: 'light' },
  { id: 'cream-gold', name: 'Cream Gold', hex: '#F3E7CC', luminance: 'light' },
  { id: 'blush', name: 'Blush Pink', hex: '#F6DDE2', luminance: 'light' },
  { id: 'pastel-pink', name: 'Pastel Pink', hex: '#F1C6D3', luminance: 'light' },
  { id: 'rose', name: 'Dusty Rose', hex: '#D89AA8', luminance: 'mid' },
  { id: 'lavender', name: 'Soft Lavender', hex: '#DDD4F0', luminance: 'light' },
  { id: 'purple', name: 'Muted Plum', hex: '#8E6FA3', luminance: 'dark' },
  { id: 'powder-blue', name: 'Powder Blue', hex: '#CFE0EC', luminance: 'light' },
  { id: 'slate-blue', name: 'Slate Blue', hex: '#607D9B', luminance: 'dark' },
  { id: 'sage', name: 'Sage Green', hex: '#C7D6C8', luminance: 'light' },
  { id: 'olive', name: 'Soft Olive', hex: '#7F8C6E', luminance: 'dark' },
  { id: 'mint', name: 'Mist Mint', hex: '#D4EAE2', luminance: 'light' },
  { id: 'peach', name: 'Soft Peach', hex: '#F6D9C6', luminance: 'light' },
  { id: 'butter', name: 'Butter Cream', hex: '#F7EDC8', luminance: 'light' },
  { id: 'caramel', name: 'Warm Caramel', hex: '#B98E6C', luminance: 'mid' },
  { id: 'brown', name: 'Espresso Brown', hex: '#5A4032', luminance: 'dark' },
  { id: 'cocoa', name: 'Soft Cocoa', hex: '#7E6152', luminance: 'dark' },
  { id: 'pearl-gray', name: 'Pearl Gray', hex: '#E3E3E1', luminance: 'light' },
  { id: 'charcoal', name: 'Soft Charcoal', hex: '#302F2D', luminance: 'dark' },
  { id: 'black', name: 'Jet Black', hex: '#141413', luminance: 'dark' },
  { id: 'teal-slate', name: 'Deep Teal', hex: '#284C57', luminance: 'dark' },
];

export const GRADIENT_PRESETS: GradientPreset[] = [
  { id: 'pink-purple', name: 'Pink to Purple', colors: ['#F4A8C7', '#A688E0'], angle: 135, luminance: 'mid' },
  { id: 'blue-cyan', name: 'Blue to Cyan', colors: ['#7DAEE8', '#9AE4E6'], angle: 135, luminance: 'light' },
  { id: 'orange-pink', name: 'Orange to Pink', colors: ['#F8B88B', '#F09BB8'], angle: 120, luminance: 'light' },
  { id: 'beige-brown', name: 'Beige to Brown', colors: ['#ECE1D3', '#8B6B54'], angle: 145, luminance: 'mid' },
  { id: 'lavender-pink', name: 'Lavender to Pink', colors: ['#D2C1F0', '#F5BDD4'], angle: 135, luminance: 'light' },
  { id: 'gold-cream', name: 'Gold to Cream', colors: ['#DFB977', '#FAF2DE'], angle: 135, luminance: 'light' },
  { id: 'black-grey', name: 'Black to Grey', colors: ['#1A1918', '#6B6863'], angle: 140, luminance: 'dark' },
  { id: 'rose-peach', name: 'Rose to Peach', colors: ['#E8A4B4', '#F8D4B8'], angle: 125, luminance: 'light' },
  { id: 'sage-cream', name: 'Sage to Cream', colors: ['#B7CCB9', '#F4EFE4'], angle: 150, luminance: 'light' },
  { id: 'sky-lavender', name: 'Sky to Lavender', colors: ['#B8D4F2', '#D8C7EE'], angle: 135, luminance: 'light' },
  { id: 'ocean-mint', name: 'Ocean to Mint', colors: ['#5B8FA3', '#BFE3D8'], angle: 135, luminance: 'mid' },
  { id: 'cocoa-sand', name: 'Cocoa to Sand', colors: ['#6B4E3D', '#E2D0BC'], angle: 150, luminance: 'mid' },
  { id: 'berry-blush', name: 'Berry to Blush', colors: ['#A66384', '#F2CBD8'], angle: 130, luminance: 'mid' },
  { id: 'honey-ivory', name: 'Honey to Ivory', colors: ['#E6C68A', '#FCF8EE'], angle: 125, luminance: 'light' },
  { id: 'slate-silver', name: 'Slate to Silver', colors: ['#424B54', '#C5CBD1'], angle: 145, luminance: 'mid' },
  { id: 'coral-lilac', name: 'Coral to Lilac', colors: ['#F2A999', '#C7B6E8'], angle: 120, luminance: 'light' },
  { id: 'forest-sage', name: 'Forest to Sage', colors: ['#38544A', '#B8CEBE'], angle: 145, luminance: 'mid' },
  { id: 'pearl-champagne', name: 'Pearl to Champagne', colors: ['#F7F5F2', '#DFCFB6'], angle: 135, luminance: 'light' },
  { id: 'midnight-indigo', name: 'Midnight to Indigo', colors: ['#1C2033', '#525C87'], angle: 135, luminance: 'dark' },
  { id: 'apricot-cream', name: 'Apricot to Cream', colors: ['#F2C19E', '#FDF5EB'], angle: 130, luminance: 'light' },
];

export const STICKER_PALETTES_ON_LIGHT = [
  '#C48B9F', // dusty rose
  '#B69262', // muted gold
  '#7D8B74', // sage
  '#7E6E9E', // soft plum
  '#5D7C93', // slate blue
  '#A6725B', // warm terracotta
  '#4A4540', // warm charcoal
  '#D4887C', // coral clay
  '#6B9080', // eucalyptus
  '#8C6E58', // mocha
];

export const STICKER_PALETTES_ON_DARK = [
  '#FFFFFF', // crisp white
  '#F6EAD4', // warm cream
  '#F3D1DC', // blush
  '#E5CF9F', // champagne gold
  '#D8E8DF', // pale mint
  '#DED6F0', // pale lavender
  '#CFE1F2', // soft sky
  '#F7D8C3', // pale peach
];

export function estimateHexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function pickContrastColor(bgHex: string, poolLight: string[], poolDark: string[]): string {
  const lum = estimateHexLuminance(bgHex);
  const pool = lum < 0.45 ? poolDark : poolLight;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function pickAverageHex(colors: string[]): string {
  if (colors.length === 1) return colors[0];
  let r = 0;
  let g = 0;
  let b = 0;
  for (const hex of colors) {
    const clean = hex.replace('#', '');
    r += parseInt(clean.slice(0, 2), 16);
    g += parseInt(clean.slice(2, 4), 16);
    b += parseInt(clean.slice(4, 6), 16);
  }
  const n = colors.length;
  const toHex = (v: number) => Math.round(v / n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
