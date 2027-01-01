import { useEffect, useState } from 'react';
import { emailSchema, forAnyone } from '@aura/shared';
import { useApi, useEmailDomain } from '../../lib/context';
import { TOP_LIGHT, Button, CodeInput, Field, MainAction, Screen, space, T } from '../../ui';
import { View } from 'react-native';
import { DemoHint } from '../../demo/DemoHint';
import { Header } from '../common/Header';
import { TextLink } from '../common/TextLink';
import { useAction } from '../common/useAction';

const RESEND_SECONDS = 30;

export function SignIn() {
  const api = useApi();
  const domain = useEmailDomain();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [entering, setEntering] = useState(false);
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [password, setPassword] = useState('');
  const { busy, error, setError, run } = useAction();

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const parsed = emailSchema.safeParse(email);
  const reviewer = email.trim().toLowerCase().endsWith('@review.invalid');
  // Said here, not after someone has filled in a whole profile and stands at the door.
  const outside = parsed.success && !!domain && !reviewer && !parsed.data.endsWith(`@${domain}`);
  const missing = !email.trim() ? 'Enter your email.' : !parsed.success ? 'Enter a whole email address.'
    : outside ? `Events are only open to @${domain} addresses.` : reviewer && !password ? 'Enter the review password.' : null;

  async function send(to: string) {
    if (reviewer) return void (await run(() => api.signInWithPassword(to, password)));
    const result = await run(() => api.sendCode(to));
    if (result?.ok) {
      setSentTo(to);
      setEntering(true);
      setWait(RESEND_SECONDS);
    }
  }
  // The address is remembered, so a code already on its way can still be used.
  const leave = () => { setEntering(false); setCode(''); setError(null); };
  const verify = (value: string) => run(() => api.verifyCode(sentTo!, value));

  if (sentTo && entering) {
    return (
      <Screen glow={TOP_LIGHT} footer={<MainAction title="Sign in" busy={busy} error={error} missing={code.length < 6 ? 'Enter the 6-digit code.' : null} onPress={() => void verify(code)} />}>
        <Header title="" onBack={leave} />
        <View style={{ gap: space.xs }}>
          <T variant="title">Check your email</T>
          <T tone="muted">We sent a 6-digit code to</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md }}>
            <T variant="strong" style={{ flexShrink: 1 }}>{sentTo}</T>
            <TextLink title="Change" label="Change the email address" onPress={leave} />
          </View>
        </View>
        <DemoHint about="code" />
        <CodeInput value={code} bad={!!error} onChange={(digits) => {
          setCode(digits);
          setError(null);
          if (digits.length === 6 && digits !== code && !busy) void verify(digits);
        }} />
        {wait > 0 ? (
          <T variant="small">{`It can take a minute, and it may land in spam. You can ask for a new one in ${wait}s.`}</T>
        ) : (
          <Button title="Send a new code" kind="secondary" disabled={busy} onPress={() => { setCode(''); void send(sentTo); }} />
        )}
      </Screen>
    );
  }
  return (
    <Screen glow={TOP_LIGHT} footer={
      <MainAction title={reviewer ? 'Sign in' : 'Send me a code'} busy={busy} error={error} missing={missing} onPress={() => void send(parsed.data!)}>
        {outside ? (
          // Moderators and hosts may use another address, and anyone must be able to reach the account they have.
          <Button title="I already have an account" kind="secondary" disabled={busy} onPress={() => void send(parsed.data!)} />
        ) : null}
        {sentTo && parsed.data === sentTo ? (
          <Button title="I already have a code" kind="secondary" disabled={busy} onPress={() => { setError(null); setEntering(true); }} />
        ) : null}
      </MainAction>
    }>
      <Header title="" />
      <View style={{ gap: space.xs }}>
        <T variant="title">What’s your email?</T>
        <T tone="muted">{`Use your ${forAnyone(domain) ? '' : 'college '}email${domain ? `, ending in @${domain}` : ''}. We’ll send a code, so there’s no password.`}</T>
      </View>
      <DemoHint about="email" />
      <Field label="Email" hideLabel bad={!!error} value={email} onChangeText={(v) => { setEmail(v); setError(null); }} autoCapitalize="none" autoCorrect={false}
        keyboardType="email-address" autoComplete="email" textContentType="emailAddress" autoFocus returnKeyType="send"
        placeholder={domain ? `you@${domain}` : undefined} onSubmitEditing={() => !missing && void send(parsed.data!)} />
      {reviewer ? (
        <Field label="Review password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
      ) : null}
    </Screen>
  );
}
