/**
 * Helpers for turning the ElevenLabs `onAudio` base64 PCM16 stream into
 * a smoothed amplitude value the stylized avatar can use to drive its
 * mouth. Pure logic — no DOM or React — so it tests cleanly in isolation
 * and could equally drive a future Path C streaming-avatar driver.
 *
 * ElevenLabs Conversational AI streams audio as base64-encoded PCM16
 * (little-endian, 16 kHz typical). Each onAudio chunk is one such
 * fragment; we decode → compute RMS → normalise to a ~0..1 range. The
 * caller smooths/decays the value over time so the mouth movement stays
 * fluid in the gaps between chunks.
 */

/**
 * Decode a base64 PCM16-LE blob into an Int16Array. The browser's
 * `atob` gives us the raw bytes; we reinterpret pairs of bytes as
 * signed 16-bit samples. Returns an empty array on a malformed input
 * rather than throwing — a single bad chunk is not worth crashing the
 * interview room.
 */
export function decodePcm16(base64: string): Int16Array {
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    return new Int16Array(0);
  }
  const byteLength = binary.length;
  // PCM16 frames are 2 bytes — drop a trailing odd byte if any.
  const usable = byteLength - (byteLength % 2);
  const buffer = new ArrayBuffer(usable);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < usable; i++) {
    view[i] = binary.charCodeAt(i);
  }
  return new Int16Array(buffer);
}

/**
 * Root-mean-square of a PCM16 buffer, normalised to ~0..1. The 16000
 * divisor is chosen empirically: typical conversational speech RMS sits
 * in the 1500–8000 range, so this maps "normal speaking" to roughly
 * 0.1–0.5 and very loud bursts to ~1. Clamped at 1.
 */
export function computeRms(samples: Int16Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    sum += s * s;
  }
  const rms = Math.sqrt(sum / samples.length);
  // 16000 ≈ half of Int16 max (32767) — keeps speech comfortably below 1.
  return Math.min(1, rms / 16000);
}

/** Convenience: base64 chunk → normalised amplitude in one call. */
export function amplitudeFromChunk(base64: string): number {
  return computeRms(decodePcm16(base64));
}
