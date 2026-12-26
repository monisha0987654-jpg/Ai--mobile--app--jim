export const Colors = {
  // Deep obsidian & graphite surface system
  bg: {
    deepest: '#07080B',
    primary: '#090B10',
    secondary: '#0D0F14',
    card: '#12151E',
    cardHover: '#171B26',
    elevated: '#1D2230',
  },
  // Luxury champagne gold, electric emerald & metallic silver system
  accent: {
    magenta: '#D6B98C',
    pink: '#EAD7B7',
    rose: '#C2A06C',
    violet: '#CBD5E1',
    electric: '#10B981',
    blue: '#38BDF8',
    gold: '#D6B98C',
    warmGold: '#EAD7B7',
    coral: '#F87171',
    red: '#EF4444',
    cyan: '#38BDF8',
    teal: '#34D399',
    mint: '#34D399',
  },
  primary: {
    start: '#10B981',
    end: '#059669',
  },
  text: {
    primary: '#F8FAFC',
    secondary: '#94A3B8',
    muted: '#64748B',
    accent: '#D6B98C',
    gold: '#EAD7B7',
    violet: '#CBD5E1',
    blue: '#38BDF8',
  },
  status: {
    success: '#34D399',
    warning: '#FBBF24',
    error: '#F87171',
    info: '#38BDF8',
  },
  border: {
    subtle: 'rgba(255,255,255,0.06)',
    light: 'rgba(255,255,255,0.10)',
    accent: 'rgba(214,185,140,0.28)',
    gold: 'rgba(214,185,140,0.32)',
    violet: 'rgba(16,185,129,0.24)',
  },
  overlay: {
    card: 'rgba(18,21,30,0.86)',
    glass: 'rgba(13,15,20,0.78)',
    light: 'rgba(255,255,255,0.04)',
    glow: 'rgba(214,185,140,0.08)',
  },
};

export const Luxury = {
  obsidian: '#07080B',
  charcoal: '#12151E',
  plum: '#161410',
  plumDeep: '#0D0F14',
  champagne: '#D6B98C',
  ivory: '#F8FAFC',
  silver: '#CBD5E1',
  violetSoft: '#EAD7B7',
};

export const Culinary = {
  ivory: '#FAF6EE',
  cream: '#F2EBDD',
  paper: '#FFFDF9',
  ink: '#2A2622',
  inkSoft: '#5B5349',
  inkMuted: '#7D7468',
  forest: '#1E4D3B',
  forestDeep: '#143427',
  sage: '#9DB293',
  sageSoft: '#E3EADB',
  peach: '#F4C7A4',
  peachSoft: '#FBE9DC',
  terracotta: '#A9552F',
  champagne: '#B8914A',
  line: 'rgba(42,38,34,0.10)',
  lineStrong: 'rgba(42,38,34,0.18)',
  danger: '#A23B2A',
  success: '#2F7D5B',
  scrim: 'rgba(42,38,34,0.45)',
} as const;

export const Typography = {
  hero: { fontSize: 38, fontWeight: '800' as const, lineHeight: 44 },
  h1: { fontSize: 28, fontWeight: '700' as const, lineHeight: 34 },
  h2: { fontSize: 22, fontWeight: '700' as const, lineHeight: 28 },
  h3: { fontSize: 18, fontWeight: '600' as const, lineHeight: 24 },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
  bodyLarge: { fontSize: 17, fontWeight: '400' as const, lineHeight: 24 },
  caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  label: { fontSize: 12, fontWeight: '600' as const, lineHeight: 16 },
  micro: { fontSize: 10, fontWeight: '600' as const, lineHeight: 14 },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
};

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
};

export const Gradients = {
  bg: ['#07080B', '#090B10', '#0D0F14'],
  bgSubtle: ['#07080B', '#0D0F14'],
  card: ['rgba(18,21,30,0.92)', 'rgba(13,15,20,0.82)'],
  accentGlow: ['rgba(214,185,140,0.14)', 'rgba(16,185,129,0.06)'],
  goldGlow: ['rgba(214,185,140,0.14)', 'rgba(214,185,140,0.03)'],
  violetBlue: ['#10B981', '#059669'],
  goldWarm: ['#D6B98C', '#EAD7B7'],
};
