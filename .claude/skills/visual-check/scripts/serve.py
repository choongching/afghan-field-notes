"""A static server for tests: `python3 -m http.server`, but with a deeper accept queue, no request log and no-cache.
The stock server queues only 5 pending connections; the map's 3x zoom asks for dozens of tiles at once and the
overflow is reset (ERR_CONNECTION_RESET in e2e.mjs) — that is the test server failing, not the site.
    python3 serve.py <dir> <port>        # binds 127.0.0.1 only
"""
import functools
import http.server
import sys


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        # Chrome kept old JS modules from this server (no cache headers) and mixed them with new ones: always revalidate
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


Server(('127.0.0.1', int(sys.argv[2])), functools.partial(Quiet, directory=sys.argv[1])).serve_forever()
