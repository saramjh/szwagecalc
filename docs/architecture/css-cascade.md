# Stylesheet ownership and cascade

The imports in `src/index.js` are an ordered cascade contract. R126 partitions the three largest style layers at existing top-level section boundaries. Their original rule bytes, including inter-section whitespace, are preserved in import order. Do not alphabetize imports or merge rules solely by selector.

- `workspace-*`: ledger workspace, input/report flows, shared surfaces, public entry and discovery, chart layouts and typography.
- `ledger-*`: shared surfaces, public entry, dialog shell, record editor, period/editorial flows and day review/feedback.
- `product-art.css` and `art-*`: product visual treatment, identity/badges, payroll and seals, community/public entry, charts/discovery.

Keep `src/index.css` as the Tailwind entry. Splitting it into independent CSS entry points moved generated utility declarations in the initial R126 experiment; that change was rejected. No token or visual design changes were made. The final compiled CSS declaration sequence differs from R125 only by the unused generated Tailwind .container rule and its five responsive declarations (the test code no longer references that variable name). Do not reintroduce unused utilities to force byte equality.

Test structural assertions use semantic queries where possible; decorative nodes and intentionally bounded feed/feature structures may use explicit test IDs. Run `npm run lint` and `CI=true npm test -- --watchAll=false --runInBand` before release. Both checks are now required in the candidate deployment workflow.
