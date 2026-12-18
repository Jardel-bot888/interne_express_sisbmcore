export const fontKeys = [
  "geist",
  "inter",
  "notoSans",
  "nunitoSans",
  "figtree",
  "roboto",
  "raleway",
  "dmSans",
  "publicSans",
  "outfit",
  "geistMono",
  "geistPixelSquare",
  "jetBrainsMono",
  "notoSerif",
  "robotoSlab",
  "merriweather",
  "lora",
  "playfairDisplay",
] as const;

export type FontKey = (typeof fontKeys)[number];
