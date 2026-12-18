# MiniSocial

A small, beginner-friendly mini social media website built for a college internship project. Users can register, log in, edit their profile, publish text posts, comment, like/unlike posts, and follow/unfollow other users.

## Features

- **Home Feed**: Clean blue-and-white interface with sticky navigation, initials avatars, **All Posts** / **Following** feed tabs, and keyword search for posts and people.
- **User Accounts & Profiles**: Register and log in with hashed passwords (`bcryptjs`), view any user's profile (with Posts, Followers, and Following tabs), and edit your own username and bio.
- **Posts**: Create text posts with a live character counter, edit your own posts, and delete your own posts.
- **Comments**: Add comments to posts, view comments below each post, and delete your own comments.
- **Likes**: Like and unlike posts with live total like counts.
- **Follow System**: Follow and unfollow other users with followers and following counts.
- **Access Control**: Users can only edit their own profile and delete their own posts.

## Technologies Used

- **Frontend**: HTML, CSS, Vanilla JavaScript
- **Backend**: Node.js, Express.js, `express-session`, `bcryptjs`
- **Database**: SQLite (`sqlite3`)

## Project Structure

```text
minisocial/
├── .gitignore
├── README.md
├── package.json
├── db.js
├── server.js
└── public/
    ├── index.html
    ├── login.html
    ├── profile.html
    ├── style.css
    └── app.js
```

## Prerequisites

- [Node.js](https://nodejs.org/) (v18 or newer recommended)
- npm (included with Node.js)

## Installation & Running Locally

1. **Clone the repository** (or download the folder):
   ```bash
   git clone <your-repo-url>
   cd minisocial
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the server**:
   ```bash
   npm start
   ```

4. **Open in your browser**:
   Visit [http://localhost:3000](http://localhost:3000).

   The SQLite database file (`minisocial.db`) is created automatically on first run.

## Running in VS Code

1. Open **VS Code** and select **File > Open Folder...**, then choose the `minisocial` folder.
2. Open the integrated terminal in VS Code (**Terminal > New Terminal** or `` Ctrl+` ``).
3. Run `npm install` (only needed the first time).
4. Run `npm start`.
5. Hold `Ctrl` and click `http://localhost:3000` in the terminal to open the app in your browser.

## REST API Endpoints

- `POST /api/auth/register` — Create a new user account
- `POST /api/auth/login` — Log in with username and password
- `POST /api/auth/logout` — Log out
- `GET /api/auth/me` — Get current logged-in user
- `GET /api/users` — List all users
- `GET /api/users/:id` — Get a user's profile and posts
- `PUT /api/users/me` — Edit logged-in user's profile
- `POST /api/users/:id/follow` — Follow or unfollow a user
- `GET /api/posts` — Get posts (supports `?feed=following` and `?q=search`)
- `POST /api/posts` — Create a new post
- `PUT /api/posts/:id` — Edit your own post
- `DELETE /api/posts/:id` — Delete your own post
- `POST /api/posts/:id/like` — Like or unlike a post
- `POST /api/posts/:id/comments` — Comment on a post
- `DELETE /api/comments/:id` — Delete your own comment
