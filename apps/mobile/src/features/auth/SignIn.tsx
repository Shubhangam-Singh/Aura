import { useEffect, useState } from 'react';
import { emailSchema, otpSchema } from '@aura/shared';
import { useApi } from '../../lib/context';
import { Button, Field, Screen, T } from '../../ui';
import { Header } from '../common/Header';
import { useAction } from '../common/useAction';

const RESEND_SECONDS = 30;

export function SignIn() {
  const api = useApi();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const reviewer = email.trim().toLowerCase().endsWith('@review.invalid');
  const { busy, error, setError, run } = useAction();

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send() {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) return setFieldError(parsed.error.issues[0]!.message);
    setFieldError(null);
    if (reviewer) return void (await run(() => api.signInWithPassword(parsed.data, password)));
    const result = await run(() => api.sendCode(parsed.data));
    if (result?.ok) {
      setSentTo(parsed.data);
      setWait(RESEND_SECONDS);
    }
  }

  async function verify(value = code) {
    if (!otpSchema.safeParse(value).success) return setFieldError('Enter the 6 digit code.');
    setFieldError(null);
    await run(() => api.verifyCode(sentTo!, value));
  }

  function typeCode(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, 6); // pasting "123 456" works too
    setCode(digits);
    setError(null);
    if (digits.length === 6 && !busy) void verify(digits);
  }

  return (
    <Screen
      footer={
        sentTo ? (
          <>
            <Button title="Sign in" busy={busy} onPress={() => void verify()} />
            <Button title={wait > 0 ? `Send again in ${wait}s` : 'Send a new code'} kind="quiet" disabled={wait > 0 || busy}
              onPress={() => void send()} />
            <Button title="Use another email" kind="quiet" onPress={() => { setSentTo(null); setCode(''); setError(null); }} />
          </>
        ) : (
          <Button title={reviewer ? 'Sign in' : 'Send me a code'} busy={busy} onPress={() => void send()} />
        )
      }
    >
      <Header title="Sign in" />
      {sentTo ? (
        <>
          <T>We sent a 6 digit code to {sentTo}.</T>
          <Field label="Code" value={code} onChangeText={typeCode} keyboardType="number-pad" autoFocus
            autoComplete="one-time-code" textContentType="oneTimeCode" error={fieldError ?? error} />
        </>
      ) : (
        <>
          <T>Use your college email. We send a code, so there is no password.</T>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false}
            keyboardType="email-address" autoComplete="email" textContentType="emailAddress" autoFocus
            onSubmitEditing={() => void send()} error={fieldError ?? error} />
          {reviewer ? (
            <Field label="Review password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
          ) : null}
        </>
      )}
    </Screen>
  );
}
