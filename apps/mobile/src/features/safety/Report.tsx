import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { REPORT_REASONS, type ReportReason } from '@aura/shared';
import type { ReportInput } from '../../lib/api';
import { DemoHint } from '../../demo/DemoHint';
import { useApi } from '../../lib/context';
import { tick } from '../../lib/haptics';
import { useRefresh } from '../../lib/queries';
import { Choice, color, Empty, Field, Icon, MainAction, radius, Screen, space, T, useTextScale } from '../../ui';
import { goBack, Header } from '../common/Header';
import { useAction } from '../common/useAction';

const URGENT: ReportReason[] = ['under_18', 'threats', 'intimate_images'];

export function Report() {
  const api = useApi();
  const refresh = useRefresh();
  const params = useLocalSearchParams<{ userId: string; name: string; contextType?: string; contextId?: string }>();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(true);
  const [done, setDone] = useState(false);
  const [blockedOnly, setBlockedOnly] = useState(false);
  const large = useTextScale() > 1.3;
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
    if (!result) return;
    // The block is applied even when the report is refused. Say so.
    if (!result.ok) setBlockedOnly(block);
    else setDone(true);
    await refresh('room', 'inbox', 'matches', 'sent', 'reports', 'blocked');
  }

  if (!params.userId) {
    return (
      <Screen>
        <Header title="Report" />
        <Empty icon="report" title="Choose someone first" body="Report from their profile, their compliment or your chat. Ended chats are in the safety centre." action="Open the safety centre" onAction={() => router.replace('/safety')} />
      </Screen>
    );
  }
  const name = params.name || 'this person';

  if (done) {
    return (
      <Screen footer={<MainAction title="Done" onPress={() => (block ? router.dismissTo('/home') : goBack())} />}>
        <View style={styles.done}>
          <Icon name="shield" size={44} tint={color.seaglass} />
          <T variant="title" center>Report received</T>
          <T center>{`Thank you. A person will read it. ${name} is never told who reported them${block ? ', and you will not see each other again' : ''}.`}</T>
          <T tone="muted" center>If you are in danger now, call 112 or find event staff.</T>
          <DemoHint about="report" />
        </View>
      </Screen>
    );
  }

  const urgent = reason && URGENT.includes(reason) ? (
          <View style={styles.urgent} accessibilityLiveRegion="polite">
            <Icon name="shield" tint={color.seaglass} />
            <T variant="small" tone="bone" style={{ flex: 1 }}>In danger now? Call 112 or find event staff. We read this one first.</T>
          </View>
        
  ) : null;
  return (
    <Screen footer={
      <MainAction title="Send report" busy={busy} error={blockedOnly ? `${name} is blocked, but the report was not sent. ${error ?? ''}` : error}
        missing={reason ? null : 'Choose what is wrong.'} onPress={() => void send()}>
        {large ? null : urgent}
      </MainAction>
    }>
      <Header title={`Report ${name}`} />
      <T tone="muted">Only the people who review reports see this.</T>
      <DemoHint about="report" />
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {REPORT_REASONS.map((r) => <Choice key={r.id} label={r.label} selected={reason === r.id} onPress={() => { tick(); setReason(r.id); }} />)}
      </View>
      {/* With large text the note scrolls, so the reasons keep their room. */}
      {large ? urgent : null}
      <Field label="What happened? (optional)" value={details} onChangeText={setDetails} multiline maxLength={1000} style={{ minHeight: 96, textAlignVertical: 'top' }} />
      <Choice label={`Also block ${name}`} detail="You disappear from each other at once." multiple selected={block} onPress={() => setBlock(!block)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  done: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  urgent: { flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: color.surface, borderRadius: radius.md, padding: space.md },
});
