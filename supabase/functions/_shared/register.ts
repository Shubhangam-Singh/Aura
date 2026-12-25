// Takes a file the app dropped in `uploads`, strips it, and moves it to a private bucket.
import { cleanJpeg, ImageError } from './jpeg.ts';
import { type Caller, download, HttpError, remove, upload } from './http.ts';

export async function takeUpload(caller: Caller, uploadPath: unknown, bucket: 'photos' | 'selfies') {
  const own = new RegExp(`^${caller.id}/[A-Za-z0-9-]{1,64}\\.jpg$`);
  if (typeof uploadPath !== 'string' || !own.test(uploadPath)) throw new HttpError(400, 'bad_path');
  try {
    const clean = cleanJpeg(await download('uploads', uploadPath));
    const path = `${caller.id}/${crypto.randomUUID()}.jpg`;
    await upload(bucket, path, clean.bytes);
    return path;
  } catch (e) {
    if (e instanceof ImageError) throw new HttpError(400, `image_${e.message}`);
    throw e;
  } finally {
    await remove('uploads', [uploadPath]);
  }
}
