function envFlag(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === "true";
}

/**
 * Camera-derived visual affect analysis is intentionally disabled by default.
 * Re-enable only when the backend `VISUAL_AFFECT_ENABLED` flag is also true.
 */
export function isVisualAffectEnabled(): boolean {
  return envFlag(process.env.NEXT_PUBLIC_VISUAL_AFFECT_ENABLED);
}
