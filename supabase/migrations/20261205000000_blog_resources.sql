-- Articles: "Supporting resources" (downloads and links shown under the article), managed in Admin > Articles.
-- Purely additive and safe to run more than once: articles without resources simply show no block.
alter table public.blogs
  add column if not exists resources jsonb not null default '[]'::jsonb;   -- [{"title": "...", "url": "https://...", "description": "..."}, ...]
