BEGIN;
SET LOCAL lock_timeout='3s';
INSERT INTO sigub_private.community_articles(id) VALUES
 ('waiting-bus'),
 ('dismissal-email'),
 ('probation-rejection'),
 ('platform-driver'),
 ('renewal-expectation'),
 ('ordinary-wage-bonus'),
 ('restaurant-false-freelance'),
 ('call-center-training'),
 ('metal-unused-leave'),
 ('packing-weekly-holiday'),
 ('shipbuilding-premium'),
 ('bakery-split-workplace'),
 ('logistics-direct-employment')
ON CONFLICT(id) DO NOTHING;
COMMIT;
