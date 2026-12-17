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
  bengaluru: {
    mixed: ["#1f4a22", "#f6fbee", "#8a1c10"],
    gulmohar: ["#7a1c0c", "#fff8f0", "#d8401e"],
    raintree: ["#1c4424", "#f4fbec", "#5a9a3a"],
    jacaranda: ["#2e2470", "#f8f6fd", "#7a5ad0"],
    tabebuia: ["#7a1446", "#fff6f9", "#e05a98"],
    noir: ["#1e201c", "#faf8f0", "#c89a3a"],
  },
  backwaters: {
    mixed: ["#1a4a2a", "#f2fbf6", "#b88a3a"],
    monsoon: ["#0e4444", "#f1fafb", "#2a8a8a"],
    paddy: ["#3a520e", "#f8fbea", "#9ab82a"],
    lotus: ["#80124a", "#fff6f9", "#e05a98"],
    dusk: ["#2a2466", "#f8f5fd", "#e8903a"],
    noir: ["#1c201e", "#f8faf4", "#c89a3a"],
  },
  bonsai: {
    mixed: ["#1c4826", "#fbf9f1", "#8a1e10"],
    maple: ["#8a1e10", "#fdf8f1", "#e0501e"],
    blossom: ["#80144a", "#fdf7f9", "#f08ab8"],
    moss: ["#3c4e10", "#f9faee", "#8aa82a"],
    juniper: ["#12443a", "#f4fafa", "#2a8a7a"],
    noir: ["#1e201c", "#faf8f2", "#c89a3a"],
  },
  holi: {
    mixed: ["#6a1048", "#fffefc", "#f6c21e"],
    gulal: ["#6a1048", "#fff8fa", "#e8286a"],
    sunshine: ["#6a3206", "#fffcf0", "#f6a81e"],
    teal: ["#0e3a5a", "#f6fcfd", "#1eb4b4"],
    violet: ["#4a146a", "#faf6fe", "#8a3ad8"],
    noir: ["#1e1b1c", "#faf8f4", "#c89a3a"],
  },
  eid: {
    mixed: ["#0e3a4a", "#fbfaf4", "#f0a020"],
    emerald: ["#0e4a30", "#f6fbf4", "#28b45a"],
    sapphire: ["#14246a", "#f6f8fd", "#3a7af0"],
    amethyst: ["#4a146a", "#faf6fe", "#b05af0"],
    rose: ["#6a1030", "#fff8f6", "#e0a080"],
    noir: ["#1e1b1c", "#faf8f4", "#c89a3a"],
  },
};
