-- Add parent_id for nested channels (threads) and description
ALTER TABLE conversations 
ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS description TEXT;
