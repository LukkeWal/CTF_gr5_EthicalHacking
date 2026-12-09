# Walking Experience CTF: SQL Injection CTF

Run the website on a Linux VM with Docker and the Docker Compose plugin installed. The VM needs internet access to build the images; participants need access to the VM's web port.

## Start the challenge

From the project directory on the VM:

```bash
cp .env.example .env
sed -i "s|^ADMIN_SESSION_SECRET=.*|ADMIN_SESSION_SECRET=ARANDOMSTRING12345|" .env
docker compose up -d --build
```

This creates the database and loads the initial routes automatically. Open `http://VM-IP:8080` in a browser. Allow TCP port 8080 through the VM firewall if needed. The first build may take a few minutes.

### Access through an SSH tunnel

If the VM's web port is not directly accessible, first check on the VM that the site is responding:

```bash
curl -I http://localhost:8080
```

Then open a second terminal on your own computer and connect to the VM with port forwarding. Replace the SSH destination and port with your normal connection details:

```bash
ssh -L 8080:localhost:8080 "SSH-DESTINATION" -p 22
```

Complete any required SSH authentication and keep that session open. Visit `http://localhost:8080` in your computer's browser. The SSH gateway must permit port forwarding. If local port 8080 is already in use, use `-L 8081:localhost:8080` and visit `http://localhost:8081` instead. If `WEB_PORT` is changed in `.env`, replace the final `8080` in the forwarding argument with that port.

To create the optional admin account, run the following and enter a username and password when prompted:

```bash
docker compose exec app npm run admin:create

```

The admin page is at `http://VM-IP:8080/#admin`. There is no default admin account.

## Optional settings

Edit `.env` before starting, or run `docker compose up -d` after changing it:

- `WEB_PORT`: VM port for the website (default `8080`).
- `ORS_API_KEY`: optional OpenRouteService key. Without a working key, the visitor map shows a straight line to the next checkpoint; the admin route preview cannot calculate walking distances.
- `SESSION_COOKIE_SECURE`: defaults to `false` for HTTP. Set it to `true` when the site is served over HTTPS. HTTPS requires a separately configured reverse proxy or other TLS termination; Compose itself serves HTTP.
