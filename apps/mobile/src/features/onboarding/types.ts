import type { Gender, Intent } from '@aura/shared';
import type { Me } from '../../lib/api';

/** What has been typed or picked so far. It outlives each step, so Back never loses anything. */
export type Draft = {
  day: string;
  month: string;
  year: string;
  name: string;
  gender: Gender | null;
  showMe: Gender[];
  tags: string[];
  intent: Intent | null;
};

export type StepProps = {
  me: Me;
  draft: Draft;
  edit: (patch: Partial<Draft>) => void;
  /** Saved on the server: go to the next step. */
  saved: () => Promise<unknown>;
};
