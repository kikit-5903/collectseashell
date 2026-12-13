# Gift storage operations

Gift JSON is stored privately and immutably in two Vercel Blob stores in iad1 and fra1. No TTL or cleanup job is set. A successful POST verifies both copies before returning an ID. GET reads the backup if the primary is unavailable. The website returns a complete legacy URL when short-link storage fails.

The record ID is a 132-bit content digest. URLs are access capabilities: anyone given the URL can open that gift. The API has no delete or listing route. Keep storage ownership, domain renewal and hosting active. Hobby storage quotas can temporarily interrupt access. There is no guarantee against all provider outages or account deletion.

## Independent local export

From the linked Vercel project, refresh development credentials with:

    npx vercel env pull .env.local --scope kiki-df91 --yes
    node --env-file=.env.local scripts/export-gifts.mjs

Exports are written into the ignored .gift-backups directory. Keep additional copies somewhere you control. No credentials or gift data should be committed to GitHub.

## Verification

    node scripts/test-gifts.mjs
    node scripts/test-gift-browser.mjs

The browser test requires the local Playwright installation available in the authoring environment. Test gift storage with:

    node --env-file=.env.local scripts/test-gift-storage.mjs

That test writes a clearly labeled demonstration gift and verifies both regions.
