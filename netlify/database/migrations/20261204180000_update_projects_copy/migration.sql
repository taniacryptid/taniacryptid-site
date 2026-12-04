-- New wording for the Projects page: the Apps tagline, and the Personal works intro (its tagline is dropped).
-- Only touches documents that have already been saved; unsaved pages pick the new text up from the defaults.
UPDATE "pages"
SET "content" = jsonb_set("content", '{tagline}', to_jsonb('I love tinkering with the latest tools and sharing workflows I''ve learned from them. Below are some of my featured apps you can check out now.'::text), true), "updated_at" = now()
WHERE "slug" = 'apps';

UPDATE "pages"
SET "content" = jsonb_set(jsonb_set("content", '{tagline}', '""'::jsonb, true), '{intro}', to_jsonb('These days I''m on air at **Netlify**, hosting workshops and creating content to show what''s possible on the AI app platform.'::text), true), "updated_at" = now()
WHERE "slug" = 'livestreams';
