-- New accounts start with 2 Veni tokens (was 4).
ALTER TABLE public.user_settings
    ALTER COLUMN veni_token_balance SET DEFAULT 2;
