import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { parseJoinCode } from '@aura/shared';
import { success } from '../../lib/haptics';
import { Button, color, Field, gutter, IconButton, Icon, MainAction, Screen, space, T, TOP_LIGHT } from '../../ui';
import { DemoHint } from '../../demo/DemoHint';
import { goBack, Header } from '../common/Header';

export function Scan() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  // In a browser the QR reader would be downloaded from someone else's server, so there it is code entry only.
  const canScan = Platform.OS !== 'web';
  const [typing, setTyping] = useState(mode === 'code' || !canScan);
  const [permission, requestPermission] = useCameraPermissions();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);

  function open(raw: string) {
    if (done.current) return;
    const parsed = parseJoinCode(raw);
    if (!parsed) return setError(typing ? 'That is not an event code. It has 10 letters and numbers.' : 'That is a different kind of code. Look for the one on the host’s screen.');
    done.current = true;
    success();
    router.replace({ pathname: '/join', params: { code: parsed } });
  }

  if (typing) {
    return (
      <Screen
        glow={TOP_LIGHT}
        footer={
          <MainAction title="Continue" error={error} missing={code.trim() ? null : 'Type the code from the host’s screen.'} onPress={() => open(code)}>
            {canScan ? <Button title="Scan instead" kind="secondary" icon="scan" onPress={() => { setTyping(false); setError(null); }} /> : null}
          </MainAction>
        }
      >
        <Header title="Type the code" />
        <DemoHint about="event" />
        <Field label="Event code" bad={!!error} value={code} onChangeText={(v) => { setCode(v); setError(null); }} autoCapitalize="characters" autoCorrect={false}
          autoFocus hint="It is under the QR code on the host’s screen. Spaces do not matter." returnKeyType="go" onSubmitEditing={() => code.trim() && open(code)} />
      </Screen>
    );
  }

  if (!permission?.granted) {
    const refused = !!permission && !permission.canAskAgain;
    return (
      <Screen
        footer={
          <MainAction title={refused ? 'Open phone settings' : 'Allow the camera'} onPress={() => void (refused ? Linking.openSettings() : requestPermission())}>
            <Button title="Type the code" kind="secondary" icon="keyboard" onPress={() => setTyping(true)} />
          </MainAction>
        }
      >
        <Header title="Scan to join" />
        <View style={styles.center}>
          <Icon name="scan" size={48} tint={color.marigold} />
          <T variant="heading" center>{refused ? 'The camera is blocked' : 'The camera reads the event code'}</T>
          <T tone="muted" center>{refused ? 'Allow it in your phone’s settings, or type the code.' : 'It is only on while this screen is open. Nothing is recorded.'}</T>
        </View>
      </Screen>
    );
  }
  return <Viewfinder error={error} onCode={open} onType={() => { setTyping(true); setError(null); }} />;
}

function Viewfinder({ error, onCode, onType }: { error: string | null; onCode: (raw: string) => void; onType: () => void }) {
  const [torch, setTorch] = useState(false);
  const [broken, setBroken] = useState(false);
  const focused = useIsFocused();
  useEffect(() => { if (!focused) setTorch(false); }, [focused]);
  return (
    <View style={{ flex: 1, backgroundColor: color.ink }}>
      {focused ? (
        <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => onCode(data)} onMountError={() => setBroken(true)} />
      ) : null}
      <SafeAreaView style={{ flex: 1 }}>
        <View style={[styles.shade, styles.bar]}>
          <IconButton icon="back" label="Back" onPress={goBack} />
          <T variant="heading" style={{ flex: 1 }}>Scan to join</T>
          <IconButton icon={torch ? 'torchOff' : 'torch'} label={torch ? 'Turn the light off' : 'Turn the light on'} onPress={() => setTorch(!torch)} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <View style={[styles.shade, { width: 40 }]} />
          <View style={styles.window} accessible accessibilityLabel="Point the camera at the event code">
            {(['tl', 'tr', 'bl', 'br'] as const).map((c) => <View key={c} style={[styles.corner, styles[c]]} />)}
          </View>
          <View style={[styles.shade, { width: 40 }]} />
        </View>
        <View style={[styles.shade, styles.below]}>
          <T center accessibilityLiveRegion="polite" tone={error || broken ? 'danger' : 'bone'}>
            {broken ? 'The camera could not start. Type the code instead.' : (error ?? 'Point at the code on the host’s screen.')}
          </T>
          <View style={{ alignSelf: 'stretch', gap: space.md }}>
            <DemoHint about="event" />
            <Button title="Type the code" kind="secondary" icon="keyboard" onPress={onType} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  shade: { backgroundColor: 'rgba(20,17,15,0.78)' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm, paddingTop: space.md, paddingBottom: space.xxl },
  window: { flex: 1, aspectRatio: 1, maxHeight: 480 },
  below: { flex: 1, paddingHorizontal: gutter, paddingTop: space.xl, paddingBottom: space.lg, justifyContent: 'space-between', alignItems: 'center' },
  corner: { position: 'absolute', width: 44, height: 44, borderColor: color.marigold },
  tl: { left: 0, top: 0, borderLeftWidth: 5, borderTopWidth: 5, borderTopLeftRadius: 18 },
  tr: { right: 0, top: 0, borderRightWidth: 5, borderTopWidth: 5, borderTopRightRadius: 18 },
  bl: { left: 0, bottom: 0, borderLeftWidth: 5, borderBottomWidth: 5, borderBottomLeftRadius: 18 },
  br: { right: 0, bottom: 0, borderRightWidth: 5, borderBottomWidth: 5, borderBottomRightRadius: 18 },
});
