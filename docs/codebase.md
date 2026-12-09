# Codebase
# Frontend
### `index.html`

Defines the browser entry HTML for the Vite app. It sets the page metadata and favicon, provides the `#app` mount element, and loads `src/main.ts` as the frontend module.

## src
### `main.ts`

Starts the frontend app. It loads the global styles, finds the `#app` mount element, listens for hash changes, and delegates rendering to the landing, route, or admin page module.

### `navigation.ts`

Contains the hash-based route helpers used to decide which page should render.

### `state.ts`

Stores shared frontend state for route loading, selected routes, GPS/testing locations, checkpoint progress, active Leaflet map objects, and the admin login/route overview state.

### `types.ts`

Defines shared TypeScript types for coordinates, routes, admin route summaries, admin users, checkpoints, checkpoint content blocks, and OpenRouteService responses.

### `utils.ts`

Contains small shared helpers for HTML escaping, safe media URL handling, and distance calculation.

### `api/routes.ts`

Contains frontend API calls for loading published routes, loading a route by slug, and requesting walking-route geometry from the backend.

### `api/admin.ts`

Contains frontend API calls for checking the current admin session, logging in, logging out, loading the admin-only route overview, loading a full route for editing, and creating, updating, or deleting routes.

### `checkpointContent.ts`

Renders checkpoint text and media blocks into the checkpoint sheet, including basic URL validation for media and markdown-style links.

### `map.ts`

Sets up the Leaflet map, markers, testing-mode map interactions, walking-route lines, and route status updates.

### `pages/landingPage.ts`

Renders the landing page, loads the published route list, handles route selection, and starts the selected route.

### `pages/routePage.ts`

Renders the route experience page, loads route data, manages checkpoint progression, handles GPS/testing controls, and updates location-dependent UI.

### `pages/adminPage.ts`

Renders the hidden admin page at `#admin`. It shows the login form when no admin session exists and shows the route management screen after login. The route overview lists all database routes. Creating or editing a route opens a dedicated editor for route details, checkpoint order/details, and ordered checkpoint content blocks. Editors manage the route name, while the backend generates the slug automatically. Media content blocks use file uploads instead of manual URL entry.

### `style.css`

Provides the global and responsive styling for the frontend. It styles the landing page, admin page, route map view, route controls, testing panel, checkpoint sheet, buttons, form controls, custom Leaflet markers, and checkpoint media.

# Backend Server
### `index.js`

Starts the backend API. It exposes a health check, admin login/session endpoints, admin-only route management endpoints, public route endpoints, and the walking-route proxy to OpenRouteService using the configured API key. Admin route saves accept the full route editor payload and persist route details, checkpoint order/details, and checkpoint content blocks in one transaction.

### `auth.js`

Handles admin authentication. It verifies the salted `scrypt` password hash stored in PostgreSQL and manages the signed `httpOnly` admin session cookie.

### `mediaFiles.js`

Handles admin-uploaded media files. It validates image, audio, and video uploads, writes them to the configured upload directory, exposes them under `/media/checkpoints/uploads/...`, and deletes managed files when they are no longer referenced by saved checkpoint content.

## Database
### `schema.sql`

Defines the database schema for the project. It creates the admin user, route, checkpoint, route ordering, and checkpoint content tables, and adds triggers that keep `updated_at` timestamps current. The `admin_users` table has a unique index that allows only one admin account by default.

### `seeds/`

Contains SQL files that load route data into the database after a database reset.

### `client.js`

Creates and reuses the PostgreSQL connection pool. It reads `DATABASE_URL` and optional `DATABASE_SSL` from the environment, exposes a simple `query` helper, and lets the backend check whether the database is configured.

### `init.js`

Initializes the database by running `schema.sql`. This is a simple setup script for the project's fixed schema, not a migration system for ongoing schema changes.

### `routes.js`

Contains route queries used by the API. It fetches the public list of published routes, the admin list of all routes, full admin route records, one published route by slug with its ordered checkpoints and checkpoint content blocks, and admin-only helpers for saving or deleting routes. Full route saves also detect removed managed media files and delete them after a successful transaction when no saved content block still references them.

### `seed.js`

Runs all seed SQL files in filename order. Each seed file is applied in a transaction, which makes it useful for loading or refreshing the route content after the schema exists.

### `createAdminUser.js`

Interactive local script used by `npm run admin:create`. It prompts for the admin username and password, validates them, hashes the password with `scrypt`, and inserts the single admin account into `admin_users`.
