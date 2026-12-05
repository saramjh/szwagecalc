BEGIN;
SET LOCAL lock_timeout='3s';
INSERT INTO sigub_private.community_articles(id) VALUES
 ('benefit-work-report'),
 ('employment-insurance-start-date'),
 ('company-dinner-injury'),
 ('commute-personal-fitness-detour')
ON CONFLICT(id) DO NOTHING;
COMMIT;
