ALTER TABLE documents 
  ADD COLUMN IF NOT EXISTS is_promoted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS promoted_until timestamptz NULL;

CREATE INDEX IF NOT EXISTS idx_documents_promoted ON documents (is_promoted, promoted_until);

CREATE TABLE IF NOT EXISTS document_promotions (
  id uuid NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  amount numeric(10,2) NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','expired','cancelled')),
  ebilling_transaction_id uuid NULL REFERENCES ebilling_transactions(id) ON DELETE SET NULL,
  started_at timestamptz NULL,
  expires_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_document_promotions_document ON document_promotions (document_id);
CREATE INDEX IF NOT EXISTS idx_document_promotions_author ON document_promotions (author_id);
CREATE INDEX IF NOT EXISTS idx_document_promotions_status ON document_promotions (status);

ALTER TABLE document_promotions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authors_view_own_promotions" ON document_promotions;
CREATE POLICY "authors_view_own_promotions" ON document_promotions
  FOR SELECT USING (auth.uid() = author_id);

DROP POLICY IF EXISTS "authors_insert_own_promotions" ON document_promotions;
CREATE POLICY "authors_insert_own_promotions" ON document_promotions
  FOR INSERT WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "admins_view_all_promotions" ON document_promotions;
CREATE POLICY "admins_view_all_promotions" ON document_promotions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  );

CREATE OR REPLACE FUNCTION prevent_direct_promotion_update()
RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.is_promoted IS DISTINCT FROM OLD.is_promoted OR NEW.promoted_until IS DISTINCT FROM OLD.promoted_until)
     AND auth.role() != 'service_role' THEN
    NEW.is_promoted := OLD.is_promoted;
    NEW.promoted_until := OLD.promoted_until;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_prevent_direct_promotion_update ON documents;
CREATE TRIGGER trg_prevent_direct_promotion_update
  BEFORE UPDATE ON documents
  FOR EACH ROW
  EXECUTE FUNCTION prevent_direct_promotion_update();

INSERT INTO platform_settings (key, value, description, category)
VALUES 
  ('promotion_price', '2000'::jsonb, 'Tarif de promotion d''un document sur la page produit (XAF)', 'promotion'),
  ('promotion_duration_days', '7'::jsonb, 'Durée d''affichage d''un document promu (jours)', 'promotion')
ON CONFLICT (key) DO NOTHING;