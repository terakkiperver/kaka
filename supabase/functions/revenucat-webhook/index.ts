import { corsHeaders } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';

const REVENUCAT_WEBHOOK_SECRET = Deno.env.get('REVENUCAT_WEBHOOK_SECRET')!;

const UPGRADE_EVENTS = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'PRODUCT_CHANGE',      // upgrade within premium tiers
  'UNCANCELLATION',
  'NON_RENEWING_PURCHASE',
]);

const DOWNGRADE_EVENTS = new Set([
  'CANCELLATION',
  'EXPIRATION',
  'BILLING_ISSUE',
]);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // --- Verify webhook signature ---
    const authHeader = req.headers.get('Authorization') ?? '';
    if (authHeader !== `Bearer ${REVENUCAT_WEBHOOK_SECRET}`) {
      return jsonError('unauthorized', 'Invalid webhook secret.', 401);
    }

    const payload = await req.json();
    const event = payload?.event;
    if (!event) {
      return jsonError('bad_request', 'Missing event in payload.', 400);
    }

    const eventType: string = event.type ?? '';
    const appUserId: string = event.app_user_id ?? '';

    if (!eventType || !appUserId) {
      return jsonError('bad_request', 'Missing event type or app_user_id.', 400);
    }

    // --- Log event ---
    await supabaseAdmin.from('subscription_events').insert({
      user_id: appUserId,
      event_type: eventType,
      payload,
    });

    // --- Update subscription tier ---
    if (UPGRADE_EVENTS.has(eventType)) {
      const { error } = await supabaseAdmin
        .from('user_settings')
        .update({ subscription_tier: 'premium', updated_at: new Date().toISOString() })
        .eq('id', appUserId);

      if (error) console.error('Failed to upgrade user:', error);
    } else if (DOWNGRADE_EVENTS.has(eventType)) {
      const { error } = await supabaseAdmin
        .from('user_settings')
        .update({ subscription_tier: 'free', updated_at: new Date().toISOString() })
        .eq('id', appUserId);

      if (error) console.error('Failed to downgrade user:', error);
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('revenucat-webhook error:', err);
    return jsonError(
      'webhook_error',
      err instanceof Error ? err.message : 'Unknown error',
      500,
    );
  }
});

function jsonError(code: string, message: string, status: number): Response {
  return new Response(
    JSON.stringify({ error: { code, message } }),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  );
}
