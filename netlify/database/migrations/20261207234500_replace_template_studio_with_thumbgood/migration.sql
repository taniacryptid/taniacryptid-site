-- Replaces the Template Studio (live-template-generator) entry in the saved Apps list with thumbgood,
-- keeping its position. If thumbgood is already listed, the old entry is simply removed.
UPDATE "pages"
SET "content" = jsonb_set(
      "content",
      '{apps}',
      (
        SELECT COALESCE(jsonb_agg(
          CASE
            WHEN rtrim(lower(o.app->>'url'), '/') = 'https://live-template-generator.netlify.app'
              THEN jsonb_build_object(
                'name', 'thumbgood',
                'url', 'https://thumbgood.netlify.app/',
                'description', 'Make on-brand graphics for livestreams, workshops, podcasts and videos. Set up your brand once, then make every size at once.',
                'image', '/img/thumbgood.jpg'
              )
            ELSE o.app
          END
          ORDER BY o.ord
        ), '[]'::jsonb)
        FROM jsonb_array_elements("content"->'apps') WITH ORDINALITY AS o(app, ord)
        WHERE NOT (
          rtrim(lower(o.app->>'url'), '/') = 'https://live-template-generator.netlify.app'
          AND EXISTS (
            SELECT 1 FROM jsonb_array_elements("content"->'apps') AS t(app)
            WHERE rtrim(lower(t.app->>'url'), '/') = 'https://thumbgood.netlify.app'
          )
        )
      )
    ),
    "updated_at" = now()
WHERE "slug" = 'apps' AND jsonb_typeof("content"->'apps') = 'array';
