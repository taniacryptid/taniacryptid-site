-- My story now opens on the chapter select. The page's existing photo, bio and "What I do" list
-- become chapter 1, followed by four starter chapters to rewrite in the editor.
-- Only runs if chapters were never saved, and leaves every other field as it is.
UPDATE "pages"
SET "content" = "content" || jsonb_build_object('chapters', jsonb_build_array(
    jsonb_build_object(
      'title', 'Hi, I''m Tania', 'sub', 'Where it starts', 'icon', 'star', 'shell', 'gray',
      'text', concat_ws(E'\n\n',
        '![Photo of taniacryptid](' || CASE
          WHEN coalesce("content"->>'photo', '') = '' THEN '/img/about.jpg'
          WHEN position('/' in "content"->>'photo') > 0 THEN "content"->>'photo'
          ELSE '/img/card/' || ("content"->>'photo') END || ')',
        nullif("content"->>'bio', ''),
        CASE WHEN jsonb_array_length(coalesce("content"->'directives', '[]'::jsonb)) > 0 THEN
          E'### What I do\n\n' || (
            SELECT string_agg(
              '- ' || CASE WHEN coalesce(d->>'title', '') <> '' THEN '**' || (d->>'title') || '** ' ELSE '' END || coalesce(d->>'body', ''),
              E'\n' ORDER BY ord)
            FROM jsonb_array_elements("content"->'directives') WITH ORDINALITY AS t(d, ord))
        END)
    ),
    jsonb_build_object('title', 'Creature features', 'sub', 'Late-night viewing', 'icon', 'skull', 'shell', 'black',
      'text', 'Rubber suits, practical effects and monsters with feelings. Rewatching old movies is my favorite way to end a day.'),
    jsonb_build_object('title', 'Shrimp is bugs', 'sub', 'The tank', 'icon', 'heart', 'shell', 'orange',
      'text', 'I keep shrimp. They''re tiny, busy and much more dramatic than you''d think.'),
    jsonb_build_object('title', 'Cozy games', 'sub', 'Save point', 'icon', 'cat', 'shell', 'green',
      'text', 'Farming, decorating, wandering around. The games I come back to are the ones that feel like a warm room.'),
    jsonb_build_object('title', 'A good robot', 'sub', 'Comics and sequels', 'icon', 'bolt', 'shell', 'blue',
      'text', '80s action sequels, comics and anything with a good robot in it. Bonus points if the robot learns something.')
  )), "updated_at" = now()
WHERE "slug" = 'about' AND NOT ("content" ? 'chapters');
