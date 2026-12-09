# Walking Experience Platform

This project is a Vite frontend with an Express backend and a PostgreSQL database.

## Getting Started

Install dependencies:

```bash
npm ci
```

Create a `.env` file based on `.env.example`, then run the database setup:

```bash
npm run db:setup
```

Create the single admin login:

```bash
npm run admin:create
```

Start the backend:

```bash
npm run dev:backend
```

Start the frontend dev server:

```bash
npm run dev
```

## Common Commands

```bash
npm run dev
npm run dev:backend
npm run build
npm run db:setup
npm run admin:create
```

## Environment Variables

See `.env.example` for the required environment variables.

`ADMIN_SESSION_SECRET` must be a long random value used to sign admin session cookies. You can generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## Admin Page

The admin page is available directly at:

```text
/#admin
```

It is not linked from the public landing page. After login, the admin sees all routes in the database, including unpublished draft routes. The admin can create, edit, and delete routes. Editing opens a dedicated route editor for the route name, description, published status, checkpoints, and checkpoint content blocks. Route slugs are generated automatically from the route name.

Checkpoint content is managed as ordered blocks. Supported block types are text, image, audio, and video. Media blocks use an upload control; the backend stores uploaded files and links the generated media path automatically.

By default, uploaded media is stored in `public/media/checkpoints/uploads/` and linked as `/media/checkpoints/uploads/...`. Set `MEDIA_UPLOAD_DIR` in production if uploads should be written to a different server directory.

Deleting a content block removes its uploaded media file when that file is no longer used by saved checkpoint content. Deleting a route removes the route and its route-checkpoint ordering links. Checkpoint records and media are only removed if they are no longer linked to any route.

Admin credentials are created with `npm run admin:create`. The password is stored as a salted `scrypt` hash in PostgreSQL. By default, the database and creation script allow only one admin account.

## Testing controls

Testing controls are hidden by default, including when running `npm run dev`.
Open the site with `?testing=true` to reveal the route page's Testing mode checkbox:

- Local: `http://localhost:5173/?testing=true`
- Deployed: `https://walking-experience-platform.duckdns.org/?testing=true`
- Direct route: `http://localhost:5173/?testing=true#route/church-route`

Check the checkbox to simulate GPS by clicking or dragging on the map.
The query flag stays present during hash navigation. It is not stored between visits;
opening the normal URL hides the controls again. No environment variable or separate
build is needed, and `VITE_ENABLE_TESTING_MODE` is no longer used.

## Documentation

- [Deployment](docs/deployment.md)
- [Database code](docs/codebase.md)
- [Vite in this project](docs/vite.md)
