ALTER TABLE book ADD COLUMN IF NOT EXISTS system_accounts JSONB;
ALTER TABLE ledger_account ADD COLUMN IF NOT EXISTS description TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS registered_book_name ON book(network,name)
    WHERE system_accounts IS NOT NULL;
