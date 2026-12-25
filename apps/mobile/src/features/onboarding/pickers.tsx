// The same choices are used in onboarding and in Settings.
import { View } from 'react-native';
import { GENDERS, INTENTS, VIBE_TAGS, type Gender, type Intent } from '@aura/shared';
import { Chip, Choice, space, T } from '../../ui';

export function GenderPicker({ gender, showMe, onGender, onShowMe }: {
  gender: Gender | null;
  showMe: Gender[];
  onGender: (g: Gender) => void;
  onShowMe: (g: Gender[]) => void;
}) {
  return (
    <View style={{ gap: space.sm }}>
      <T variant="strong">I am</T>
      {GENDERS.map((g) => (
        <Choice key={g.id} label={g.label} selected={gender === g.id} onPress={() => onGender(g.id)} />
      ))}
      <T variant="strong" style={{ marginTop: space.md }}>Show me</T>
      {GENDERS.map((g) => (
        <Choice key={g.id} label={g.plural} multiple selected={showMe.includes(g.id)}
          onPress={() => onShowMe(showMe.includes(g.id) ? showMe.filter((x) => x !== g.id) : [...showMe, g.id])} />
      ))}
    </View>
  );
}

export function TagPicker({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {VIBE_TAGS.map((t) => (
        <Chip key={t.id} label={t.label} dot={t.color} selected={tags.includes(t.id)}
          onPress={() => {
            if (tags.includes(t.id)) onChange(tags.filter((x) => x !== t.id));
            else if (tags.length < 3) onChange([...tags, t.id]);
          }} />
      ))}
    </View>
  );
}

export function IntentPicker({ intent, onChange }: { intent: Intent | null; onChange: (i: Intent) => void }) {
  return (
    <View style={{ gap: space.sm }}>
      {INTENTS.map((i) => (
        <Choice key={i.id} label={i.label} selected={intent === i.id} onPress={() => onChange(i.id)} />
      ))}
    </View>
  );
}
