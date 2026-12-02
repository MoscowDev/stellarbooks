CREATE UNIQUE INDEX IF NOT EXISTS idx_journal_entry_book_posting_key
    ON journal_entry (book_id, posting_key);

ALTER TABLE journal_entry DROP CONSTRAINT IF EXISTS journal_entry_posting_key_key;
