/**
 * Runtime feature flags. Defaults are intentionally conservative.
 */

function envFlag(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === 'true';
}

/**
 * Camera-derived visual affect analysis is disabled by default because
 * emotion/affect inference can trigger additional compliance obligations in
 * hiring contexts. Re-enable only after legal/product approval.
 */
export function isVisualAffectEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return envFlag(env.VISUAL_AFFECT_ENABLED);
}
