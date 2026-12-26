import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { DemoHint } from '../../demo/DemoHint';
import type { Me, Photo } from '../../lib/api';
import { useApi } from '../../lib/context';
import { prepareImage } from '../../lib/files';
import { useMediaUrls } from '../../lib/queries';
import { color, Confirm, Icon, Portrait, radius, Row, Section, Sheet, space, T } from '../../ui';
import { useAction } from '../common/useAction';

const STATUS: Record<Photo['status'], { icon: 'approved' | 'wait' | 'alert'; tint: string; text: string }> = {
  approved: { icon: 'approved', tint: color.seaglass, text: 'Checked' },
  pending: { icon: 'wait', tint: color.marigold, text: 'Being checked' },
  rejected: { icon: 'alert', tint: color.danger, text: 'Replace this' },
};

/** An iPhone cannot open the photo picker while a sheet is still closing. */
const later = (work: () => void) => (Platform.OS === 'ios' ? void setTimeout(work, 500) : work());

/** One large main photo and two smaller ones. Tap an empty one to add, a full one to replace or remove. */
export function PhotoEditor({ me, onChange }: { me: Me; onChange: () => void }) {
  const api = useApi();
  const urls = useMediaUrls(me.photos.map((p) => p.path));
  const { busy, error, setError, run } = useAction();
  const [slot, setSlot] = useState<number | null>(null);
  const [open, setOpen] = useState<Photo | null>(null);
  // Changing the main photo takes you out of rooms until a new selfie is checked, so ask first. The demo does neither.
  const [ask, setAsk] = useState<(() => void) | null>(null);
  const guard = (position: number, action: () => void) =>
    position === 1 && me.state === 'active' && me.photos.length && !api.demoHints ? setAsk(() => action) : action();

  async function pick(position: number) {
    setError(null);
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [3, 4], quality: 1 });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    setSlot(position);
    await run(async () => api.addPhoto(await prepareImage(asset.uri, asset.width, asset.height), position));
    setSlot(null);
    onChange();
  }

  const tile = (position: number, style: object) => {
    const photo = me.photos.find((p) => p.position === position);
    const name = position === 1 ? 'main photo' : `photo ${position}`;
    const free = !photo && position > me.photos.length + 1;
    const status = photo ? { ...STATUS[photo.status], ...(api.demoHints && photo.status === 'approved' ? { text: 'Added' } : {}) } : null; // the demo checks nothing
    return (
      <Pressable key={position} accessibilityRole="button" disabled={busy || free} accessibilityState={{ disabled: busy || free, busy: slot === position }}
        accessibilityLabel={photo ? `${name[0]!.toUpperCase()}${name.slice(1)}. ${status!.text}. Replace or remove` : `Add ${name}`}
        onPress={() => (photo ? setOpen(photo) : void pick(position))}
        style={({ pressed }) => [styles.tile, style, !photo && styles.blank, free && { opacity: 0.45 }, pressed && { opacity: 0.75 }]}>
        {photo ? <Portrait tags={me.vibe_tags} seed={me.id} path={photo.path} url={urls[photo.path]} name="you" style={StyleSheet.absoluteFill} /> : null}
        {slot === position ? (
          <View style={styles.shade}><ActivityIndicator color={color.marigold} /></View>
        ) : status ? (
          <View style={styles.status}>
            <Icon name={status.icon} size={14} tint={status.tint} />
            {position === 1 ? <T variant="small" tone="bone">{status.text}</T> : null}
          </View>
        ) : (
          <View style={styles.add}>
            <Icon name="plus" tint={position === 1 ? color.marigold : color.muted} />
            {position === 1 ? <T variant="strong">Main photo</T> : null}
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View style={{ gap: space.md }}>
      <DemoHint about="photos" />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        {tile(1, { flex: 2, aspectRatio: 3 / 4 })}
        <View style={{ flex: 1, gap: space.md }}>
          {tile(2, { flex: 1 })}
          {tile(3, { flex: 1 })}
        </View>
      </View>
      <T variant="small">Best: your face in good light, just you, no filters.</T>
      {error ? <T tone="danger" accessibilityRole="alert">{error}</T> : null}
      <Sheet visible={!!open} title={open?.position === 1 ? 'Main photo' : `Photo ${open?.position}`} onClose={() => setOpen(null)}>
        {open?.status === 'rejected' ? <T tone="muted">A reviewer could not accept this photo. Nobody else can see it.</T> : null}
        <Section>
          <Row icon="photo" label="Replace" accessibilityLabel="Replace photo" onPress={() => { const at = open!.position; setOpen(null); guard(at, () => later(() => void pick(at))); }} />
          {me.photos.length > 1 ? (
            <Row icon="trash" label="Remove" accessibilityLabel="Remove photo" danger right={null}
              onPress={() => { const gone = open!; setOpen(null); guard(gone.position, () => void run(() => api.deletePhoto(gone.id)).then(onChange)); }} />
          ) : null}
        </Section>
      </Sheet>
      <Confirm visible={!!ask} title="Change your main photo?"
        body="You will leave any room you are in, and need a new selfie check before you can join again."
        action="Change it" onClose={() => setAsk(null)} onConfirm={() => { const go = ask; setAsk(null); go?.(); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.surface },
  blank: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: color.edge },
  add: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  shade: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(20,17,15,0.6)' },
  status: {
    position: 'absolute', left: space.sm, bottom: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.xs,
    backgroundColor: 'rgba(20,17,15,0.85)', borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 4,
  },
});
