-- Supabase PostgreSQL Schema for Credit Card Fraud Detection
-- Run this SQL once inside your Supabase Dashboard -> SQL Editor.

-- 1. Create the transactions table to store prediction history
CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_amount DOUBLE PRECISION NOT NULL CHECK (transaction_amount >= 0),
    prediction SMALLINT NOT NULL CHECK (prediction IN (0, 1)),
    fraud_probability DOUBLE PRECISION NOT NULL CHECK (fraud_probability >= 0.0 AND fraud_probability <= 1.0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Index created_at descending for fast recent-history & analytics queries
CREATE INDEX IF NOT EXISTS idx_transactions_created_at
    ON public.transactions (created_at DESC);

-- 3. Enable Row Level Security (RLS)
-- Keeping RLS enabled without public policies blocks direct browser/anon access
-- while our FastAPI backend (using the server-side secret/service_role key)
-- reads and writes safely from the server.
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- 4. Grant table access to Supabase's server-side service_role
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.transactions TO service_role;
