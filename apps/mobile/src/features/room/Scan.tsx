import { useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { parseJoinCode } from '@aura/shared';
import { Button, Field, radius, Screen, T } from '../../ui';
import { Header } from '../common/Header';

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
    if (!parsed) return setError('That is not an event code.');
    done.current = true;
    router.replace({ pathname: '/join', params: { code: parsed } });
  }

  return (
    <Screen
      footer={
        typing ? (
          <>
            <Button title="Continue" disabled={!code.trim()} onPress={() => open(code)} />
            {canScan ? <Button title="Scan instead" kind="quiet" onPress={() => { setTyping(false); setError(null); }} /> : null}
          </>
        ) : (
          <>
            {permission?.granted ? null : permission?.canAskAgain === false ? (
              <Button title="Open settings to allow the camera" onPress={() => void Linking.openSettings()} />
            ) : (
              <Button title="Allow the camera" onPress={() => void requestPermission()} />
            )}
            <Button title="Enter code instead" kind="secondary" onPress={() => { setTyping(true); setError(null); }} />
          </>
        )
      }
    >
      <Header title={typing ? 'Enter code' : 'Scan to join'} />
      {typing ? (
        <Field label="Event code" value={code} onChangeText={(v) => { setCode(v); setError(null); }} autoCapitalize="characters"
          autoCorrect={false} autoFocus error={error} hint="It is shown under the QR code on the host screen."
          onSubmitEditing={() => open(code)} />
      ) : (
        <>
          <T tone="muted">The camera is used to read the event code.</T>
          {permission?.granted ? (
            <View style={{ width: '100%', aspectRatio: 1, borderRadius: radius.lg, overflow: 'hidden' }}>
              <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={({ data }) => open(data)} />
            </View>
          ) : permission ? (
            <T>Without the camera you can still type the code.</T>
          ) : null}
          {error ? <T tone="danger" accessibilityRole="alert">{error}</T> : null}
        </>
      )}
    </Screen>
  );
}
