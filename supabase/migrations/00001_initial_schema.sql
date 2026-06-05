-- 00001_initial_schema.sql
-- Core tables, indexes, RLS policies, functions, and triggers for Kaka Mobile

-- =============================================================================
-- TABLES
-- =============================================================================

CREATE TABLE public.user_settings (
    id          UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    subscription_tier TEXT NOT NULL DEFAULT 'free'
        CHECK (subscription_tier IN ('free', 'premium')),
    veni_token_balance INTEGER NOT NULL DEFAULT 4,
    passcode_hash      TEXT,
    preferred_language TEXT NOT NULL DEFAULT 'tr',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.profiles (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    child_name  TEXT NOT NULL,
    birth_date  DATE NOT NULL,
    gender      TEXT CHECK (gender IN ('male', 'female')),
    photo_path  TEXT,
    language_development TEXT,
    thinking_style       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.stories (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    profile_id          UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
    title               TEXT,
    story_text          TEXT NOT NULL,
    cover_image_path    TEXT,
    audio_path          TEXT,
    audio_timeline      JSONB,
    audio_duration_ms   INTEGER,
    preference_snapshot JSONB,
    is_favorite         BOOLEAN NOT NULL DEFAULT false,
    generation_origin   TEXT CHECK (generation_origin IN ('sifirdan', 'modifiye')),
    media_status        TEXT NOT NULL DEFAULT 'processing'
        CHECK (media_status IN ('processing', 'ready', 'partial', 'failed')),
    audio_skipped       BOOLEAN NOT NULL DEFAULT false,
    content_language    TEXT NOT NULL DEFAULT 'tr',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.story_shares (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    story_id    UUID NOT NULL REFERENCES public.stories (id) ON DELETE CASCADE,
    token       TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
    expires_at  TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '7 days',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.subscription_events (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    event_type  TEXT NOT NULL,
    payload     JSONB NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- INDEXES
-- =============================================================================

CREATE INDEX idx_profiles_user       ON public.profiles (user_id);
CREATE INDEX idx_stories_user        ON public.stories (user_id);
CREATE INDEX idx_stories_profile     ON public.stories (profile_id);
CREATE INDEX idx_stories_created     ON public.stories (created_at DESC);
CREATE UNIQUE INDEX idx_story_shares_token ON public.story_shares (token);

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

ALTER TABLE public.user_settings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_shares        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_events ENABLE ROW LEVEL SECURITY;

-- user_settings: owner-only access
CREATE POLICY users_own_settings ON public.user_settings
    FOR ALL
    USING  (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- profiles: owner-only access
CREATE POLICY users_own_profiles ON public.profiles
    FOR ALL
    USING  (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- stories: owner-only access
CREATE POLICY users_own_stories ON public.stories
    FOR ALL
    USING  (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- story_shares: owner can manage (insert/update/delete)
CREATE POLICY owner_manages_shares ON public.story_shares
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.stories s
            WHERE s.id = story_shares.story_id
              AND s.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.stories s
            WHERE s.id = story_shares.story_id
              AND s.user_id = auth.uid()
        )
    );

-- story_shares: anyone can read a valid (non-expired) share
CREATE POLICY anyone_reads_valid_share ON public.story_shares
    FOR SELECT
    USING (expires_at > now());

-- subscription_events: owner-only read (writes via service role / edge functions)
CREATE POLICY users_own_sub_events ON public.subscription_events
    FOR SELECT
    USING (auth.uid() = user_id);

-- =============================================================================
-- FUNCTIONS
-- =============================================================================

CREATE OR REPLACE FUNCTION public.spend_tokens(cost INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    current_balance INTEGER;
BEGIN
    SELECT veni_token_balance INTO current_balance
    FROM public.user_settings
    WHERE id = auth.uid()
    FOR UPDATE;

    IF current_balance IS NULL THEN
        RETURN false;
    END IF;

    IF current_balance < cost THEN
        RETURN false;
    END IF;

    UPDATE public.user_settings
    SET veni_token_balance = veni_token_balance - cost,
        updated_at = now()
    WHERE id = auth.uid();

    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.toggle_favorite(p_story_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    new_value BOOLEAN;
BEGIN
    UPDATE public.stories
    SET is_favorite = NOT is_favorite,
        updated_at = now()
    WHERE id = p_story_id
      AND user_id = auth.uid()
    RETURNING is_favorite INTO new_value;

    IF new_value IS NULL THEN
        RAISE EXCEPTION 'Story not found or access denied';
    END IF;

    RETURN new_value;
END;
$$;

CREATE OR REPLACE FUNCTION public.add_tokens(amount INTEGER)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.user_settings
    SET veni_token_balance = veni_token_balance + amount,
        updated_at = now()
    WHERE id = auth.uid();
END;
$$;

-- =============================================================================
-- TRIGGER: auto-create user_settings row on signup
-- =============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.user_settings (id)
    VALUES (NEW.id);
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();
