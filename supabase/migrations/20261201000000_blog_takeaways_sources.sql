-- Articles: the fields the Q&A, glossary and video pages already have, so every content type can be scored and
-- shown the same way: key takeaways, sources, entity links, related search phrases and a "last reviewed" date.
-- Purely additive and safe to run more than once: articles without them simply show no block.
-- (The live database already has these columns; this file makes a fresh or staging database match it.)
alter table public.blogs
  add column if not exists key_takeaways jsonb not null default '[]'::jsonb,        -- ["short factual point", ...]
  add column if not exists sources jsonb not null default '[]'::jsonb,              -- [{"title": "...", "url": "https://..."}, ...]
  add column if not exists same_as jsonb not null default '[]'::jsonb,              -- ["https://en.wikipedia.org/wiki/...", ...]
  add column if not exists secondary_keywords jsonb not null default '[]'::jsonb,   -- ["related search phrase", ...]
  add column if not exists last_reviewed date,                                      -- when the named expert last checked the article
  add column if not exists updated_at timestamptz default timezone('utc'::text, now());
