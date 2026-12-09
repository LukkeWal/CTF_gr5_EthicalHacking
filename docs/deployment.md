# Deployment

These steps were tested on an Ubuntu server and assume the project has been cloned to:

```bash
/root/WalkingWebApp
```

Adjust paths if your project is somewhere else.

## 1. Install Node.js

```bash
apt update
apt install -y curl ca-certificates
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt install -y nodejs
```

Check the installation:

```bash
node -v
npm -v
```

Install project dependencies:

```bash
cd /root/WalkingWebApp
npm ci
```

## 2. Install Docker

```bash
apt update
apt install -y docker.io docker-compose-v2
systemctl enable --now docker
```

Check Docker:

```bash
docker --version
docker compose version
```

If `docker-compose-v2` is not available on your server, try:

```bash
apt install -y docker-compose-plugin
```

## 3. Start PostgreSQL

Make sure PostgreSQL is bound to localhost only so it is not exposed. In `compose.yml`, use:

```yaml
ports:
  - "127.0.0.1:5432:5432"
```

Start the database:

```bash
cd /root/WalkingWebApp
docker compose -f compose.yml up -d
```

Check that it is running:

```bash
docker ps
docker compose -f compose.yml ps
```

If the database does not start, inspect logs:

```bash
docker compose -f compose.yml logs postgres
```

## 4. Configure The App

Create or edit `/root/WalkingWebApp/.env`:

```env
ORS_API_KEY=your_real_openrouteservice_key
PORT=3001
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/walking_experience_platform
DATABASE_SSL=false
ADMIN_SESSION_SECRET=replace_with_a_long_random_secret
MEDIA_UPLOAD_DIR=/var/www/walking-platform/uploads
```

Generate `ADMIN_SESSION_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Route-view testing controls are hidden by default. Share a URL with `?testing=true` (before any `#` fragment) to reveal the testing checkbox, for example `https://walking-experience-platform.duckdns.org/?testing=true`. This works with the same build as the public site and requires no environment variable. Users still need to check the checkbox to enable mock GPS. The flag is not stored between visits; opening the normal URL hides the controls.

Initialize the database schema and seed data:

```bash
cd /root/WalkingWebApp
npm run db:setup
```

Create the single admin account:

```bash
npm run admin:create
```

The script stores a salted `scrypt` password hash in PostgreSQL. It refuses to create a second admin account, and the database schema also enforces that single-admin rule.

Build the frontend:

```bash
npm run build
```

## 5. Run The Backend With PM2

Install PM2:

```bash
npm install -g pm2
```

Start the backend:

```bash
cd /root/WalkingWebApp
pm2 start server/index.js --name walking-platform --cwd /root/WalkingWebApp
pm2 save
pm2 startup
```

Check the backend:

```bash
pm2 status
curl http://127.0.0.1:3001/api/health
```

Expected response:

```json
{"ok":true,"databaseConfigured":true}
```

## 6. Get a Domain Name

You will need a domain name to enable HTTPS. One option for a free domain name is DuckDNS, create a subdomain such as:

```text
walking-experience-platform.duckdns.org
```

Set the current IP to the server's public IPv4 address. You can check it on the server with:

```bash
curl -4 ifconfig.me
```

Verify DNS:

```bash
apt install -y dnsutils
dig +short walking-experience-platform.duckdns.org
```

The output should match your server's public IP address.

## 7. Serve The Frontend With Nginx

Install Nginx:

```bash
apt install -y nginx
```

Do not serve the frontend directly from `/root`, because Nginx usually cannot read inside that directory. Copy the built frontend to `/var/www`:

```bash
mkdir -p /var/www/walking-platform
cp -r /root/WalkingWebApp/dist /var/www/walking-platform/
chown -R www-data:www-data /var/www/walking-platform
```

Create the upload directory used by admin media uploads:

```bash
mkdir -p /var/www/walking-platform/uploads
chown -R root:www-data /var/www/walking-platform/uploads
chmod -R 775 /var/www/walking-platform/uploads
```

Create the Nginx config:

```bash
nano /etc/nginx/sites-available/walking-platform
```

Use this config, replacing the domain if needed:

```nginx
server {
    listen 80;
    server_name walking-experience-platform.duckdns.org;

    root /var/www/walking-platform/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /media/checkpoints/uploads/ {
        alias /var/www/walking-platform/uploads/;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Enable the site:

```bash
ln -s /etc/nginx/sites-available/walking-platform /etc/nginx/sites-enabled/
nginx -t
systemctl reload nginx
```

## 8. Enable HTTPS

Install Certbot:

```bash
apt install -y certbot python3-certbot-nginx
```

Request a certificate, again replace the domain if needed.

```bash
certbot --nginx -d walking-experience-platform.duckdns.org
```

Certbot will update the Nginx config with SSL settings. Check and reload Nginx:

```bash
nginx -t
systemctl reload nginx
```

## 9. Configure The Firewall

Allow SSH and web traffic:

```bash
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw enable
```

## 10. Test The Deployment

Check the frontend:

```bash
curl -I https://walking-experience-platform.duckdns.org/
```

Expected result:

```text
HTTP/1.1 200 OK
```

Check the backend through Nginx:

```bash
curl https://walking-experience-platform.duckdns.org/api/health
```

Expected result:

```json
{"ok":true,"databaseConfigured":true}
```

Open the admin page directly in a browser:

```text
https://walking-experience-platform.duckdns.org/#admin
```

The admin page is not linked from the public landing page. After login, it can create, edit, and delete routes. The dedicated route editor manages route details, checkpoint order/details, and checkpoint content blocks. Media blocks are uploaded to `MEDIA_UPLOAD_DIR` and served from `/media/checkpoints/uploads/...`. Route slugs are generated automatically from route names. Deleting a content block removes its uploaded media file when no saved content block still references it. Deleting a route removes the route and its route-checkpoint ordering links; checkpoint records and uploaded media are only removed if they are no longer linked to any route.

## Deploying Updates 

Pull the latest code and update dependencies:

```bash
npm ci
```

If the database schema changed, initialize it:

```bash
npm run db:init
```

If a deployment receives the admin authentication changes for the first time, make sure `.env` contains `ADMIN_SESSION_SECRET`, restart the backend, and create the admin account with:

```bash
npm run admin:create
```

If seed data changed and you want to re-apply the seed data:

```bash
npm run db:seed
```

Rebuild and redeploy the frontend:

```bash
cd /root/WalkingWebApp
npm run build
rm -rf /var/www/walking-platform/dist
cp -r /root/WalkingWebApp/dist /var/www/walking-platform/
chown -R www-data:www-data /var/www/walking-platform
systemctl reload nginx
```

If backend code changed, restart the PM2 process:

```bash
pm2 restart walking-platform
```

Check that the backend is running:

```bash
pm2 status
curl http://127.0.0.1:3001/api/health
```

Expected response:

```json
{"ok":true,"databaseConfigured":true}
```
