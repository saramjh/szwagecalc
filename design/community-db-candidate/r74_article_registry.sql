BEGIN;
INSERT INTO sigub_private.community_articles(id) VALUES
  ('partial-severance-settlement'),
  ('settlement-unvested-leave'),
  ('settlement-retroactive-raise'),
  ('business-transfer-dismissed-worker'),
  ('fixed-term-artificial-rehire'),
  ('restructuring-unfair-selection'),
  ('performance-dismissal-procedure'),
  ('reassignment-business-need')
ON CONFLICT (id) DO NOTHING;
COMMIT;
