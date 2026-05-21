import {
  amplitudeFromChunk,
  computeRms,
  decodePcm16,
} from "./audio-amplitude";

/**
 * Encode a PCM16 sample array → base64 chunk the way the SDK delivers
 * audio. Browser path uses atob/btoa, available under jsdom.
 */
function encode(samples: Int16Array): string {
  const bytes = new Uint8Array(samples.buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

describe("audio-amplitude", () => {
  describe("decodePcm16", () => {
    it("round-trips a PCM16 buffer through base64", () => {
      const original = new Int16Array([0, 1000, -2000, 30000, -32000]);
      const decoded = decodePcm16(encode(original));
      expect(Array.from(decoded)).toEqual(Array.from(original));
    });

    it("returns an empty array on malformed input rather than throwing", () => {
      expect(() => decodePcm16("not-base64!!!")).not.toThrow();
      expect(decodePcm16("not-base64!!!").length).toBe(0);
    });

    it("drops a trailing odd byte (PCM16 frames are 2 bytes)", () => {
      // 3 raw bytes → only the first 2 form a sample, the third is dropped.
      const threeBytes = btoa("\x00\x10\x20");
      const decoded = decodePcm16(threeBytes);
      expect(decoded.length).toBe(1);
    });
  });

  describe("computeRms", () => {
    it("returns 0 for an empty buffer", () => {
      expect(computeRms(new Int16Array(0))).toBe(0);
    });

    it("returns 0 for pure silence", () => {
      expect(computeRms(new Int16Array(100))).toBe(0);
    });

    it("normalises a quiet speech-level signal to a small but non-zero value", () => {
      // Constant-magnitude wave at amplitude 2000 (typical mid-volume speech).
      const samples = new Int16Array(1024);
      for (let i = 0; i < samples.length; i++) samples[i] = 2000;
      const rms = computeRms(samples);
      // 2000 / 16000 = 0.125; expect roughly that.
      expect(rms).toBeGreaterThan(0.1);
      expect(rms).toBeLessThan(0.2);
    });

    it("clamps at 1 for very loud signals", () => {
      const samples = new Int16Array(1024);
      for (let i = 0; i < samples.length; i++) samples[i] = 32000;
      expect(computeRms(samples)).toBe(1);
    });
  });

  describe("amplitudeFromChunk", () => {
    it("returns 0 for the empty chunk", () => {
      expect(amplitudeFromChunk("")).toBe(0);
    });

    it("delivers a non-zero amplitude for a real speech-like chunk", () => {
      const samples = new Int16Array(512);
      for (let i = 0; i < samples.length; i++) {
        samples[i] = Math.round(Math.sin(i / 4) * 3000);
      }
      expect(amplitudeFromChunk(encode(samples))).toBeGreaterThan(0);
    });
  });
});
