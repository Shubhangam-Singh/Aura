import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { REPORT_REASONS, type ReportReason } from '@aura/shared';
import type { ReportInput } from '../../lib/api';
import { useApi } from '../../lib/context';
import { useRefresh } from '../../lib/queries';
import { Button, Choice, Field, Screen, space, T } from '../../ui';
import { goBack, Header } from '../common/Header';
import { useAction } from '../common/useAction';

export function Report() {
  const api = useApi();
  const refresh = useRefresh();
  const params = useLocalSearchParams<{ userId: string; name: string; contextType?: string; contextId?: string }>();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(true);
  const [done, setDone] = useState(false);
  const [blockedOnly, setBlockedOnly] = useState(false);
  const { busy, error, run } = useAction();

  async function send() {
    const result = await run(() =>
      api.report({
        userId: params.userId,
        reason: reason!,
        contextType: (params.contextType as ReportInput['contextType']) || 'profile',
        contextId: params.contextId || undefined,
        details: details.trim(),
        block,
      }),
    );
    if (!result?.ok) {
      // The block is applied even when the report is refused. Say so.
      if (result && block) {
        await refresh('room', 'inbox', 'matches', 'sent', 'blocked');
        setBlockedOnly(true);
      }
      return;
    }
    await refresh('room', 'inbox', 'matches', 'sent', 'reports', 'blocked');
    setDone(true);
  }

  if (done) {
    return (
      <Screen footer={<Button title="Done" onPress={() => (block ? router.dismissTo('/home') : goBack())} />}>
        <T variant="title">Report received</T>
        <T>A person will review it. {params.name} is not told that you reported them.</T>
        <T tone="muted">If you are in danger, call 112.</T>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <>
          {error ? <T tone="danger" accessibilityRole="alert" center>{error}</T> : null}
          {blockedOnly ? <T center>{`${params.name} is blocked. The report itself was not sent.`}</T> : null}
          <Button title="Send report" busy={busy} disabled={!reason} onPress={() => void send()} />
        </>
      }
    >
      <Header title={`Report ${params.name}`} />
      <View style={{ gap: space.sm }}>
        {REPORT_REASONS.map((r) => <Choice key={r.id} label={r.label} selected={reason === r.id} onPress={() => setReason(r.id)} />)}
      </View>
      <Field label="What happened? (optional)" value={details} onChangeText={setDetails} multiline maxLength={1000} />
      <Choice label={`Also block ${params.name}`} multiple selected={block} onPress={() => setBlock(!block)} />
    </Screen>
  );
}
