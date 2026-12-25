import { useState } from 'react';
import { IDENTITY } from '@aura/shared';
import { useApi } from '../../lib/context';
import { saveDataFile } from '../../lib/files';

export function useDownload() {
  const api = useApi();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  async function download() {
    if (saving) return;
    setSaving(true);
    setFailed(null);
    try {
      await saveDataFile(`${IDENTITY.slug}-my-data.json`, await api.exportData());
    } catch {
      setFailed('Your data could not be prepared. Check your connection and try again.');
    }
    setSaving(false);
  }
  return { download, saving, failed };
}
