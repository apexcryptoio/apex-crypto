/*
# Create KYC submissions table

1. New Tables
- `kyc_submissions` — one row per customer identity-verification submission.
  - `id` (uuid, primary key, default gen_random_uuid())
  - `user_id` (uuid, not null, default auth.uid(), references auth.users on delete cascade)
  - `legal_name` (text, not null)
  - `date_of_birth` (date, not null)
  - `country_code` (text, not null) — 2-letter ISO country code
  - `document_type` (text, not null) — passport / national_id / drivers_license
  - `document_last4` (text, not null)
  - `front_object_path` (text, not null)
  - `back_object_path` (text, null)
  - `status` (text, not null, default 'pending') — pending / approved / rejected
  - `review_note` (text, null)
  - `reviewed_by` (uuid, null)
  - `reviewed_at` (timestamptz, null)
  - `created_at` (timestamptz, default now())

2. Security
- Enable RLS on `kyc_submissions`.
- Grant SELECT/INSERT (owner-scoped columns) to `authenticated`; no anon grant.
- 4 owner-scoped policies: customers see and insert only their own rows; no customer UPDATE/DELETE.
- `service_role` (the backend API used by the admin console) gets full access via grant.
*/

CREATE TABLE IF NOT EXISTS kyc_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  legal_name text NOT NULL,
  date_of_birth date NOT NULL,
  country_code text NOT NULL,
  document_type text NOT NULL,
  document_last4 text NOT NULL,
  front_object_path text NOT NULL,
  back_object_path text,
  status text NOT NULL DEFAULT 'pending',
  review_note text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kyc_submissions_user_idx ON kyc_submissions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS kyc_submissions_status_idx ON kyc_submissions (status, created_at DESC);

ALTER TABLE kyc_submissions ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON kyc_submissions TO authenticated;
GRANT INSERT (user_id, legal_name, date_of_birth, country_code, document_type, document_last4, front_object_path, back_object_path) ON kyc_submissions TO authenticated;
GRANT SELECT, INSERT, UPDATE ON kyc_submissions TO service_role;

DROP POLICY IF EXISTS "Customers can view own KYC submissions" ON kyc_submissions;
CREATE POLICY "Customers can view own KYC submissions"
ON kyc_submissions FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Customers can insert own KYC submission" ON kyc_submissions;
CREATE POLICY "Customers can insert own KYC submission"
ON kyc_submissions FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id AND status = 'pending');

DROP POLICY IF EXISTS "Customers cannot update KYC submissions" ON kyc_submissions;
CREATE POLICY "Customers cannot update KYC submissions"
ON kyc_submissions FOR UPDATE
TO authenticated
USING (false)
WITH CHECK (false);

DROP POLICY IF EXISTS "Customers cannot delete KYC submissions" ON kyc_submissions;
CREATE POLICY "Customers cannot delete KYC submissions"
ON kyc_submissions FOR DELETE
TO authenticated
USING (false);