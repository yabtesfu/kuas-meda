# Test policy

These are standing user rules for every contributor and agent.

1. Commit test source, configuration and fictional fixtures with the code
   they verify. Keep tests reproducible on another machine.
2. Use invented identities and synthetic records. Keep real user records,
   production exports and real credentials out of test source and fixtures.
   Saved browser sessions may use fictional test accounts only; keep those
   files locally in an ignored `.auth/` directory.
3. Keep generated reports, screenshots, recordings, traces, logs, coverage
   and temporary databases out of Git. Write browser artifacts under
   `test-results/`, `playwright-report/`, `blob-report/` or `screenshots/`.
   Keep environment files local; commit only examples with empty values or
   clearly fictional data. Check the proposed files before handing over a
   staging command. Adding an ignore rule does not untrack an existing file.
4. Run tests locally against isolated test data. The SQL runner uses a
   disposable Docker database with no network access and removes its volumes
   on exit. Never paste test fixtures or test helpers into live Supabase.
   Browser checks accept loopback URLs only. A local app can still point at
   live Supabase through `.env.local`, so use a dedicated test database or
   disable Supabase. The preview started by Playwright disables Supabase and
   app email; a server started separately must use the same isolation.
5. Add or enable CI jobs, scheduled tests, Git hooks or other automatic test
   runs only after the user explicitly chooses them. The test entry points
   reject a CI environment by default. Set `KUAS_ALLOW_CI_TESTS=1` only for
   automation the user has explicitly authorized.

Run SQL checks with `npm run test:sql` and layout checks with
`npm run test:overflow`. For a separately started local test app, set
`BASE_URL` to its loopback URL. If console checks need a session, save only a
fictional test account to `tests/.auth/player.json` and set `STORAGE_STATE`
to that ignored file.
