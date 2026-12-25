import { useState } from 'react';
import { router } from 'expo-router';
import { useApi } from '../../lib/context';
import { useRefresh } from '../../lib/queries';
import { Button, Sheet, T } from '../../ui';
import { useAction } from '../common/useAction';

export type MenuItem = { label: string; onPress: () => void };

/** Block and Report, two taps from anywhere: open the menu, then choose. */
export function SafetyMenu({ userId, name, contextType, contextId, onBlocked, items = [] }: {
  userId: string;
  name: string;
  contextType: 'profile' | 'compliment' | 'chat';
  contextId?: string;
  onBlocked?: () => void;
  items?: MenuItem[];
}) {
  const api = useApi();
  const refresh = useRefresh();
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useAction();

  async function block() {
    const result = await run(() => api.block(userId));
    if (!result?.ok) return;
    setOpen(false);
    await refresh('room', 'inbox', 'matches', 'sent', 'blocked');
    onBlocked?.();
  }

  return (
    <>
      <Button title="⋯" accessibilityLabel={`Block, report and more for ${name}`} kind="quiet" onPress={() => setOpen(true)} />
      <Sheet visible={open} title={name} onClose={() => setOpen(false)}>
        {items.map((i) => (
          <Button key={i.label} title={i.label} kind="secondary" onPress={() => { setOpen(false); i.onPress(); }} />
        ))}
        <Button title={`Block ${name}`} kind="danger" busy={busy} onPress={() => void block()} />
        <Button title={`Report ${name}`} kind="danger"
          onPress={() => {
            setOpen(false);
            router.push({ pathname: '/report', params: { userId, name, contextType, contextId: contextId ?? '' } });
          }} />
        <T variant="small">They are not told either way.</T>
        {error ? <T tone="danger">{error}</T> : null}
      </Sheet>
    </>
  );
}
