-- ============================================================================
-- socAil — Migration 003: product rename (formerly "Post.")
-- Idempotent: safe to run any number of times.
-- ============================================================================
UPDATE users    SET email = 'admin@socail.io' WHERE email = 'admin@post.io'
  AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'admin@socail.io');
UPDATE creators SET bio = REPLACE(bio, 'Post.', 'socAil') WHERE bio LIKE '%Post.%';
