"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  submitVisualSignals,
  type VisualSignalPhase,
  type VisualSignalWindow,
} from "@/lib/api";

type FaceDetection = { boundingBox: DOMRectReadOnly };
type FaceDetectorInstance = {
  detect: (source: CanvasImageSource) => Promise<FaceDetection[]>;
};
type FaceDetectorConstructor = new (options?: {
  fastMode?: boolean;
  maxDetectedFaces?: number;
}) => FaceDetectorInstance;

const SAMPLE_MS = 1_200;
const FLUSH_COUNT = 8;

interface UseVisualAffectCaptureInput {
  interviewId: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  active: boolean;
  phase: VisualSignalPhase;
  getToken: () => Promise<string | null>;
}

export function useVisualAffectCapture({
  interviewId,
  videoRef,
  enabled,
  active,
  phase,
  getToken,
}: UseVisualAffectCaptureInput) {
  const [modelLabel, setModelLabel] = useState("camera analysis ready");
  const [sampleCount, setSampleCount] = useState(0);
  const bufferRef = useRef<VisualSignalWindow[]>([]);
  const sessionStartedAtRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previousFrameRef = useRef<Uint8ClampedArray | null>(null);
  const detectorRef = useRef<FaceDetectorInstance | null>(null);
  const detectingRef = useRef(false);
  const phaseRef = useRef(phase);
  const activeRef = useRef(active);

  useEffect(() => {
    phaseRef.current = phase;
    activeRef.current = active;
  }, [active, phase]);

  useEffect(() => {
    if (!enabled) {
      setModelLabel("camera analysis disabled");
      return;
    }
    const Detector = (
      globalThis as typeof globalThis & {
        FaceDetector?: FaceDetectorConstructor;
      }
    ).FaceDetector;
    if (Detector) {
      detectorRef.current = new Detector({
        fastMode: true,
        maxDetectedFaces: 1,
      });
      setModelLabel("browser face model active");
    } else {
      setModelLabel("camera heuristic fallback");
    }
  }, [enabled]);

  const flush = useCallback(async () => {
    if (!enabled) return;
    const pending = bufferRef.current.splice(0, bufferRef.current.length);
    if (pending.length === 0) return;
    try {
      const token = await getToken();
      if (!token) {
        bufferRef.current.unshift(...pending);
        return;
      }
      await submitVisualSignals(token, interviewId, pending);
    } catch {
      // Keep at most the newest windows; visual telemetry must never break
      // the interview flow or evaluation handoff.
      bufferRef.current = [...pending, ...bufferRef.current].slice(-40);
    }
  }, [enabled, getToken, interviewId]);

  useEffect(() => {
    if (!enabled || !active) return;
    if (sessionStartedAtRef.current === null) {
      sessionStartedAtRef.current = performance.now();
    }
    const id = window.setInterval(() => {
      void sampleFrame();
    }, SAMPLE_MS);
    return () => window.clearInterval(id);

    async function sampleFrame() {
      if (detectingRef.current || !activeRef.current) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0) return;

      detectingRef.current = true;
      try {
        const canvas = canvasRef.current ?? document.createElement("canvas");
        canvasRef.current = canvas;
        canvas.width = 96;
        canvas.height = 72;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const metrics = frameMetrics(image.data, previousFrameRef.current);
        previousFrameRef.current = new Uint8ClampedArray(image.data);

        const faces = detectorRef.current
          ? await detectorRef.current.detect(canvas)
          : [];
        const face = faces[0] ?? null;
        const source = detectorRef.current
          ? "browser-face-detector-v1"
          : "browser-visual-heuristic-v1";
        const scores = scoreFrame({
          hasFace: Boolean(face),
          faceBox: face?.boundingBox ?? null,
          brightness: metrics.brightness,
          motionScore: metrics.motionScore,
          width: canvas.width,
          height: canvas.height,
          phase: phaseRef.current,
          hasFaceDetector: Boolean(detectorRef.current),
        });
        const now = performance.now();
        const started = Math.max(
          0,
          Math.round(now - (sessionStartedAtRef.current ?? now) - SAMPLE_MS),
        );
        const ended = Math.max(
          started + 1,
          Math.round(now - (sessionStartedAtRef.current ?? now)),
        );
        bufferRef.current.push({
          phase: phaseRef.current,
          startedAtMs: started,
          endedAtMs: ended,
          source,
          ...scores,
        });
        setSampleCount((count) => count + 1);
        if (bufferRef.current.length >= FLUSH_COUNT) void flush();
      } finally {
        detectingRef.current = false;
      }
    }
  }, [active, enabled, flush, videoRef]);

  return { flush, modelLabel, sampleCount };
}

function frameMetrics(
  data: Uint8ClampedArray,
  previous: Uint8ClampedArray | null,
): { brightness: number; motionScore: number } {
  let brightness = 0;
  let diff = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    brightness += lum;
    if (previous) {
      const prev =
        0.2126 * previous[i] +
        0.7152 * previous[i + 1] +
        0.0722 * previous[i + 2];
      diff += Math.abs(lum - prev);
    }
  }
  return {
    brightness: brightness / pixels,
    motionScore: clamp(Math.round((diff / pixels) * 1.7)),
  };
}

function scoreFrame(input: {
  hasFace: boolean;
  hasFaceDetector: boolean;
  faceBox: DOMRectReadOnly | null;
  brightness: number;
  motionScore: number;
  width: number;
  height: number;
  phase: VisualSignalPhase;
}): Omit<VisualSignalWindow, "phase" | "startedAtMs" | "endedAtMs" | "source"> {
  const lightingQuality = clamp(
    Math.round(100 - (Math.abs(input.brightness - 125) / 125) * 100),
  );
  const facePresentRatio = input.hasFace ? 1 : input.hasFaceDetector ? 0 : 0.5;
  const centerPenalty = input.faceBox
    ? Math.min(
        55,
        Math.abs(input.faceBox.x + input.faceBox.width / 2 - input.width / 2) *
          0.9,
      )
    : input.hasFaceDetector
      ? 45
      : 18;
  const attentionScore = clamp(
    Math.round(
      (input.hasFace || !input.hasFaceDetector ? 82 : 35) -
        centerPenalty -
        Math.max(0, input.motionScore - 50) * 0.35 +
        (lightingQuality - 60) * 0.18,
    ),
  );
  const nervousnessScore = clamp(
    Math.round(
      input.motionScore * 0.72 +
        (100 - attentionScore) * 0.34 +
        (input.hasFaceDetector && !input.hasFace ? 20 : 0),
    ),
  );
  const confidenceScore = clamp(
    Math.round(
      attentionScore * 0.58 +
        lightingQuality * 0.18 +
        (100 - input.motionScore) * 0.18 -
        nervousnessScore * 0.16,
    ),
  );
  const uncertaintyScore = clamp(
    Math.round(
      input.phase === "CANDIDATE_ANSWERING"
        ? nervousnessScore * 0.7 + (100 - confidenceScore) * 0.28
        : nervousnessScore * 0.36 + (100 - confidenceScore) * 0.12,
    ),
  );
  return {
    facePresentRatio,
    attentionScore,
    confidenceScore,
    nervousnessScore,
    uncertaintyScore,
    lightingQuality,
    motionScore: input.motionScore,
  };
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}
