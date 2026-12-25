import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { T } from './Text';
import { color, motion, radius, space } from './theme';

const SHOWN_FOR = 2200;
const ToastContext = createContext<(text: string) => void>(() => undefined);
/** A short confirmation, such as "Saved". Never for errors or anything that needs an answer. */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const count = useRef(0);
  const show = useCallback((text: string) => setToast({ id: ++count.current, text }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), SHOWN_FOR);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <View pointerEvents="none" style={[styles.place, { bottom: insets.bottom + 200 }]} accessibilityLiveRegion="polite">
        {toast ? (
          <Animated.View key={toast.id} entering={reduce ? undefined : FadeInDown.duration(motion.normal)} exiting={reduce ? undefined : FadeOutDown.duration(motion.quick)} style={styles.pill}>
            <Icon name="check" size={18} tint={color.ink} />
            <T variant="strong" tone="ink">{toast.text}</T>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: color.bone, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.md },
});
