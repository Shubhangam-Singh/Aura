declare const encode: (img: { width: number; height: number; data: Uint8Array }, quality?: number) => { data: Uint8Array };
export default encode;
