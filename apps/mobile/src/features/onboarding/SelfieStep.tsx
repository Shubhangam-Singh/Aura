import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { POSES } from '@aura/shared';
import { useApi } from '../../lib/context';
import { prepareImage } from '../../lib/files';
import { Button, ErrorState, Loading, radius, Screen, T } from '../../ui';
import { useAction } from '../common/useAction';
import type { StepProps } from './types';

/** The selfie is taken here, with the camera. There is no gallery option on purpose. */
export function SelfieStep({ me, done, progress, signOut }: StepProps) {
  const api = useApi();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [request, setRequest] = useState<{ id: string; pose_code: string } | null>(null);
  const [shot, setShot] = useState<{ uri: string; width: number; height: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { busy, error, setError, run } = useAction();
  const finished = useRef(done);
  finished.current = done;

  useEffect(() => {
    void run(() => api.startVerification()).then((r) => {
      if (r?.ok) setRequest({ id: r.id, pose_code: r.pose_code });
      else if (r?.error === 'already_done') finished.current();
    });
  }, [api, run, attempt]);

  async function take() {
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 0.8, exif: false });
      if (photo) setShot(photo);
    } catch {
      setError('The camera did not take the picture. Try again.');
    }
  }

  async function send() {
    const result = await run(async () =>
      api.submitSelfie(await prepareImage(shot!.uri, shot!.width, shot!.height), request!.id),
    );
    if (result?.ok) done();
  }

  const granted = permission?.granted;
  const footer = (
    <>
      {error ? <T tone="danger" accessibilityRole="alert" center>{error}</T> : null}
      {!request ? null : !granted ? (
        permission?.canAskAgain === false ? (
          <Button title="Open settings to allow the camera" onPress={() => void Linking.openSettings()} />
        ) : (
          <Button title="Allow the camera" onPress={() => void requestPermission()} />
        )
      ) : shot ? (
        <>
          <Button title="Send for checking" busy={busy} onPress={() => void send()} />
          <Button title="Retake" kind="quiet" disabled={busy} onPress={() => setShot(null)} />
        </>
      ) : (
        <Button title="Take selfie" disabled={!ready && Platform.OS !== 'web'} onPress={() => void take()} />
      )}
      {signOut}
    </>
  );

  return (
    <Screen footer={footer}>
      {progress}
      <T variant="title">Selfie check</T>
      {me.verification_status === 'rejected' ? (
        <T tone="danger">Your last selfie was not approved{me.verification_note ? `: ${me.verification_note}` : '.'}</T>
      ) : null}
      <T tone="muted">
        A person compares this with your photos. Others never see it, and it is deleted within 7 days of the decision.
        “Photo checked” means the photos matched. It does not prove identity, age or character.
      </T>
      {!request ? (
        error ? <ErrorState what="the selfie check" error={null} onRetry={() => setAttempt((a) => a + 1)} /> : <Loading label="Getting your pose" />
      ) : (
        <>
          <T variant="heading" accessibilityLiveRegion="polite">{POSES[request.pose_code] ?? 'Look at the camera'}</T>
          {!granted ? (
            <T>The camera is needed for this step only when you take the selfie.</T>
          ) : (
            <View style={{ width: '100%', maxWidth: 320, alignSelf: 'center', aspectRatio: 3 / 4, borderRadius: radius.lg, overflow: 'hidden' }}>
              {shot ? (
                <Image source={{ uri: shot.uri }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel="Your selfie" />
              ) : (
                <CameraView ref={camera} style={{ flex: 1 }} facing="front" mirror onCameraReady={() => setReady(true)} />
              )}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}
