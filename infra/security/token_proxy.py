"""Proxy that adds a fresh access token: tokens last 5 minutes, a scan lasts longer.

check.py runs it in a container, next to the gateway: thousands of connections through
Windows would exhaust its network ports. The host renews the token in a mounted file.
"""

import collections
import http.client
import http.server
import json
import pathlib
import queue
import sys
import threading
import time

HOP_BY_HOP = {"connection", "keep-alive", "transfer-encoding", "te", "trailer", "upgrade",
              "proxy-authorization", "authorization", "content-length", "host"}


class RawConnection(http.client.HTTPConnection):
    """Forwards malformed addresses as they are: refusing them here would hide them from the test."""

    def _validate_path(self, url):
        pass

    def _encode_request(self, request):
        return request.encode("latin-1", "replace")


class TokenProxy:
    def __init__(self, target, get_token, lifetime=5, listen=("127.0.0.1", 0)):
        self.target, self.get_token, self.lifetime = target, get_token, lifetime
        self.answers = collections.Counter()
        self.reasons = collections.Counter()
        self.lock = threading.Lock()
        self.idle = queue.LifoQueue()
        self.expires = 0
        owner = self

        class Handler(http.server.BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def forward(self):
                owner.forward(self)

            do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = do_HEAD = do_OPTIONS = forward

            def log_message(self, *args):
                pass

        self.server = http.server.ThreadingHTTPServer(listen, Handler)
        self.port = self.server.server_address[1]

    def token(self):
        with self.lock:
            if time.monotonic() > self.expires:
                self.value = self.get_token()
                self.expires = time.monotonic() + self.lifetime
            return self.value

    def exchange(self, method, path, body, headers):
        """Reuses connections: one per request could exhaust the network ports."""
        while True:
            try:
                connection, reused = self.idle.get_nowait(), True
            except queue.Empty:
                connection, reused = RawConnection(*self.target, timeout=30), False
            try:
                connection.request(method, path, body=body, headers=headers)
                answer = connection.getresponse()
                result = answer.status, answer.getheaders(), answer.read()
            except BaseException as error:
                connection.close()
                # The server may have closed an idle connection: only then is a new one worth trying.
                if reused and isinstance(error, (OSError, http.client.HTTPException)):
                    continue
                raise
            if answer.will_close:
                connection.close()
            else:
                self.idle.put(connection)
            return result

    def forward(self, request):
        try:
            length = int(request.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        body = request.rfile.read(length) if length > 0 else None
        headers = {k: v for k, v in request.headers.items() if k.lower() not in HOP_BY_HOP}
        headers["Authorization"] = "Bearer " + self.token()
        try:
            status, received, content = self.exchange(request.command, request.path, body, headers)
        except (OSError, http.client.HTTPException, ValueError) as error:
            # No usable answer: counted apart, because these attacks prove nothing.
            status, received, content = 400, [], b""
            with self.lock:
                self.answers["unanswered"] += 1
                self.reasons[type(error).__name__ + ": " + str(error)[:60]] += 1
        else:
            with self.lock:
                self.answers[status] += 1
        try:
            request.send_response(status)
            for key, value in received:
                if key.lower() not in HOP_BY_HOP | {"date", "server"}:
                    request.send_header(key, value)
            request.send_header("Content-Length", str(len(content)))
            request.end_headers()
            if request.command != "HEAD":
                request.wfile.write(content)
        except OSError:
            pass

    def __enter__(self):
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        return self

    def __exit__(self, *_):
        self.server.shutdown()
        self.server.server_close()
        while not self.idle.empty():
            self.idle.get().close()


def main():
    host, port, token_file, report = sys.argv[1:]
    token = pathlib.Path(token_file)
    with TokenProxy((host, int(port)), lambda: token.read_text().strip(), listen=("", 8090)) as proxy:
        while True:
            time.sleep(1)
            with proxy.lock:
                state = {"answers": dict(proxy.answers), "reasons": dict(proxy.reasons)}
            pathlib.Path(report).write_text(json.dumps(state, indent=2))


if __name__ == "__main__":
    main()
