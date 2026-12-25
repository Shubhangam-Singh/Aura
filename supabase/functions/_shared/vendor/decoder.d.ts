declare const decode: (data: Uint8Array, opts?: { useTArray?: boolean; maxResolutionInMP?: number; maxMemoryUsageInMB?: number; formatAsRGBA?: boolean }) => { width: number; height: number; data: Uint8Array };
export default decode;
