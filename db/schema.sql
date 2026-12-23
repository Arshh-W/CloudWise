CREATE TABLE IF NOT EXISTS scenarios (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  input_json JSONB NOT NULL,
  result_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS scenarios_created_at_idx ON scenarios (created_at DESC);
