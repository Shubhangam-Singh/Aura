import type { ReactNode } from 'react';
import type { Me } from '../../lib/api';

export type StepProps = { me: Me; done: () => void; progress: ReactNode; signOut: ReactNode };
