import { useState } from 'react';
import { open as openScreen } from '../../lib/open';
import type { IconName } from '@aura/shared';
import { useApi } from '../../lib/context';
import { useRefresh } from '../../lib/queries';
import { IconButton, Row, Section, Sheet, T, useToast } from '../../ui';
import { useAction } from '../common/useAction';

export type MenuItem = { label: string; icon: IconName; onPress: () => void };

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
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useAction();

  async function block() {
    const result = await run(() => api.block(userId));
    if (!result?.ok) return;
    setOpen(false);
    toast(`${name} is blocked`);
    onBlocked?.();
    await refresh('room', 'inbox', 'matches', 'sent', 'blocked');
  }

  return (
    <>
      <IconButton icon="menu" label={`Block, report and more for ${name}`} onPress={() => setOpen(true)} style={{ marginRight: -12 }} />
      <Sheet visible={open} title={name} onClose={() => setOpen(false)}>
        {items.length ? (
          <Section>
            {items.map((i) => <Row key={i.label} icon={i.icon} label={i.label} onPress={() => { setOpen(false); i.onPress(); }} />)}
          </Section>
        ) : null}
        <Section>
          <Row icon="block" label={`Block ${name}`} detail="You disappear from each other at once." danger disabled={busy} accessibilityLabel={`Block ${name}`} onPress={() => void block()} right={null} />
          <Row icon="report" label={`Report ${name}`} detail="A person will look at it." danger accessibilityLabel={`Report ${name}`}
            onPress={() => {
              setOpen(false);
              openScreen({ pathname: '/report', params: { userId, name, contextType, contextId: contextId ?? '' } });
            }} />
        </Section>
        <T variant="small">They are never told.</T>
        {error ? <T tone="danger" accessibilityRole="alert">{error}</T> : null}
      </Sheet>
    </>
  );
}
