BEGIN;
SET LOCAL lock_timeout='3s';
INSERT INTO sigub_private.community_articles(id) VALUES
 ('guard-actual-rest'),
 ('inclusive-wage-shortfall'),
 ('wage-offset-consent'),
 ('standby-shutdown-pay'),
 ('harassment-complaint-retaliation'),
 ('cafe-early-quit-deduction'),
 ('lecture-extra-agreed-hours'),
 ('severance-in-monthly-wage'),
 ('dismissal-remedy-contract-expiry')
ON CONFLICT(id) DO NOTHING;
COMMIT;
