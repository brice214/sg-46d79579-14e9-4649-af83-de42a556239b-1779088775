INSERT INTO public.profiles (id, email, full_name, role, created_at, updated_at)
VALUES ('903e5b55-c2aa-4245-a8b6-d6f34faf08f7', 'admin@afrilitt.com', 'Administrateur AfriLitt', 'admin', NOW(), NOW())
ON CONFLICT (id) DO UPDATE SET role = 'admin', email = EXCLUDED.email, full_name = EXCLUDED.full_name, updated_at = NOW();

DROP POLICY IF EXISTS "Public read access for documents bucket" ON storage.objects;
CREATE POLICY "Public read access for documents bucket" ON storage.objects
  FOR SELECT USING (bucket_id = 'documents');

DROP POLICY IF EXISTS "Users can upload their own pdfs" ON storage.objects;
CREATE POLICY "Users can upload their own pdfs" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = 'pdfs'
    AND auth.uid()::text = (storage.foldername(name))[2]
  );

DROP POLICY IF EXISTS "Users can upload their own covers" ON storage.objects;
CREATE POLICY "Users can upload their own covers" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = 'covers'
    AND auth.uid()::text = (storage.foldername(name))[2]
  );

DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
CREATE POLICY "Authenticated users can upload avatars" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = 'avatars'
    AND auth.role() = 'authenticated'
  );

DROP POLICY IF EXISTS "Users can delete their own pdfs" ON storage.objects;
CREATE POLICY "Users can delete their own pdfs" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = 'pdfs'
    AND auth.uid()::text = (storage.foldername(name))[2]
  );

DROP POLICY IF EXISTS "Users can delete their own covers" ON storage.objects;
CREATE POLICY "Users can delete their own covers" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = 'covers'
    AND auth.uid()::text = (storage.foldername(name))[2]
  );

DROP POLICY IF EXISTS "Admins can delete any document file" ON storage.objects;
CREATE POLICY "Admins can delete any document file" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'documents'
    AND EXISTS (
      SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );