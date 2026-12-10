-- A grant of kind `link` holds the provider's id of the identity a signed-in account asked to add. The identity is added only when the app collects the grant with its verifier and claim
-- (routes-session.ts), so a sign-in that nobody collects adds nothing.
ALTER TABLE grants ADD COLUMN provider_id TEXT;
