export const Colors = {
  // Deep charcoal & obsidian surface system
  bg: {
    deepest: '#09090B',
    primary: '#0E0F13',
    secondary: '#121318',
    card: '#16171D',
    cardHover: '#1D1E26',
    elevated: '#23242E',
  },
  // Signature magenta/pink accent + disciplined semantic states
  accent: {
    magenta: '#E11D74',
    pink: '#F43F8E',
    rose: '#BE185D',
    violet: '#E11D74',
    electric: '#BE185D',
    blue: '#60A5FA',
    gold: '#F59E0B',
    warmGold: '#FBBF24',
    coral: '#F87171',
    red: '#EF4444',
    cyan: '#F43F8E',
    teal: '#34D399',
    mint: '#34D399',
  },
  primary: {
    start: '#E11D74',
    end: '#BE185D',
  },
  text: {
    primary: '#FAF8F5',
    secondary: '#9CA3AF',
    muted: '#6B7280',
    accent: '#F43F8E',
    gold: '#F59E0B',
    violet: '#E11D74',
    blue: '#60A5FA',
  },
  status: {
    success: '#34D399',
    warning: '#F59E0B',
    error: '#F87171',
    info: '#60A5FA',
  },
  border: {
    subtle: 'rgba(255,255,255,0.06)',
    light: 'rgba(255,255,255,0.10)',
    accent: 'rgba(225,29,116,0.28)',
    gold: 'rgba(245,158,11,0.25)',
    violet: 'rgba(225,29,116,0.22)',
  },
  overlay: {
    card: 'rgba(22,23,29,0.85)',
    glass: 'rgba(18,19,24,0.72)',
    light: 'rgba(255,255,255,0.04)',
    glow: 'rgba(225,29,116,0.08)',
  },
};

export const Luxury = {
  obsidian: '#09090B',
  charcoal: '#16171D',
  plum: '#3B1228',
  plumDeep: '#240B18',
  champagne: '#E5C384',
  ivory: '#FAF8F5',
  silver: '#D1D5DB',
  violetSoft: '#F43F8E',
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
  bg: ['#09090B', '#0E0F13', '#121318'],
  bgSubtle: ['#09090B', '#0E0F13'],
  card: ['rgba(22,23,29,0.9)', 'rgba(17,18,22,0.75)'],
  accentGlow: ['rgba(225,29,116,0.14)', 'rgba(190,24,93,0.06)'],
  goldGlow: ['rgba(245,158,11,0.10)', 'rgba(245,158,11,0.03)'],
  violetBlue: ['#E11D74', '#BE185D'],
  goldWarm: ['#F59E0B', '#FBBF24'],
};
