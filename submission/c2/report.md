# team-05 c2 creation report

Members: Lukke, Che, Majd

## c2. challenge2

### Player description

Gain access to the secret folder.

### Design and difficulty (private)

Intermediate, targeting 10 minutes. 
Players discover ftp is enabled, specifically vsftpd version 3.0.5. They can connect to it because anonymous connection is enabled. When connected they are allowed to view the Document folder and its contents, including the /secret folder. When they try to navigate to the /secret folder they will learn they do not have permission to use `cd`. However, googling the exact ftp protocol version will reveal that it is vulnerable to command aliases. `cd /secret` translates to 'CWD /secet', and CWD is not allowed. However because of the vulnerability in this ftp version `quote XCWD /secret` does allow them to navigate into the secret folder, here they will find a txt file with the flag.

### Deployment instructions
Install vsftpd, make sure is version 3.0.5 or below. Use the files in `project/`: `vsftpd.conf` needs to replace the default config at `/etc/vsftpd.conf`. place `/Documents` and its content in `/home/warpgate/`. set the right permissions: `sudo chown -R root:root /Documents`, `sudo find /Documents -type d -exec chmod 755 {} \;` `sudo find /Documents -type f -exec chmod 644 {} \;`. start the FTP server: `sudo systemctl enable vsftpd`, `sudo systemctl restart vsftpd`, `sudo systemctl status vsftpd`.


### Services accessible to solvers (private)

Declared VM IP: `10.10.0.71`.

- challenge2 web: VM port 8102/tcp. Quality-control website with a JSON test list and individual result pages.

### Solution and expected evidence

1. From the solver VM, identify the FTP service and its version using `nmap 10.10.0.71` and `nmap -sV 10.10.0.71`. The scan reveals that vsftpd version 3.0.5 is running on TCP port 21.
2. Connect using `ftp 10.10.0.71` with the username `anonymous` and an empty password. You gain access to the `/Documents` folder. Running `ls` reveals the `secret` folder, but attempting to enter it using `cd secret` results in a permission denied error.
3. Exploit CVE-2026-119567 by executing `quote XCWD secret` to bypass the directory navigation restriction. Running `ls` reveals `VERYTOPSECRET.txt`, which contains the flag. Retrieve it using `get VERYTOPSECRET.txt`.

Private answer-key flag: `project/flag.txt`.

### Hints

- Step 1: Have you examined the services running on this machine's open ports and their versions?
- Step 2: FTP supports anonymous login. Could it be enabled on this server?
- Step 3: You can send FTP protocol commands directly to the server using `quote`. For example, `quote CWD <folder>` is equivalent to `cd <folder>`.

Files provided to players with the challenge description (optional): None. All project files remain private.
