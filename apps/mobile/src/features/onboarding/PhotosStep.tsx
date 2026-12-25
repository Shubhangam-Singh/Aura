import { Button, Screen, T } from '../../ui';
import { PhotoEditor } from './PhotoEditor';
import type { StepProps } from './types';

export function PhotosStep({ me, done, progress, signOut, onContinue }: StepProps & { onContinue: () => void }) {
  return (
    <Screen
      footer={
        <>
          <Button title="Continue" disabled={!me.photos.length} onPress={onContinue} />
          {signOut}
        </>
      }
    >
      {progress}
      <T variant="title">Add your photos</T>
      <T tone="muted">One to three. The first must clearly show your face. A person checks them before anyone else sees them.</T>
      <PhotoEditor me={me} onChange={done} />
    </Screen>
  );
}
