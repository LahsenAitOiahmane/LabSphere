#!/usr/bin/env python3
"""Loopback-only development SMTP sink and plain-text inbox. Never forwards mail."""
import argparse
import asyncio
from email import policy
from email.parser import BytesParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import threading
import uuid

MAX_MESSAGE = 1024 * 1024
REPO = Path(__file__).resolve().parents[2]

def directory(project):
    if not re.fullmatch(r"labsphere-local(?:-[a-z0-9][a-z0-9-]{0,40})?", project):
        raise ValueError("Invalid managed local project")
    root = REPO / ".labsphere-local" / project / "mail"
    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    if root.is_symlink():
        raise ValueError("Refusing a symlink inbox")
    return root

async def smtp(reader, writer, root):
    async def reply(message):
        writer.write((message + "\r\n").encode("ascii"))
        await writer.drain()
    await reply("220 localhost LabSphere development capture")
    sender = False
    recipients = 0
    try:
        while True:
            line = await asyncio.wait_for(reader.readline(), 30)
            if not line or len(line) > 4096:
                break
            command = line.decode("ascii", errors="replace").strip()
            verb = command.split(" ", 1)[0].upper()
            if verb in ("EHLO", "HELO"):
                await reply("250-localhost")
                await reply("250 SIZE 1048576")
            elif command.upper().startswith("MAIL FROM:"):
                sender, recipients = True, 0
                await reply("250 OK")
            elif command.upper().startswith("RCPT TO:") and sender and recipients < 25:
                recipients += 1
                await reply("250 OK")
            elif verb == "DATA" and sender and recipients:
                await reply("354 End with a single dot")
                data = bytearray()
                oversized = False
                while True:
                    chunk = await asyncio.wait_for(reader.readline(), 30)
                    if not chunk:
                        return
                    if chunk in (b".\r\n", b".\n"):
                        break
                    if chunk.startswith(b".."):
                        chunk = chunk[1:]
                    if len(data) + len(chunk) <= MAX_MESSAGE and not oversized:
                        data.extend(chunk)
                    else:
                        oversized = True
                if oversized:
                    await reply("552 Message too large")
                else:
                    target = root / (str(uuid.uuid4()) + ".eml")
                    with os.fdopen(os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as output:
                        output.write(data)
                    for old in sorted(root.glob("*.eml"), key=lambda p: p.stat().st_mtime, reverse=True)[100:]:
                        if not old.is_symlink() and old.parent == root:
                            old.unlink()
                    await reply("250 Captured locally; not forwarded")
                sender, recipients = False, 0
            elif verb == "RSET":
                sender, recipients = False, 0
                await reply("250 OK")
            elif verb == "NOOP":
                await reply("250 OK")
            elif verb == "QUIT":
                await reply("221 Bye")
                break
            else:
                await reply("502 Command unavailable")
    except (asyncio.TimeoutError, ConnectionError, ValueError):
        pass
    finally:
        writer.close()
        await writer.wait_closed()

def handler(root):
    class Inbox(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass
        def do_GET(self):
            if self.path == "/api/messages":
                result = []
                for path in sorted(root.glob("*.eml"), key=lambda p:p.stat().st_mtime, reverse=True):
                    if path.is_symlink():
                        continue
                    message = BytesParser(policy=policy.default).parsebytes(path.read_bytes())
                    body = message.get_body(preferencelist=("plain",))
                    result.append({"id":path.stem,"subject":str(message.get("Subject","")),
                                   "to":str(message.get("To","")),"body":body.get_content() if body else ""})
                content, mime = json.dumps(result).encode(), "application/json"
            elif self.path == "/":
                content = b'<!doctype html><meta charset="utf-8"><title>LabSphere development inbox</title><h1>Local test inbox</h1><p>Captured only; no mail is forwarded.</p><button onclick="location.reload()">Refresh</button><main></main><script>fetch("/api/messages").then(r=>r.json()).then(items=>items.forEach(m=>{let p=document.createElement("pre");p.textContent=m.to+"\\n"+m.subject+"\\n\\n"+m.body;document.querySelector("main").append(p)}))</script>'
                mime = "text/html; charset=utf-8"
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(content)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(content)
    return Inbox

async def serve(args):
    root = directory(args.project)
    inbox = ThreadingHTTPServer(("127.0.0.1", args.http_port), handler(root))
    threading.Thread(target=inbox.serve_forever, daemon=True).start()
    server = await asyncio.start_server(lambda r,w:smtp(r,w,root), "127.0.0.1", args.smtp_port, limit=MAX_MESSAGE+1)
    try:
        async with server:
            await server.serve_forever()
    finally:
        inbox.shutdown()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project",default="labsphere-local-uca")
    parser.add_argument("--smtp-port",type=int,default=1025)
    parser.add_argument("--http-port",type=int,default=8025)
    asyncio.run(serve(parser.parse_args()))

if __name__ == "__main__":
    main()
