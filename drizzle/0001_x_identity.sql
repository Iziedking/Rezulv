ALTER TABLE users
  ADD COLUMN IF NOT EXISTS x_id      text,
  ADD COLUMN IF NOT EXISTS x_handle  text,
  ADD COLUMN IF NOT EXISTS x_name    text,
  ADD COLUMN IF NOT EXISTS x_avatar  text;

CREATE UNIQUE INDEX IF NOT EXISTS users_x_id_idx ON users (x_id) WHERE x_id IS NOT NULL;
