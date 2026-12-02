-- Adds three apps to the Work page's Apps list. Anything already saved in the Apps editor is kept:
-- each app is only appended if no saved entry links to the same URL.
INSERT INTO "pages" ("slug", "content", "updated_at")
VALUES ('apps', '{
  "tagline": "Other things I''ve made.",
  "intro": "",
  "apps": [
    {"name": "Cozy Canvas", "url": "https://cozy-canvas.netlify.app/", "description": "A cozy studio for drawing pixel art from your own reference photos, from 8×8 icons to 64×64 sprites, with frame-by-frame animation."},
    {"name": "The Filter Feed", "url": "https://thefilterfeed.netlify.app/", "description": "A pixel-art community aquarium you can feed, plus field notes from a home fishkeeping log."},
    {"name": "Template Studio", "url": "https://live-template-generator.netlify.app/", "description": "Make your own scene: action-poster graphics for livestreams, workshops and video."}
  ]
}'::jsonb, now())
ON CONFLICT ("slug") DO UPDATE SET
  "content" = jsonb_set(
    "pages"."content",
    '{apps}',
    CASE WHEN jsonb_typeof("pages"."content"->'apps') = 'array' THEN "pages"."content"->'apps' ELSE '[]'::jsonb END
      || COALESCE((
        SELECT jsonb_agg(n.app ORDER BY n.ord)
        FROM jsonb_array_elements(EXCLUDED."content"->'apps') WITH ORDINALITY AS n(app, ord)
        WHERE NOT EXISTS (
          SELECT 1
          FROM jsonb_array_elements(CASE WHEN jsonb_typeof("pages"."content"->'apps') = 'array' THEN "pages"."content"->'apps' ELSE '[]'::jsonb END) AS o(app)
          WHERE rtrim(lower(o.app->>'url'), '/') = rtrim(lower(n.app->>'url'), '/')
        )
      ), '[]'::jsonb),
    true
  ),
  "updated_at" = now();
