import i18n from '../i18n';

/**
 * Maps any story-generation failure to a safe, user-facing string.
 * Never surfaces provider/model names, HTTP dumps, or Edge raw payloads.
 */
export function resolveStoryGenerationUserMessage(
  raw: string | undefined | null,
  options?: { tokenCost?: number },
): string {
  const m = (raw ?? '').trim();
  const lower = m.toLowerCase();

  if (!m) {
    return i18n.t('errors.storyGenerateFailed');
  }

  if (
    lower.includes('insufficient_tokens') ||
    (lower.includes('not enough') && lower.includes('veni')) ||
    /\b402\b/.test(m)
  ) {
    const cost = options?.tokenCost;
    if (typeof cost === 'number' && cost > 0) {
      return i18n.t('errors.insufficientTokens', { cost });
    }
    return i18n.t('storyGenerating.userErrorInsufficientBody');
  }

  if (
    /invalid jwt|session expired|not authenticated|\b401\b|sign out and sign in|anonymous session was invalid/i.test(
      m,
    )
  ) {
    return i18n.t('storyGenerating.userErrorSessionBody');
  }

  if (lower.includes('timeout') || lower.includes('timed out')) {
    return i18n.t('errors.requestTimeout');
  }

  if (
    /\b(429|500|502|503|504)\b/.test(m) ||
    /generation_failed|unavailable|high demand|rate limit|overload|econn|socket|network request failed|fetch failed|bad gateway|service unavailable/i.test(
      lower,
    ) ||
    /gemini|anthropic|claude|openai|gpt-|haiku|sonnet|generativelanguage|api\.anthropic|messages api/i.test(lower)
  ) {
    return i18n.t('storyGenerating.userErrorTransientBody');
  }

  return i18n.t('errors.storyGenerateFailed');
}
