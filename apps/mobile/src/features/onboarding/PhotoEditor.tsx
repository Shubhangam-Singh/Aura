import { useState } from 'react';
import { View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useApi } from '../../lib/context';
import type { Me } from '../../lib/api';
import { prepareImage } from '../../lib/files';
import { useMediaUrls } from '../../lib/queries';
import { Button, Confirm, Portrait, radius, space, T } from '../../ui';
import { useAction } from '../common/useAction';

export function PhotoEditor({ me, onChange }: { me: Me; onChange: () => void }) {
  const api = useApi();
  const urls = useMediaUrls(me.photos.map((p) => p.path));
  const { busy, error, setError, run } = useAction();
  const [slot, setSlot] = useState<number | null>(null);
  // Changing the main photo takes you out of rooms until a new selfie is checked, so ask first.
  const [ask, setAsk] = useState<(() => void) | null>(null);
  const guard = (position: number, action: () => void) =>
    position === 1 && me.state === 'active' && me.photos.length ? setAsk(() => action) : action();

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

  return (
    <View style={{ gap: space.md }}>
      {[1, 2, 3].map((position) => {
        const photo = me.photos.find((p) => p.position === position);
        const next = me.photos.length + 1;
        if (!photo && position > next) return null;
        const label = position === 1 ? 'Main photo' : `Photo ${position}`;
        return (
          <View key={position} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
            <Portrait tags={me.vibe_tags} seed={me.id} path={photo?.path} url={photo ? urls[photo.path] : undefined} name="you"
              style={{ width: 90, height: 120, borderRadius: radius.md }} />
            <View style={{ flex: 1, gap: space.xs }}>
              <T variant="strong">{label}</T>
              {photo ? <T variant="small">{photo.status === 'approved' ? 'Checked' : photo.status === 'rejected' ? 'Not allowed. Replace it.' : 'Waiting for a check'}</T> : null}
              <Button title={photo ? 'Replace' : 'Add photo'} accessibilityLabel={`${photo ? 'Replace' : 'Add'} ${label.toLowerCase()}`}
                kind="secondary" busy={busy && slot === position} disabled={busy} onPress={() => guard(position, () => void pick(position))} />
              {photo && me.photos.length > 1 ? (
                <Button title="Remove" accessibilityLabel={`Remove ${label.toLowerCase()}`} kind="quiet" disabled={busy}
                  onPress={() => guard(position, () => void run(() => api.deletePhoto(photo.id)).then(onChange))} />
              ) : null}
            </View>
          </View>
        );
      })}
      {error ? <T tone="danger" accessibilityRole="alert">{error}</T> : null}
      <Confirm visible={!!ask} title="Change your main photo?"
        body="You will leave any room and need a new selfie check before you can join again."
        action="Change it" onClose={() => setAsk(null)} onConfirm={() => { const go = ask; setAsk(null); go?.(); }} />
    </View>
  );
}
