# team-01 c1 creation report

Members: Member 1, Member 2, Member 3, Member 4

## c1. Discount Warehouse

### Player description

Discount Warehouse claims its customers' purchases are private. Investigate the store and find the flag hidden in an internal purchase record.

### Design and difficulty (private)

Complex, targeting 18 minutes. Three stages connect service discovery, exposed backup credentials and missing invoice ownership checks. The web service runs on a port players must discover. A forgotten configuration backup provides test-account credentials. After login, changing an invoice identifier reveals a staff invoice. Login sessions are kept in memory and are cleared when the container restarts. Each solver can log in independently.

### Deployment instructions

Use the files in `project/`: `docker-compose.yml` defines the service and port mapping, `Dockerfile` builds the image from `app.py`, and `flag.txt` contains the challenge flag. Before building on the VM, make sure Docker and Compose are installed, `python:3.12-slim` is available locally, and `flag.txt` contains the generated flag. From the folder containing `docker-compose.yml`, run `docker compose up -d --build`. Compose mounts `flag.txt` at `/run/flag.txt` and exposes the website on VM TCP port 8127. No database setup is needed.

Complete project: `project/`.

### Services accessible to solvers (private)

Declared VM IP: `10.10.0.75`.

- challenge1 web: VM port 8127/tcp. Discount Warehouse website with account login and invoices.

### Solution and expected evidence

1. From the solver VM, run `nmap -sV -p- <c1-ip>` against the assigned challenge VM. Inspect the discovered HTTP service with `curl` or forward that port through your own VM to a browser on your computer. TCP 8127 serves the Discount Warehouse website. The public challenge description does not disclose this port.
2. Enumerate the website with a browser or `curl`. Inspect `robots.txt`, follow its backup-directory entry and read the exposed configuration file. Use its test-account credentials to log in. `/robots.txt` identifies `/backup/`. The file `/backup/config.json` contains working test-account credentials.
3. Open the test account's invoice and inspect the request. Change invoice identifier 2001 to 2002 while keeping the same authenticated session. `/invoice?id=2002` returns a staff invoice without checking ownership. Its internal purchase note contains the flag.

Private answer-key flag: `project/flag.txt`.

### Hints

- Step 1: Which service is listening on the target VM?
- Step 2: Which files did the site ask automated visitors to avoid?
- Step 3: Does an invoice identifier also prove that the invoice belongs to you?

Files provided to players with the challenge description (optional): `files/`. All project files remain private.
