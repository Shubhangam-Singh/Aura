// The same choices are used in onboarding and in Settings.
import { View } from 'react-native';
import { GENDERS, INTENTS, VIBE_TAGS, type Gender, type Intent } from '@aura/shared';
import { tick } from '../../lib/haptics';
import { Chip, Choice, space, T } from '../../ui';

export function GenderPicker({ gender, showMe, disabled, onGender, onShowMe }: {
  gender: Gender | null;
  showMe: Gender[];
  disabled?: boolean;
  onGender: (g: Gender) => void;
  onShowMe: (g: Gender[]) => void;
}) {
  return (
    <View style={{ gap: space.lg, opacity: disabled ? 0.5 : 1 }}>
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        <T variant="strong">I am</T>
        {GENDERS.map((g) => (
          <Choice key={g.id} label={g.label} selected={gender === g.id} disabled={disabled} onPress={() => { tick(); onGender(g.id); }} />
        ))}
      </View>
      <View style={{ gap: space.sm }}>
        <T variant="strong">Show me <T variant="small">Choose any</T></T>
        {GENDERS.map((g) => (
          <Choice key={g.id} label={g.plural} multiple selected={showMe.includes(g.id)} disabled={disabled}
            onPress={() => { tick(); onShowMe(showMe.includes(g.id) ? showMe.filter((x) => x !== g.id) : [...showMe, g.id]); }} />
        ))}
      </View>
    </View>
  );
}

export function TagPicker({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const full = tags.length >= 3;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {VIBE_TAGS.map((t) => {
        const on = tags.includes(t.id);
        return (
          <Chip key={t.id} label={t.label} dot={t.color} selected={on} disabled={full && !on}
            onPress={() => { tick(); onChange(on ? tags.filter((x) => x !== t.id) : [...tags, t.id]); }} />
        );
      })}
    </View>
  );
}

export function IntentPicker({ intent, onChange }: { intent: Intent | null; onChange: (i: Intent) => void }) {
  return (
    <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
      {INTENTS.map((i) => (
        <Choice key={i.id} label={i.label} selected={intent === i.id} onPress={() => { tick(); onChange(i.id); }} />
      ))}
    </View>
  );
}
