/** Side of a centred square that covers a box at every angle: its inscribed circle must reach the corners. */
export const coverSide = (width: number, height: number) => Math.ceil(Math.hypot(width, height));

export const MATCH_OVERLAP = 0.3;
/** Diameter of each of the two overlapping match circles, always leaving a margin at the screen edges. */
export const matchCircle = (screenWidth: number, margin = 32) =>
  Math.floor(Math.min(210, (screenWidth - margin * 2) / (2 - MATCH_OVERLAP)));

/** A person in the room, width to height. Their placeholder has the same shape, so nothing jumps. */
export const CARD_SHAPE = 0.66;
