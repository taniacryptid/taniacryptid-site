-- My story page cleanup: new heading, no tagline, fact sheet or notes, and a new sign-off line.
-- Only touches the saved document; everything else in it (bio, photo, directives) is kept.
UPDATE "pages"
SET "content" = "content" || jsonb_build_object(
    'heading', 'My story',
    'tagline', '',
    'specs', '[]'::jsonb,
    'log', '[]'::jsonb,
    'signoff', 'You can follow me on socials to keep up with me. You can also reach out and say hello.'
  ), "updated_at" = now()
WHERE "slug" = 'about';
