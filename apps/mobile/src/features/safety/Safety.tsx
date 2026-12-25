import { useState } from 'react';
import { Linking, Share, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { EMERGENCY_NUMBER, REPORT_REASONS } from '@aura/shared';
import { useApi } from '../../lib/context';
import { clock } from '../../lib/format';
import { useRefresh, useSession } from '../../lib/queries';
import { Button, color, ErrorState, Loading, radius, Screen, space, T } from '../../ui';
import { Header } from '../common/Header';
import { useAction } from '../common/useAction';

/** Says where and until when. Never anything about another person. */
export function planMessage(event: { name: string; venue_label: string; expires_at: string } | null | undefined) {
  if (!event) return 'I am heading out to meet someone. I will message you when I am back.';
  return `I am at ${event.name} (${event.venue_label}) until about ${clock(event.expires_at)}. I may meet someone new. Check in with me later?`;
}

export function Safety() {
  const api = useApi();
  const refresh = useRefresh();
  const session = useSession();
  const blocked = useQuery({ queryKey: ['blocked'], queryFn: () => api.blocked() });
  const past = useQuery({ queryKey: ['past'], queryFn: () => api.pastMatches() });
  const reports = useQuery({ queryKey: ['reports'], queryFn: () => api.myReports() });
  const { busy, error, run } = useAction();
  const [shareError, setShareError] = useState(false);

  const section = (title: string, children: React.ReactNode) => (
    <View style={{ gap: space.sm, backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg }}>
      <T variant="heading">{title}</T>
      {children}
    </View>
  );
  const loading = blocked.isPending || past.isPending || reports.isPending;
  const failed = blocked.isError || past.isError || reports.isError;

  return (
    <Screen>
      <Header title="Safety centre" />
      <Button title={`Call emergency (${EMERGENCY_NUMBER})`} kind="danger" accessibilityHint="Opens the phone dialler. It does not call by itself."
        onPress={() => void Linking.openURL(`tel:${EMERGENCY_NUMBER}`)} />
      <Button title="Share my plan" kind="secondary"
        onPress={() => void Share.share({ message: planMessage(session.data) }).catch(() => setShareError(true))} />
      {shareError ? <T variant="small">Sharing is not available here. Tell a friend where you are.</T> : null}
      {section('Stay safe', <T tone="muted">Meet in a public spot, tell a friend, keep your own way home, and leave whenever you like.</T>)}

      {loading ? <Loading label="Loading your safety history" /> : null}
      {failed ? (
        <ErrorState what="your safety history" error={blocked.error ?? past.error ?? reports.error}
          onRetry={() => void refresh('blocked', 'past', 'reports')} />
      ) : null}

      {blocked.data ? section('Blocked people', blocked.data.length ? (
        blocked.data.map((p) => (
          <View key={p.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <T style={{ flex: 1 }}>{p.first_name}</T>
            <Button title="Report" accessibilityLabel={`Report ${p.first_name}`} kind="danger"
              onPress={() => router.push({ pathname: '/report', params: { userId: p.user_id, name: p.first_name, contextType: 'profile' } })} />
            <Button title="Unblock" accessibilityLabel={`Unblock ${p.first_name}`} kind="secondary" disabled={busy}
              onPress={() => void run(() => api.unblock(p.user_id)).then(() => refresh('blocked', 'room'))} />
          </View>
        ))
      ) : <T tone="muted">You have not blocked anyone.</T>) : null}

      {past.data?.length ? section('Ended chats (last 30 days)', past.data.map((p) => (
        <View key={p.match_id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <T style={{ flex: 1 }}>{p.first_name}</T>
          <Button title="Report" accessibilityLabel={`Report ${p.first_name}`} kind="danger"
            onPress={() => router.push({ pathname: '/report', params: { userId: p.other_id, name: p.first_name, contextType: 'chat', contextId: p.match_id } })} />
        </View>
      ))) : null}

      {reports.data ? section('Your reports', reports.data.length ? (
        reports.data.map((r) => (
          <T key={r.id}>{`${REPORT_REASONS.find((x) => x.id === r.reason)?.label ?? r.reason}: ${r.status}`}</T>
        ))
      ) : <T tone="muted">No reports.</T>) : null}
      {error ? <T tone="danger">{error}</T> : null}
    </Screen>
  );
}
