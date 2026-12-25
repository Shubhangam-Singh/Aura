import { MainAction } from '../../ui';
import { PhotoEditor } from './PhotoEditor';
import { StepScreen } from './StepScreen';
import type { StepProps } from './types';

export function PhotosStep({ me, saved, onChange }: StepProps & { onChange: () => void }) {
  return (
    <StepScreen title="Add your photos" note="One to three. A person checks them before anyone else sees them."
      action={<MainAction title="Continue" missing={me.photos.length ? null : 'Add a main photo that clearly shows your face.'} onPress={() => void saved()} />}>
      <PhotoEditor me={me} onChange={onChange} />
    </StepScreen>
  );
}
