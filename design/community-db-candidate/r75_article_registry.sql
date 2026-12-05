BEGIN;
SET LOCAL lock_timeout='3s';
INSERT INTO sigub_private.community_articles(id) VALUES
 ('minimum-comparison-wage'),
 ('gosiwon-hours-evidence'),
 ('broadcast-outsourced-crew'),
 ('temporary-regular-service'),
 ('seasonal-service-gap'),
 ('harassment-civil-damages'),
 ('lunch-return-industrial-injury'),
 ('restaurant-coerced-resignation'),
 ('wage-estoppel-limitation'),
 ('profit-sharing-average-wage'),
 ('hiring-insurance-cancellation'),
 ('resignation-genuine-intent'),
 ('retirement-payment-dismissal-challenge'),
 ('debt-collector-work-change'),
 ('caddie-labor-law-scope'),
 ('study-tutor-commission'),
 ('noncompete-restrictions'),
 ('bus-ordinary-wage-days'),
 ('bonus-retirement-condition'),
 ('broadcast-daily-work-gap'),
 ('lunch-private-errand-injury'),
 ('dental-penalty-recovery'),
 ('foreign-worker-nationality-discrimination'),
 ('anonymous-current-worker-report'),
 ('hospital-recurrent-wage-arrears'),
 ('wage-advance-not-employer-release'),
 ('construction-wage-diversion'),
 ('seasonal-broker-deduction')
ON CONFLICT(id) DO NOTHING;
COMMIT;
