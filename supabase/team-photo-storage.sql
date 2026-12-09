INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'team-member-photos',
  'team-member-photos',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  name = EXCLUDED.name,
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'team-account-avatars',
  'team-account-avatars',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  name = EXCLUDED.name,
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS team_member_photos_insert ON storage.objects;
CREATE POLICY team_member_photos_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'team-member-photos'
    AND public.current_team_account_active()
    AND public.team_registration_is_open(public.current_team_id(), 'members')
    AND (storage.foldername(name))[1] = public.current_team_id()::text
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND array_length(storage.foldername(name), 1) = 2
  );

DROP POLICY IF EXISTS team_member_photos_delete ON storage.objects;
CREATE POLICY team_member_photos_delete
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'team-member-photos'
    AND public.current_team_account_active()
    AND public.team_registration_is_open(public.current_team_id(), 'members')
    AND (storage.foldername(name))[1] = public.current_team_id()::text
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND array_length(storage.foldername(name), 1) = 2
  );

DROP POLICY IF EXISTS team_member_photos_restrict_insert ON storage.objects;
CREATE POLICY team_member_photos_restrict_insert
  ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id <> 'team-member-photos'
    OR (
      public.current_team_account_active()
      AND public.team_registration_is_open(public.current_team_id(), 'members')
      AND (storage.foldername(name))[1] = public.current_team_id()::text
      AND (storage.foldername(name))[2] = auth.uid()::text
      AND array_length(storage.foldername(name), 1) = 2
    )
  );

DROP POLICY IF EXISTS team_member_photos_restrict_delete ON storage.objects;
CREATE POLICY team_member_photos_restrict_delete
  ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
  USING (
    bucket_id <> 'team-member-photos'
    OR (
      public.current_team_account_active()
      AND public.team_registration_is_open(public.current_team_id(), 'members')
      AND (storage.foldername(name))[1] = public.current_team_id()::text
      AND (storage.foldername(name))[2] = auth.uid()::text
      AND array_length(storage.foldername(name), 1) = 2
    )
  );

DROP POLICY IF EXISTS team_account_avatars_select_own ON storage.objects;
CREATE POLICY team_account_avatars_select_own
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'team-account-avatars'
    AND public.current_team_account_active()
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND array_length(storage.foldername(name), 1) = 1
  );

DROP POLICY IF EXISTS team_account_avatars_delete_own ON storage.objects;
CREATE POLICY team_account_avatars_delete_own
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'team-account-avatars'
    AND public.current_team_account_active()
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND array_length(storage.foldername(name), 1) = 1
  );

DROP POLICY IF EXISTS team_account_avatars_restrict_select_own ON storage.objects;
CREATE POLICY team_account_avatars_restrict_select_own
  ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    bucket_id <> 'team-account-avatars'
    OR (
      public.current_team_account_active()
      AND (storage.foldername(name))[1] = auth.uid()::text
      AND array_length(storage.foldername(name), 1) = 1
    )
  );

DROP POLICY IF EXISTS team_account_avatars_restrict_insert_own ON storage.objects;
CREATE POLICY team_account_avatars_restrict_insert_own
  ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id <> 'team-account-avatars'
    OR (
      public.current_team_account_active()
      AND (storage.foldername(name))[1] = auth.uid()::text
      AND array_length(storage.foldername(name), 1) = 1
    )
  );

DROP POLICY IF EXISTS team_account_avatars_restrict_update_own ON storage.objects;
CREATE POLICY team_account_avatars_restrict_update_own
  ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (
    bucket_id <> 'team-account-avatars'
    OR (
      public.current_team_account_active()
      AND (storage.foldername(name))[1] = auth.uid()::text
      AND array_length(storage.foldername(name), 1) = 1
    )
  )
  WITH CHECK (
    bucket_id <> 'team-account-avatars'
    OR (
      public.current_team_account_active()
      AND (storage.foldername(name))[1] = auth.uid()::text
      AND array_length(storage.foldername(name), 1) = 1
    )
  );

DROP POLICY IF EXISTS team_account_avatars_restrict_delete_own ON storage.objects;
CREATE POLICY team_account_avatars_restrict_delete_own
  ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
  USING (
    bucket_id <> 'team-account-avatars'
    OR (
      public.current_team_account_active()
      AND (storage.foldername(name))[1] = auth.uid()::text
      AND array_length(storage.foldername(name), 1) = 1
    )
  );
DROP POLICY IF EXISTS team_account_avatars_insert_own ON storage.objects;
CREATE POLICY team_account_avatars_insert_own
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'team-account-avatars'
    AND public.current_team_account_active()
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND array_length(storage.foldername(name), 1) = 1
  );

DROP POLICY IF EXISTS team_account_avatars_update_own ON storage.objects;
CREATE POLICY team_account_avatars_update_own
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'team-account-avatars'
    AND public.current_team_account_active()
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND array_length(storage.foldername(name), 1) = 1
  )
  WITH CHECK (
    bucket_id = 'team-account-avatars'
    AND public.current_team_account_active()
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND array_length(storage.foldername(name), 1) = 1
  );
