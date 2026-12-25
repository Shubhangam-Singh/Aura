export const color = {
  ink: '#14110F',
  surface: '#211C19',
  raised: '#2C2521',
  line: '#3D342E',
  /** Edges of things you can use, such as fields and empty check marks: 3:1 against every background. */
  edge: '#857A70',
  bone: '#F4EDE4',
  muted: '#A89D92',
  marigold: '#FFB22E',
  vermilion: '#FF5A36',
  seaglass: '#6FD6C0',
  danger: '#FF6B6B',
} as const;

/** 4 point scale. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
/** Distance from the screen edge, the same on every screen. */
export const gutter = 20;
export const radius = { sm: 8, md: 16, lg: 24, pill: 999 } as const;
export const touch = 48;
/** Fields, main buttons and the send bar share one height. */
export const control = 52;
/** Screens, sheets and presses. */
export const motion = { quick: 150, normal: 220 } as const;

export const font = {
  display: 'BricolageGrotesque_700Bold',
  body: 'Figtree_400Regular',
  strong: 'Figtree_600SemiBold',
} as const;

export const type = {
  title: { fontFamily: font.display, fontSize: 28, lineHeight: 34, color: color.bone },
  heading: { fontFamily: font.display, fontSize: 20, lineHeight: 26, color: color.bone },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 23, color: color.bone },
  strong: { fontFamily: font.strong, fontSize: 16, lineHeight: 22, color: color.bone },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted },
} as const;
