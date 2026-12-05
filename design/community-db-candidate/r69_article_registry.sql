BEGIN;
SET LOCAL lock_timeout='3s';
INSERT INTO sigub_private.community_articles(id) VALUES
 ('weekly-overtime-cap'),
 ('monthly-overtime-offset'),
 ('leave-work-despite-notice'),
 ('contract-salary-reduction')
ON CONFLICT(id) DO NOTHING;
COMMIT;
