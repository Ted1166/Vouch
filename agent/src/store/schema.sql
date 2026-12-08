CREATE TABLE IF NOT EXISTS vendors (
  slug TEXT PRIMARY KEY,
  vendor_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  aliases TEXT NOT NULL DEFAULT '[]',
  domains TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_hash TEXT NOT NULL UNIQUE,
  filename TEXT NOT NULL,
  sender TEXT,
  document_text TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  status TEXT NOT NULL,
  vendor_slug TEXT,
  vendor_id TEXT,
  vendor_name TEXT,
  invoice_number TEXT,
  amount_text TEXT,
  amount_units TEXT,
  currency TEXT,
  claimed_payee TEXT,
  due_date TEXT,
  extraction TEXT,
  findings TEXT NOT NULL DEFAULT '[]',
  verdict INTEGER,
  hold_reason INTEGER,
  planned_action TEXT,
  planned_status TEXT,
  explanation TEXT,
  tx_hash TEXT,
  error TEXT
);

CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices (status);
CREATE INDEX IF NOT EXISTS idx_invoices_vendor ON invoices (vendor_slug, status);

CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL REFERENCES invoices (id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  status TEXT NOT NULL,
  decision TEXT,
  decided_by TEXT,
  decided_at INTEGER,
  message TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts (status, expires_at);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_events_invoice ON events (invoice_id);
