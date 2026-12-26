import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { POSES } from '@aura/shared';
import type { Me } from '../../lib/api';
import { useApi } from '../../lib/context';
import { sentence } from '../../lib/format';
import { prepareImage } from '../../lib/files';
import { Aura, color, Empty, Icon, Loading, MainAction, radius, Sheet, space, T } from '../../ui';
import { TextLink } from '../common/TextLink';
import { useAction } from '../common/useAction';
import { StepScreen } from './StepScreen';

/** The selfie is taken here, with the camera. There is no gallery option on purpose. */
export function SelfieStep({ me, saved, nav }: { me: Me; saved: () => Promise<unknown>; nav?: ReactNode }) {
  const api = useApi();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [request, setRequest] = useState<{ id: string; pose_code: string } | null>(null);
  const [shot, setShot] = useState<{ uri: string; width: number; height: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [taking, setTaking] = useState(false);
  const [help, setHelp] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { busy, error, setError, run } = useAction();
  const finished = useRef(saved);
  finished.current = saved;
  const sent = me.verification_status === 'pending' || me.verification_status === 'approved';

  useEffect(() => {
    if (sent) return;
    void run(() => api.startVerification()).then((r) => {
      if (r?.ok) setRequest({ id: r.id, pose_code: r.pose_code });
      // The last try arrived but its answer was lost.
      else if (r?.error === 'already_done') void finished.current();
    });
  }, [api, run, attempt, sent]);

  if (sent) {
    return (
      <StepScreen nav={nav} title="Selfie check" action={<MainAction title="Continue" onPress={() => void saved()} />}>
        <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl }}>
          <Aura tags={me.vibe_tags} seed={me.id} style={{ width: 160, height: 160, borderRadius: 80 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon name="check" tint={color.seaglass} />
            <T variant="heading">{api.demoHints ? 'Done' : 'Sent'}</T>
          </View>
          <T tone="muted" center>{api.demoHints?.selfie ?? 'A person checks it before you can join a room.'}</T>
        </View>
      </StepScreen>
    );
  }

  async function take() {
    setTaking(true);
    setError(null);
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 0.8, exif: false });
      if (photo) {
        // "Send" appears where "Take selfie" was: a second tap must not send a picture nobody has seen.
        setTaking(true);
        setShot(photo);
        await new Promise((r) => setTimeout(r, 500));
      }
    } catch {
      setError('The camera did not take the picture. Try again.');
    }
    setTaking(false);
  }
  const send = () =>
    void run(async () => {
      const result = await api.submitSelfie(await prepareImage(shot!.uri, shot!.width, shot!.height), request!.id);
      // It may have arrived although the last answer was lost: the server knows, so ask it.
      if (result.ok || result.error === 'unavailable') await saved();
      return result;
    });

  const granted = permission?.granted;
  const refused = permission && !granted && !permission.canAskAgain;
  const action = !request ? null : !granted ? (
    refused ? (
      <MainAction title="Open phone settings" error="The camera is blocked for this app. Allow it in settings, then come back." onPress={() => void Linking.openSettings()} />
    ) : (
      <MainAction title="Allow the camera" onPress={() => void requestPermission()} />
    )
  ) : shot ? (
    <MainAction title={api.demoHints ? 'Use this picture' : 'Send for checking'} busy={busy || taking} error={error} onPress={send} />
  ) : (
    <MainAction title="Take selfie" busy={taking} error={error} missing={ready ? null : 'Starting the camera…'} onPress={() => void take()} />
  );

  return (
    <StepScreen nav={nav} title="Selfie check" action={action}>
      {me.verification_status === 'rejected' ? (
        <View style={styles.note}>
          <Icon name="alert" tint={color.danger} />
          <View style={{ flex: 1 }}>
            <T variant="strong">Your last selfie was not approved</T>
            {me.verification_note ? <T tone="muted">{sentence(me.verification_note)}</T> : null}
          </View>
        </View>
      ) : null}
      {!request ? (
        error ? <Empty title="The selfie check did not open" body={error} action="Try again" onAction={() => setAttempt((a) => a + 1)} /> : <Loading label="Getting your pose" />
      ) : (
        <>
          <T variant="strong" accessibilityLiveRegion="polite">{shot ? 'Is your face clear, and the pose in the picture?' : `${POSES[request.pose_code] ?? 'Look at the camera'}.`}</T>
          <View style={styles.frame}>
            {!granted ? (
              <View style={styles.center}>
                <Icon name="camera" size={36} tint={color.muted} />
                <T tone="muted" center>The camera is used only for this picture.</T>
              </View>
            ) : shot ? (
              <Image source={{ uri: shot.uri }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel="Your selfie" />
            ) : (
              <CameraView ref={camera} style={{ flex: 1 }} facing="front" mirror onCameraReady={() => setReady(true)}
                onMountError={() => setError('The camera could not start. Close other apps that use it and try again.')} />
            )}
          </View>
          {/* The same height in both states, so the picture you judge is the one you framed. */}
          <View style={{ alignItems: 'center' }}>
            <T variant="small" center>{api.demoHints?.selfie ?? 'Only a reviewer sees it. It is deleted within 7 days of the decision.'}</T>
            {shot ? <TextLink title="Take it again" disabled={busy} onPress={() => { setShot(null); setReady(false); setError(null); }} />
              : <TextLink title="How this works" onPress={() => setHelp(true)} />}
          </View>
        </>
      )}
      <Sheet visible={help} title="How this works" onClose={() => setHelp(false)}>
        {api.demoHints ? <T variant="strong">{`${api.demoHints.selfie} In the real app:`}</T> : null}
        <T>A person compares this selfie with your photos. Nobody else ever sees it.</T>
        <T>It is deleted within 7 days of the decision.</T>
        <T tone="muted">“Photo checked” means the photos matched. It does not prove anyone’s identity, age or character.</T>
      </Sheet>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  // Takes whatever height is left, so the pose, the whole frame and the button fit one small screen.
  frame: { flex: 1, minHeight: 140, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.lg },
  note: { flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg },
});
