import type { HeroId } from "./catalog";

/**
 * Three display colours per palette for the editor's swatches (a dark top,
 * a light floor, an accent), and a frame colour for the no-WebGL fallback.
 * The scenes' own palettes live in scenes/village.ts, scenes/cake.ts,
 * scenes/flowers.ts and scenes/lighthouse.ts.
 */
export const SWATCHES: Record<
  HeroId,
  Record<string, [string, string, string]>
> = {
  tree: {
    mixed: ["#1c3a28", "#f6f8fb", "#b43a36"],
    alpine: ["#1a3626", "#f8fafc", "#6a5a48"],
    frost: ["#16343c", "#eef6fb", "#5a7a9a"],
    holly: ["#1c3822", "#fafaf6", "#a8242a"],
    gilded: ["#223a26", "#fbf5e8", "#b88a3a"],
    midnight: ["#141e30", "#f0f2f8", "#2a304a"],
  },
  village: {
    mixed: ["#3a485e", "#f3efe7", "#b02a30"],
    slate: ["#34425e", "#f3efe7", "#2c4a6e"],
    terracotta: ["#5e2b22", "#f1e2c4", "#9c3a1f"],
    forest: ["#1f3a2c", "#f3efe7", "#a82a2a"],
    midnight: ["#1c2540", "#e6ecf4", "#2f3f7a"],
    heather: ["#3a2440", "#f1e0ea", "#7c2f6a"],
  },
  cake: {
    mixed: ["#3b2418", "#f7d6de", "#c0566a"],
    chocolate: ["#3b2418", "#f3e6d2", "#9a6a2a"],
    berry: ["#5a1424", "#f7d0da", "#b82a4a"],
    blueberry: ["#1f2550", "#dfdcf4", "#3a4a9a"],
    pistachio: ["#1f3a22", "#dceed6", "#4a7a3a"],
    noir: ["#1e1b1c", "#f3eee2", "#b08a3a"],
  },
  flowers: {
    mixed: ["#7a102a", "#fbf4ee", "#4a1a5e"],
    rose: ["#8a102c", "#fdf2f2", "#f8dce4"],
    lilac: ["#4a1a5e", "#f8f4fd", "#e8e4f8"],
    sunset: ["#8a2a12", "#fff6ea", "#fde6d0"],
    meadow: ["#1e4a2a", "#fafbf0", "#1e3a6a"],
    ink: ["#1e202e", "#faf8f4", "#e0deda"],
  },
  lighthouse: {
    mixed: ["#c02830", "#f6eedc", "#1e3a6a"],
    classic: ["#b82028", "#f6eedc", "#3a1a1a"],
    navy: ["#1e346a", "#f3f0e6", "#22305a"],
    sage: ["#3a5a40", "#f4f0e0", "#22302a"],
    sunset: ["#d05a20", "#faeed8", "#8a3a1a"],
    noir: ["#222224", "#f2f0ea", "#1a1a1c"],
  },
  samosa: {
    mixed: ["#5e3a10", "#fdf6ea", "#f0821a"],
    brass: ["#5e3a10", "#fdf5e2", "#d8a84a"],
    chutney: ["#1f3d1a", "#f5fbee", "#4a8a2a"],
    tamarind: ["#4a1420", "#fdf2ec", "#b05a2a"],
    indigo: ["#1c2458", "#f6f8fd", "#5e3a10"],
    noir: ["#1e1c1a", "#faf6ee", "#d6b05a"],
  },
  pizza: {
    mixed: ["#6a1410", "#fffaf2", "#2e6b22"],
    pepperoni: ["#6a1410", "#fff6f0", "#c8281e"],
    verde: ["#24481a", "#f8fbee", "#6a9a2a"],
    funghi: ["#4a3018", "#fbf6ea", "#b5793f"],
    olive: ["#1c1826", "#f8f6fb", "#6a4a8a"],
    noir: ["#1e1b1c", "#f8f4ec", "#c8281e"],
  },
  diwali: {
    mixed: ["#7a1048", "#fff8ee", "#e8a020"],
    kumkum: ["#7a1030", "#fff5f0", "#d8283a"],
    peacock: ["#103a5a", "#f3fbf8", "#1a8a8a"],
    marigold: ["#7a3208", "#fff8e6", "#f08a1c"],
    jewel: ["#4a146a", "#f9f5fd", "#7a3ac8"],
    noir: ["#1e1b1c", "#faf6ee", "#c89a3a"],
  },
  biryani: {
    mixed: ["#5e3810", "#fdf6ea", "#c26a3c"],
    saffron: ["#6b4a00", "#fef6e0", "#f0a030"],
    mint: ["#1f3d1a", "#f5fbee", "#4a8a2a"],
    masala: ["#4a1420", "#fdf2ec", "#b85a38"],
    indigo: ["#1c2458", "#f6f8fd", "#5a3a14"],
    noir: ["#1e1c1a", "#faf6ee", "#c8a05a"],
  },
  dosa: {
    mixed: ["#6a4410", "#fdf8ec", "#3f8f36"],
    ghee: ["#6b4a00", "#fef6e0", "#e6a644"],
    leaf: ["#1f3d1a", "#f5fbee", "#4a9a3c"],
    chilli: ["#6a1a10", "#fdf2ec", "#b8321c"],
    coffee: ["#4a2c14", "#fbf5ea", "#d8c08a"],
    noir: ["#1e1c1a", "#faf6ee", "#d6d8dc"],
  },
  chai: {
    mixed: ["#5a3210", "#fdf7ec", "#c83c2a"],
    masala: ["#5e3012", "#fdf2ec", "#1f6a6a"],
    elaichi: ["#1f3d1a", "#f5fbee", "#3f7a34"],
    kulhad: ["#6a2c14", "#fdf3e8", "#c06a3a"],
    monsoon: ["#1c2458", "#f6f8fd", "#263a8a"],
    noir: ["#1e1c1a", "#faf6ee", "#c8c8c8"],
  },
  burger: {
    mixed: ["#5a3410", "#fef9f0", "#c8281e"],
    classic: ["#5a3410", "#fef6e2", "#f8b82c"],
    garden: ["#24481a", "#f6fbee", "#6ab03a"],
    ketchup: ["#6a1410", "#fdf2ec", "#c8281e"],
    smoky: ["#2a262c", "#f7f6f9", "#f2b85a"],
    noir: ["#1e1c1a", "#faf6ee", "#c8a060"],
  },
  ramen: {
    mixed: ["#5a3010", "#fbf8f0", "#24306a"],
    shoyu: ["#4a2c14", "#fbf5ea", "#2e1e16"],
    miso: ["#6b4a00", "#fef6e0", "#a84a22"],
    matcha: ["#1f4a1a", "#f5fbee", "#2a4a2a"],
    spicy: ["#6a1410", "#fdf2ec", "#8a1a1a"],
    noir: ["#1e1c1a", "#faf6ee", "#f2c14e"],
  },
};
