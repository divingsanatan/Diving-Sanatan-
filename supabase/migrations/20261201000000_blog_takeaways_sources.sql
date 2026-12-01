-- Articles: "Key takeaways" and "Sources and further reading", the same fields the Q&A, glossary and video pages have.
-- Purely additive and safe to run more than once: articles without them simply show no block.
-- (The live database already has these columns; this file makes a fresh or staging database match it.)
alter table public.blogs
  add column if not exists key_takeaways jsonb not null default '[]'::jsonb,   -- ["short factual point", ...]
  add column if not exists sources jsonb not null default '[]'::jsonb,         -- [{"title": "...", "url": "https://..."}, ...]
  add column if not exists updated_at timestamptz default timezone('utc'::text, now());
