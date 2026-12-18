const path = require('path');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { run, get, all, initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'minisocial-dev-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax'
    }
  })
);
app.use(express.static(path.join(__dirname, 'public')));

/**
 * Middleware that ensures a user is logged in.
 */
function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Please log in to perform this action.' });
  }
  next();
}

/**
 * Validate username rules and return an error message if invalid, or null if valid.
 */
function validateUsername(username) {
  if (typeof username !== 'string') return 'Username is required.';
  const trimmed = username.trim();
  if (trimmed.length < 3 || trimmed.length > 30) {
    return 'Username must be between 3 and 30 characters.';
  }
  if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) {
    return 'Username can only contain letters, numbers, and underscores.';
  }
  return null;
}

/**
 * Load posts with optional author, following-feed, and search filters.
 */
async function fetchPosts({ authorId = null, viewerId = null, followingOnly = false, searchQuery = '' } = {}) {
  const params = [viewerId || 0];
  const conditions = [];

  if (authorId !== null) {
    conditions.push('posts.user_id = ?');
    params.push(authorId);
  }

  if (followingOnly && viewerId) {
    conditions.push(
      '(posts.user_id = ? OR posts.user_id IN (SELECT following_id FROM followers WHERE follower_id = ?))'
    );
    params.push(viewerId, viewerId);
  }

  const trimmedQuery = typeof searchQuery === 'string' ? searchQuery.trim() : '';
  if (trimmedQuery) {
    conditions.push('(posts.content LIKE ? OR users.username LIKE ?)');
    const likePattern = `%${trimmedQuery}%`;
    params.push(likePattern, likePattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const posts = await all(
    `
    SELECT
      posts.id,
      posts.user_id,
      posts.content,
      posts.created_at,
      posts.updated_at,
      users.username,
      (SELECT COUNT(*) FROM likes WHERE likes.post_id = posts.id) AS like_count,
      (SELECT COUNT(*) FROM likes WHERE likes.post_id = posts.id AND likes.user_id = ?) AS user_liked
    FROM posts
    JOIN users ON users.id = posts.user_id
    ${whereClause}
    ORDER BY posts.created_at DESC, posts.id DESC
    `,
    params
  );

  if (posts.length === 0) return [];

  const postIds = posts.map((p) => p.id);
  const placeholders = postIds.map(() => '?').join(',');
  const comments = await all(
    `
    SELECT
      comments.id,
      comments.post_id,
      comments.user_id,
      comments.content,
      comments.created_at,
      users.username
    FROM comments
    JOIN users ON users.id = comments.user_id
    WHERE comments.post_id IN (${placeholders})
    ORDER BY comments.created_at ASC, comments.id ASC
    `,
    postIds
  );

  const commentsByPost = {};
  for (const comment of comments) {
    if (!commentsByPost[comment.post_id]) {
      commentsByPost[comment.post_id] = [];
    }
    commentsByPost[comment.post_id].push({
      ...comment,
      is_owner: viewerId ? comment.user_id === viewerId : false
    });
  }

  return posts.map((post) => ({
    ...post,
    user_liked: Boolean(post.user_liked),
    is_owner: viewerId ? post.user_id === viewerId : false,
    comments: commentsByPost[post.id] || []
  }));
}

// ---------------- AUTH ROUTES ----------------

app.post('/api/auth/register', async (req, res) => {
  const { username, password, bio = '' } = req.body || {};

  const usernameError = validateUsername(username);
  if (usernameError) {
    return res.status(400).json({ error: usernameError });
  }

  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  const cleanUsername = username.trim();
  const cleanBio = typeof bio === 'string' ? bio.trim() : '';
  if (cleanBio.length > 200) {
    return res.status(400).json({ error: 'Bio must be 200 characters or fewer.' });
  }

  const existing = await get('SELECT id FROM users WHERE username = ?', [cleanUsername]);
  if (existing) {
    return res.status(409).json({ error: 'That username is already taken.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const result = await run(
    'INSERT INTO users (username, password_hash, bio) VALUES (?, ?, ?)',
    [cleanUsername, passwordHash, cleanBio]
  );

  req.session.userId = result.lastID;
  res.status(201).json({
    user: { id: result.lastID, username: cleanUsername, bio: cleanBio }
  });
});

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body || {};

  if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const user = await get(
    'SELECT id, username, password_hash, bio FROM users WHERE username = ?',
    [username.trim()]
  );

  if (!user) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const matches = await bcrypt.compare(password, user.password_hash);
  if (!matches) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  req.session.userId = user.id;
  res.json({
    user: { id: user.id, username: user.username, bio: user.bio }
  });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Could not log out. Please try again.' });
    }
    res.clearCookie('connect.sid');
    res.json({ message: 'Logged out successfully.' });
  });
});

app.get('/api/auth/me', async (req, res) => {
  if (!req.session.userId) {
    return res.json({ user: null });
  }
  const user = await get('SELECT id, username, bio FROM users WHERE id = ?', [req.session.userId]);
  if (!user) {
    req.session.userId = null;
    return res.json({ user: null });
  }
  res.json({ user });
});

// ---------------- USER & FOLLOW ROUTES ----------------

app.get('/api/users', async (req, res) => {
  const viewerId = req.session.userId || 0;
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const params = [viewerId];
  let whereClause = '';

  if (search) {
    whereClause = 'WHERE users.username LIKE ? OR users.bio LIKE ?';
    const likePattern = `%${search}%`;
    params.push(likePattern, likePattern);
  }

  const users = await all(
    `
    SELECT
      users.id,
      users.username,
      users.bio,
      (SELECT COUNT(*) FROM followers WHERE followers.following_id = users.id) AS followers_count,
      (SELECT COUNT(*) FROM followers WHERE followers.follower_id = ? AND followers.following_id = users.id) AS is_following
    FROM users
    ${whereClause}
    ORDER BY users.username ASC
    `,
    params
  );

  res.json({
    users: users.map((u) => ({
      ...u,
      is_following: Boolean(u.is_following)
    }))
  });
});

app.put('/api/users/me', requireAuth, async (req, res) => {
  const { username, bio = '' } = req.body || {};

  const usernameError = validateUsername(username);
  if (usernameError) {
    return res.status(400).json({ error: usernameError });
  }

  const cleanUsername = username.trim();
  const cleanBio = typeof bio === 'string' ? bio.trim() : '';
  if (cleanBio.length > 200) {
    return res.status(400).json({ error: 'Bio must be 200 characters or fewer.' });
  }

  const conflict = await get(
    'SELECT id FROM users WHERE username = ? AND id != ?',
    [cleanUsername, req.session.userId]
  );
  if (conflict) {
    return res.status(409).json({ error: 'That username is already taken.' });
  }

  await run('UPDATE users SET username = ?, bio = ? WHERE id = ?', [
    cleanUsername,
    cleanBio,
    req.session.userId
  ]);

  res.json({
    user: { id: req.session.userId, username: cleanUsername, bio: cleanBio }
  });
});

app.get('/api/users/:id', async (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }

  const user = await get(
    'SELECT id, username, bio, created_at FROM users WHERE id = ?',
    [userId]
  );
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const viewerId = req.session.userId || null;
  const followerRow = await get(
    'SELECT COUNT(*) AS count FROM followers WHERE following_id = ?',
    [userId]
  );
  const followingRow = await get(
    'SELECT COUNT(*) AS count FROM followers WHERE follower_id = ?',
    [userId]
  );

  let isFollowing = false;
  if (viewerId && viewerId !== userId) {
    const rel = await get(
      'SELECT id FROM followers WHERE follower_id = ? AND following_id = ?',
      [viewerId, userId]
    );
    isFollowing = Boolean(rel);
  }

  const posts = await fetchPosts({ authorId: userId, viewerId });

  const followersList = await all(
    `
    SELECT users.id, users.username, users.bio
    FROM followers
    JOIN users ON users.id = followers.follower_id
    WHERE followers.following_id = ?
    ORDER BY users.username ASC
    `,
    [userId]
  );

  const followingList = await all(
    `
    SELECT users.id, users.username, users.bio
    FROM followers
    JOIN users ON users.id = followers.following_id
    WHERE followers.follower_id = ?
    ORDER BY users.username ASC
    `,
    [userId]
  );

  res.json({
    profile: {
      ...user,
      posts_count: posts.length,
      followers_count: followerRow.count,
      following_count: followingRow.count,
      is_following: isFollowing,
      is_own_profile: viewerId === userId
    },
    posts,
    followers: followersList,
    following: followingList
  });
});

app.post('/api/users/:id/follow', requireAuth, async (req, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }

  if (targetId === req.session.userId) {
    return res.status(400).json({ error: 'You cannot follow yourself.' });
  }

  const targetUser = await get('SELECT id FROM users WHERE id = ?', [targetId]);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const existing = await get(
    'SELECT id FROM followers WHERE follower_id = ? AND following_id = ?',
    [req.session.userId, targetId]
  );

  let following;
  if (existing) {
    await run('DELETE FROM followers WHERE id = ?', [existing.id]);
    following = false;
  } else {
    await run('INSERT INTO followers (follower_id, following_id) VALUES (?, ?)', [
      req.session.userId,
      targetId
    ]);
    following = true;
  }

  const followerRow = await get(
    'SELECT COUNT(*) AS count FROM followers WHERE following_id = ?',
    [targetId]
  );
  const followingRow = await get(
    'SELECT COUNT(*) AS count FROM followers WHERE follower_id = ?',
    [targetId]
  );

  res.json({
    following,
    followers_count: followerRow.count,
    following_count: followingRow.count
  });
});

// ---------------- POST, LIKE & COMMENT ROUTES ----------------

app.get('/api/posts', async (req, res) => {
  const viewerId = req.session.userId || null;
  const followingOnly = req.query.feed === 'following';
  const searchQuery = typeof req.query.q === 'string' ? req.query.q : '';

  if (followingOnly && !viewerId) {
    return res.status(401).json({ error: 'Please log in to view your Following feed.' });
  }

  const posts = await fetchPosts({ viewerId, followingOnly, searchQuery });
  res.json({ posts });
});

app.post('/api/posts', requireAuth, async (req, res) => {
  const { content } = req.body || {};
  const cleanContent = typeof content === 'string' ? content.trim() : '';

  if (!cleanContent) {
    return res.status(400).json({ error: 'Post content cannot be empty.' });
  }
  if (cleanContent.length > 500) {
    return res.status(400).json({ error: 'Post content must be 500 characters or fewer.' });
  }

  const result = await run('INSERT INTO posts (user_id, content) VALUES (?, ?)', [
    req.session.userId,
    cleanContent
  ]);

  const user = await get('SELECT username FROM users WHERE id = ?', [req.session.userId]);
  const created = await get('SELECT id, user_id, content, created_at, updated_at FROM posts WHERE id = ?', [
    result.lastID
  ]);

  res.status(201).json({
    post: {
      ...created,
      username: user.username,
      like_count: 0,
      user_liked: false,
      is_owner: true,
      comments: []
    }
  });
});

app.put('/api/posts/:id', requireAuth, async (req, res) => {
  const postId = Number(req.params.id);
  if (!Number.isInteger(postId) || postId <= 0) {
    return res.status(400).json({ error: 'Invalid post ID.' });
  }

  const post = await get('SELECT id, user_id FROM posts WHERE id = ?', [postId]);
  if (!post) {
    return res.status(404).json({ error: 'Post not found.' });
  }

  if (post.user_id !== req.session.userId) {
    return res.status(403).json({ error: 'You can only edit your own posts.' });
  }

  const { content } = req.body || {};
  const cleanContent = typeof content === 'string' ? content.trim() : '';
  if (!cleanContent) {
    return res.status(400).json({ error: 'Post content cannot be empty.' });
  }
  if (cleanContent.length > 500) {
    return res.status(400).json({ error: 'Post content must be 500 characters or fewer.' });
  }

  await run('UPDATE posts SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
    cleanContent,
    postId
  ]);

  const updated = await get(
    'SELECT id, user_id, content, created_at, updated_at FROM posts WHERE id = ?',
    [postId]
  );

  res.json({ post: updated });
});

app.delete('/api/posts/:id', requireAuth, async (req, res) => {
  const postId = Number(req.params.id);
  if (!Number.isInteger(postId) || postId <= 0) {
    return res.status(400).json({ error: 'Invalid post ID.' });
  }

  const post = await get('SELECT id, user_id FROM posts WHERE id = ?', [postId]);
  if (!post) {
    return res.status(404).json({ error: 'Post not found.' });
  }

  if (post.user_id !== req.session.userId) {
    return res.status(403).json({ error: 'You can only delete your own posts.' });
  }

  await run('DELETE FROM posts WHERE id = ?', [postId]);
  res.json({ message: 'Post deleted.' });
});

app.post('/api/posts/:id/like', requireAuth, async (req, res) => {
  const postId = Number(req.params.id);
  if (!Number.isInteger(postId) || postId <= 0) {
    return res.status(400).json({ error: 'Invalid post ID.' });
  }

  const post = await get('SELECT id FROM posts WHERE id = ?', [postId]);
  if (!post) {
    return res.status(404).json({ error: 'Post not found.' });
  }

  const existing = await get(
    'SELECT id FROM likes WHERE post_id = ? AND user_id = ?',
    [postId, req.session.userId]
  );

  let liked;
  if (existing) {
    await run('DELETE FROM likes WHERE id = ?', [existing.id]);
    liked = false;
  } else {
    await run('INSERT INTO likes (post_id, user_id) VALUES (?, ?)', [
      postId,
      req.session.userId
    ]);
    liked = true;
  }

  const countRow = await get('SELECT COUNT(*) AS count FROM likes WHERE post_id = ?', [postId]);
  res.json({ liked, like_count: countRow.count });
});

app.post('/api/posts/:id/comments', requireAuth, async (req, res) => {
  const postId = Number(req.params.id);
  if (!Number.isInteger(postId) || postId <= 0) {
    return res.status(400).json({ error: 'Invalid post ID.' });
  }

  const post = await get('SELECT id FROM posts WHERE id = ?', [postId]);
  if (!post) {
    return res.status(404).json({ error: 'Post not found.' });
  }

  const { content } = req.body || {};
  const cleanContent = typeof content === 'string' ? content.trim() : '';
  if (!cleanContent) {
    return res.status(400).json({ error: 'Comment cannot be empty.' });
  }
  if (cleanContent.length > 300) {
    return res.status(400).json({ error: 'Comment must be 300 characters or fewer.' });
  }

  const result = await run(
    'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
    [postId, req.session.userId, cleanContent]
  );

  const comment = await get(
    `
    SELECT comments.id, comments.post_id, comments.user_id, comments.content, comments.created_at, users.username
    FROM comments
    JOIN users ON users.id = comments.user_id
    WHERE comments.id = ?
    `,
    [result.lastID]
  );

  res.status(201).json({
    comment: {
      ...comment,
      is_owner: true
    }
  });
});

app.delete('/api/comments/:id', requireAuth, async (req, res) => {
  const commentId = Number(req.params.id);
  if (!Number.isInteger(commentId) || commentId <= 0) {
    return res.status(400).json({ error: 'Invalid comment ID.' });
  }

  const comment = await get('SELECT id, user_id FROM comments WHERE id = ?', [commentId]);
  if (!comment) {
    return res.status(404).json({ error: 'Comment not found.' });
  }

  if (comment.user_id !== req.session.userId) {
    return res.status(403).json({ error: 'You can only delete your own comments.' });
  }

  await run('DELETE FROM comments WHERE id = ?', [commentId]);
  res.json({ message: 'Comment deleted.' });
});

// Fallback for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

if (require.main === module) {
  initDb()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`MiniSocial running at http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to initialize database:', err);
      process.exit(1);
    });
}

module.exports = { app, initDb };
