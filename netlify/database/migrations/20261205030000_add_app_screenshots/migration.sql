-- Adds each app's Netlify project screenshot as its gallery image. Apps are matched by URL, and an
-- app that already has an image set in the editor keeps it.
UPDATE "pages"
SET "content" = jsonb_set(
      "content",
      '{apps}',
      (
        SELECT COALESCE(jsonb_agg(
          CASE
            WHEN COALESCE(o.app->>'image', '') = '' AND s.image IS NOT NULL
              THEN o.app || jsonb_build_object('image', s.image)
            ELSE o.app
          END
          ORDER BY o.ord
        ), '[]'::jsonb)
        FROM jsonb_array_elements("content"->'apps') WITH ORDINALITY AS o(app, ord)
        LEFT JOIN (VALUES
          ('https://cozy-canvas.netlify.app', 'https://d33wubrfki0l68.cloudfront.net/6b11b39637aeb44db442b5bf/screenshot_2026-12-03-18-23-37-0000_vczu9kxt1sjuuasf7ff3gdnsa.webp'),
          ('https://thefilterfeed.netlify.app', 'https://d33wubrfki0l68.cloudfront.net/6ac03ac23d3ab20008b6c4ad/screenshot_2026-10-02-23-14-34-0000.webp'),
          ('https://live-template-generator.netlify.app', 'https://d33wubrfki0l68.cloudfront.net/6affa827e50b41180e098950/screenshot_2026-11-20-01-54-14-0000.webp')
        ) AS s(url, image) ON rtrim(lower(o.app->>'url'), '/') = s.url
      )
    ),
    "updated_at" = now()
WHERE "slug" = 'apps' AND jsonb_typeof("content"->'apps') = 'array';
