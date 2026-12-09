# Walking Experience CTF

Run the website on a Linux VM with Docker and the Docker Compose plugin installed. The VM needs internet access to build the images; participants need access to the VM's web port.

## Start the challenge

From the project directory on the VM:

```bash
cp .env.example .env
sed -i "s|^ADMIN_SESSION_SECRET=.*|ADMIN_SESSION_SECRET=$(openssl rand -hex 32)|" .env
docker compose up -d --build
```

This creates the database and loads the initial routes automatically. Open `http://VM-IP:8080` in a browser. Allow TCP port 8080 through the VM firewall if needed. The first build may take a few minutes.

To create the optional admin account, run the following and enter a username and password when prompted:

```bash
docker compose exec app npm run admin:create
```

The admin page is at `http://VM-IP:8080/#admin`. There is no default admin account. Store its credentials and `.env` securely.

## Optional settings

Edit `.env` before starting, or run `docker compose up -d` after changing it:

- `WEB_PORT`: VM port for the website (default `8080`).
- `ORS_API_KEY`: optional OpenRouteService key. Without a working key, the visitor map shows a straight line to the next checkpoint; the admin route preview cannot calculate walking distances.
- `SESSION_COOKIE_SECURE`: defaults to `false` for HTTP. Set it to `true` when the site is served over HTTPS. HTTPS requires a separately configured reverse proxy or other TLS termination; Compose itself serves HTTP.

Map backgrounds load from OpenStreetMap in visitors' browsers, so they require internet access. With no internet, map tiles will not appear.

## Manage the challenge

```bash
docker compose ps              # Check services
docker compose logs -f         # View logs; Ctrl+C stops viewing
docker compose down            # Stop; preserve database and uploads
docker compose up -d           # Start again
```

To reset the challenge to its initial data, run:

```bash
docker compose down -v
docker compose up -d
```

**Reset permanently deletes the database, admin account, and uploaded files.** Create the admin account again if needed. Ordinary stops and restarts preserve these files and data.

If startup fails, check `docker compose logs` and confirm Docker is running, `.env` contains a nonempty `ADMIN_SESSION_SECRET`, and the chosen web port is available. The database is initialized only on first setup; rebuilding does not overwrite existing challenge data.
