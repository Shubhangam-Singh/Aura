import { useEffect, useState } from 'react';
import { emailSchema } from '@aura/shared';
import { useApi, useEmailDomain } from '../../lib/context';
import { Button, CodeInput, Field, MainAction, Screen, space, T } from '../../ui';
import { View } from 'react-native';
import { Header } from '../common/Header';
import { useAction } from '../common/useAction';

const RESEND_SECONDS = 30;

export function SignIn() {
  const api = useApi();
  const domain = useEmailDomain();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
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
      setWait(RESEND_SECONDS);
    }
  }
  const verify = (value: string) => run(() => api.verifyCode(sentTo!, value));

  if (sentTo) {
    return (
      <Screen footer={<MainAction title="Sign in" busy={busy} error={error} missing={code.length < 6 ? 'Enter the 6 digit code.' : null} onPress={() => void verify(code)} />}>
        <Header title="Check your email" onBack={() => { setSentTo(null); setCode(''); setError(null); }} />
        <T>
          We sent a 6 digit code to <T variant="strong">{sentTo}</T>. It can take a minute, and it may land in spam.
        </T>
        <CodeInput value={code} bad={!!error} onChange={(digits) => {
          setCode(digits);
          setError(null);
          if (digits.length === 6 && digits !== code && !busy) void verify(digits);
        }} />
        <Button title={wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'} kind="secondary" disabled={wait > 0 || busy}
          onPress={() => { setCode(''); void send(sentTo); }} />
      </Screen>
    );
  }
  return (
    <Screen footer={<MainAction title={reviewer ? 'Sign in' : 'Send me a code'} busy={busy} error={error} missing={missing} onPress={() => void send(parsed.data!)} />}>
      <Header title="Sign in" />
      <View style={{ gap: space.xs }}>
        <T>{domain ? `Use your college email, ending in @${domain}.` : 'Use your college email.'}</T>
        <T tone="muted">We send you a code. No password needed.</T>
      </View>
      <Field label="Email" value={email} onChangeText={(v) => { setEmail(v); setError(null); }} autoCapitalize="none" autoCorrect={false}
        keyboardType="email-address" autoComplete="email" textContentType="emailAddress" autoFocus returnKeyType="send"
        placeholder={domain ? `you@${domain}` : undefined} onSubmitEditing={() => !missing && void send(parsed.data!)} />
      {reviewer ? (
        <Field label="Review password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
      ) : null}
    </Screen>
  );
}
