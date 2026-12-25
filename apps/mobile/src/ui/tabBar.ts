/** The phone's gesture or button area is added on top of our bar, not taken out of it. */
/** The words under the icons grow up to 1.4 times, and the bar with them. */
export const TAB_TEXT_MAX = 1.4;
export const tabBarSize = (bottomInset: number, textScale = 1) => ({
  height: 64 + Math.ceil((Math.min(textScale, TAB_TEXT_MAX) - 1) * 24) + bottomInset, paddingBottom: bottomInset, paddingTop: 8,
});
