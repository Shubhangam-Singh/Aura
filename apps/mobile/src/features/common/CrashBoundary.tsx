import { Component, type ErrorInfo, type ReactNode } from 'react';
import type { Api } from '../../lib/api';
import { crashPlace } from '../../lib/crash';
import { Button, Screen, T } from '../../ui';

/** A friendly screen instead of a blank one, and a report with no personal data. */
export class CrashBoundary extends Component<{ api: Api; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    void this.props.api.reportCrash(error.name, crashPlace(info.componentStack)).catch(() => undefined);
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <Screen footer={<Button title="Try again" onPress={() => this.setState({ broken: false })} />}>
        <T variant="title">Something broke</T>
        <T>Sorry about that. Your account and messages are safe.</T>
      </Screen>
    );
  }
}
