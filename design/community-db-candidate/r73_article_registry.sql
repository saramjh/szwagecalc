BEGIN;
SET LOCAL lock_timeout='3s';
INSERT INTO sigub_private.community_articles(id) VALUES
 ('fixed-term-benefit-exclusion'),
 ('discrimination-after-expiry'),
 ('taxi-production-pay-minimum'),
 ('parental-leave-return-role'),
 ('work-rule-collective-consent'),
 ('minimum-wage-invalid-hours'),
 ('annual-allowance-inclusive-daily'),
 ('monitoring-work-approval'),
 ('lodging-dinner-after-work'),
 ('approved-dinner-injury-recognized')
ON CONFLICT(id) DO NOTHING;
COMMIT;
