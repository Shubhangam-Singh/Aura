/**
 * Sessions can be larger than secure storage likes for one value (about 2 KB),
 * so long values are split across several keys.
 */
export type KeyValue = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

const CHUNK = 1800;

export function chunked(store: KeyValue): KeyValue {
  const part = (key: string, i: number) => `${key}.${i}`;
  async function count(key: string) {
    return Number((await store.getItem(`${key}.n`)) ?? 0);
  }
  async function removeItem(key: string) {
    const n = await count(key);
    await store.removeItem(`${key}.n`);
    for (let i = 0; i < n; i++) await store.removeItem(part(key, i));
  }
  return {
    removeItem,
    async getItem(key) {
      const n = await count(key);
      if (!n) return null;
      let value = '';
      for (let i = 0; i < n; i++) {
        const piece = await store.getItem(part(key, i));
        if (piece === null) return null;
        value += piece;
      }
      return value;
    },
    async setItem(key, value) {
      await removeItem(key);
      const n = Math.max(1, Math.ceil(value.length / CHUNK));
      for (let i = 0; i < n; i++) await store.setItem(part(key, i), value.slice(i * CHUNK, (i + 1) * CHUNK));
      // Written last, so a half finished write reads as signed out, not as garbage.
      await store.setItem(`${key}.n`, String(n));
    },
  };
}
