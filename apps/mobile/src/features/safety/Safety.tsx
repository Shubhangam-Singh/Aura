import { useState } from 'react';
import { Linking, Share, View } from 'react-native';
import { open as openScreen } from '../../lib/open';
import { useQuery } from '@tanstack/react-query';
import { EMERGENCY_NUMBER, REPORT_REASONS } from '@aura/shared';
import { useApi } from '../../lib/context';
import { clock, shortWhen } from '../../lib/format';
import { useRefresh, useSession } from '../../lib/queries';
import { Button, ErrorState, ListSkeleton, Row, Screen, Section, Sheet, space, T, useToast } from '../../ui';
import { Header } from '../common/Header';
import { useAction } from '../common/useAction';

/** Says where and until when. Never anything about another person. */
export function planMessage(event: { name: string; venue_label: string; expires_at: string } | null | undefined) {
  if (!event) return 'I am heading out to meet someone. I will message you when I am back.';
  return `I am at ${event.name} (${event.venue_label}) until about ${clock(event.expires_at)}. I may meet someone new. Check in with me later?`;
}

type Person = { id: string; name: string };

export function Safety() {
  const api = useApi();
  const refresh = useRefresh();
  const toast = useToast();
  const session = useSession();
  const blocked = useQuery({ queryKey: ['blocked'], queryFn: () => api.blocked() });
  const past = useQuery({ queryKey: ['past'], queryFn: () => api.pastMatches() });
  const reports = useQuery({ queryKey: ['reports'], queryFn: () => api.myReports() });
  const { busy, error, run } = useAction();
  const [shareError, setShareError] = useState(false);
  const [open, setOpen] = useState<Person | null>(null);

  const report = (userId: string, name: string, contextType: 'profile' | 'chat', contextId = '') =>
    openScreen({ pathname: '/report', params: { userId, name, contextType, contextId } });
  const failed = blocked.error ?? past.error ?? reports.error;
  const loading = blocked.isPending || past.isPending || reports.isPending;

  return (
    <Screen>
      <Header title="Safety centre" />
      <Section>
        <Row icon="phone" label={`Call ${EMERGENCY_NUMBER}`} detail="Opens your phone’s dialler. You press call." danger accessibilityLabel={`Call ${EMERGENCY_NUMBER}, emergency. Opens the dialler`}
          onPress={() => void Linking.openURL(`tel:${EMERGENCY_NUMBER}`)} />
        <Row icon="share" label="Share my plan" detail="Tell a friend where you are, and until when."
          onPress={() => void Share.share({ message: planMessage(session.data) }).catch(() => setShareError(true))} />
      </Section>
      {shareError ? <T variant="small" accessibilityRole="alert">Sharing is not available on this device. Send a friend a message yourself.</T> : null}
      <Section title="Meeting someone">
        <Row icon="room" label="Stay where there are people" />
        <Row icon="phone" label="Tell a friend before you go" />
        <Row icon="leave" label="Leave whenever you like" detail="You never owe anyone a reason." />
      </Section>

      {loading && !failed ? <ListSkeleton label="Loading your safety history" rows={2} /> : null}
      {failed ? <ErrorState what="your safety history" error={failed} onRetry={() => void refresh('blocked', 'past', 'reports')} /> : null}

      {past.data?.length ? (
        <Section title="Chats that ended in the last 30 days">
          {past.data.map((p) => (
            <Row key={p.match_id} icon="report" label={p.first_name} detail="Report" accessibilityLabel={`Report ${p.first_name}`} onPress={() => report(p.other_id, p.first_name, 'chat', p.match_id)} />
          ))}
        </Section>
      ) : null}
      {blocked.data ? (
        <Section title="Blocked people">
          {blocked.data.length ? blocked.data.map((p) => (
            <Row key={p.user_id} icon="block" label={p.first_name} accessibilityLabel={`${p.first_name}, blocked. Unblock or report`} onPress={() => setOpen({ id: p.user_id, name: p.first_name })} />
          )) : <Row icon="block" label="You have not blocked anyone." />}
        </Section>
      ) : null}
      {reports.data ? (
        <Section title="Your reports">
          {reports.data.length ? reports.data.map((r) => (
            <Row key={r.id} icon={r.status === 'reviewed' ? 'check' : 'clock'} label={REPORT_REASONS.find((x) => x.id === r.reason)?.label ?? r.reason}
              detail={shortWhen(r.created_at)} value={r.status === 'reviewed' ? 'Reviewed' : 'Received'} />
          )) : <Row icon="report" label="You have not reported anyone." />}
        </Section>
      ) : null}
      <Sheet visible={!!open} title={open?.name ?? ''} onClose={() => setOpen(null)}>
        <T tone="muted">If you unblock them, you may see each other again in a room. An ended chat does not come back.</T>
        {error ? <T tone="danger" accessibilityRole="alert">{error}</T> : null}
        <View style={{ gap: space.sm }}>
          <Button title="Report" kind="danger" icon="report" accessibilityLabel={`Report ${open?.name}`} onPress={() => { const p = open!; setOpen(null); report(p.id, p.name, 'profile'); }} />
          <Button title="Unblock" kind="secondary" accessibilityLabel={`Unblock ${open?.name}`} busy={busy}
            onPress={() => void run(() => api.unblock(open!.id)).then((r) => {
              if (!r?.ok) return;
              toast(`${open!.name} is unblocked`);
              setOpen(null);
              void refresh('blocked', 'room');
            })} />
        </View>
      </Sheet>
    </Screen>
  );
}
