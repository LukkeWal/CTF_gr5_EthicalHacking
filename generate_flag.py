import hashlib, secrets
print("EH2026{" + hashlib.sha256(secrets.token_bytes(32)).hexdigest() + "}")