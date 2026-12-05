BEGIN;
SET LOCAL lock_timeout='3s';
INSERT INTO sigub_private.community_articles(id) VALUES
 ('fixed-ot-time-records'),
 ('forced-apology-workplace'),
 ('bank-preopening-overtime'),
 ('split-business-integrated-payroll'),
 ('franchise-changing-shifts'),
 ('pregnancy-overtime-ban'),
 ('compensatory-leave-shortfall'),
 ('flight-briefing-worktime'),
 ('harassment-no-investigation')
ON CONFLICT(id) DO NOTHING;
COMMIT;
