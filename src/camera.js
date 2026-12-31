// The live camera. Browsers only allow it on https or localhost; elsewhere the phone's own
// camera app is used through a file field.
const REASON = { NotAllowedError: 'denied', SecurityError: 'denied', NotFoundError: 'missing', OverconstrainedError: 'missing' };

export async function openCamera(devices) {
  if (!devices?.getUserMedia) return { ok: false, reason: 'unsupported' };
  try {
    const stream = await devices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 4032 }, height: { ideal: 3024 } } });
    return { ok: true, stream };
  } catch (e) { return { ok: false, reason: REASON[e.name] ?? 'busy' }; }
}
export const closeCamera = (stream) => stream?.getTracks().forEach((t) => t.stop());

/** The picture on the camera at this moment, in full. */
export function frameOf(video) {
  const c = document.createElement('canvas');
  c.width = video.videoWidth; c.height = video.videoHeight;
  c.getContext('2d').drawImage(video, 0, 0);
  return c;
}
export const toPhotoFile = (c) => new Promise((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error('No picture'))), 'image/jpeg', 0.95));
