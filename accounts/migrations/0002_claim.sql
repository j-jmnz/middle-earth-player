-- The claim that goes with a grant: the browser that finished the sign-in is handed a code, and the grant is collected only with the verifier and that code. claim_hash is the
-- SHA-256 of the code; tries counts the wrong claims, and the grant is deleted at MAX_CLAIM_TRIES (limits.ts).
ALTER TABLE grants ADD COLUMN claim_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE grants ADD COLUMN tries INTEGER NOT NULL DEFAULT 0;
