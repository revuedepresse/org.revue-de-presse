-- Which TikTok account, if any, belongs to a publisher the site ranks.
-- Keyed by the publisher's Bluesky handle, as the rankings name it.
CREATE TABLE IF NOT EXISTS tiktok_account (
  publisher_handle text PRIMARY KEY,
  username         text,
  official         boolean     NOT NULL DEFAULT false,
  evidence_url     text,
  reason           text,
  judged_by        text,
  judged_at        timestamptz,
  last_posted_on   date,
  evidence         jsonb,
  gathered_at      timestamptz NOT NULL DEFAULT now(),

  -- An account may be named only together with the grounds for naming it.
  CONSTRAINT tiktok_account_official_is_grounded
    CHECK (NOT official OR (username IS NOT NULL AND evidence_url IS NOT NULL AND judged_at IS NOT NULL))
);

COMMENT ON TABLE tiktok_account IS
  'TikTok accounts vetted for mention in a published caption.';
COMMENT ON COLUMN tiktok_account.official IS
  'Whether the account was judged to be the publisher''s own.';
COMMENT ON COLUMN tiktok_account.evidence_url IS
  'The publisher''s own page that declares the account.';
COMMENT ON COLUMN tiktok_account.evidence IS
  'The bundle the judgement was made from, kept so a verdict can be re-read.';
