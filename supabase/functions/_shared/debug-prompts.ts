/**
 * Test-stage prompt visibility.
 *
 * Gated by both a request-level flag (`debug_prompts: true`) and an env guard
 * (`ALLOW_DEBUG_PROMPTS=true`) so prompts are never leaked in production.
 */

const ALLOW_DEBUG = () => Deno.env.get('ALLOW_DEBUG_PROMPTS') === 'true';

export function isDebugEnabled(requestFlag?: boolean): boolean {
  return Boolean(requestFlag) && ALLOW_DEBUG();
}

export function debugLog(tag: string, payload: Record<string, unknown>): void {
  if (!ALLOW_DEBUG()) return;
  console.log(JSON.stringify({ _debug: tag, ...payload }));
}
