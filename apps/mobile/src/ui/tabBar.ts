/** The phone's gesture or button area is added on top of our bar, not taken out of it. */
export const tabBarSize = (bottomInset: number) => ({ height: 64 + bottomInset, paddingBottom: bottomInset, paddingTop: 8 });
