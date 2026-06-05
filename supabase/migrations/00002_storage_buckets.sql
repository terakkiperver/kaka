-- 00002_storage_buckets.sql
-- Storage buckets and access policies for media files

-- =============================================================================
-- BUCKETS
-- =============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES
    ('story-audio',    'story-audio',    false),
    ('story-images',   'story-images',   false),
    ('profile-photos', 'profile-photos', false);

-- =============================================================================
-- RLS POLICIES
-- =============================================================================

-- Users can manage objects inside their own folder: <bucket>/<user_id>/...

CREATE POLICY user_folder_access ON storage.objects
    FOR ALL
    USING (
        bucket_id IN ('story-audio', 'story-images', 'profile-photos')
        AND (storage.foldername(name))[1] = auth.uid()::text
    )
    WITH CHECK (
        bucket_id IN ('story-audio', 'story-images', 'profile-photos')
        AND (storage.foldername(name))[1] = auth.uid()::text
    );
