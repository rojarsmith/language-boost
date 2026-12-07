"""Start or reopen the local Windows edition of 日語行路."""

import ctypes
import errno
from functools import partial
from http.client import HTTPConnection, HTTPException
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import socket


DIST = Path(__file__).resolve().parent / "dist"
ADDRESS = ("127.0.0.1", 48140)
URL = "http://127.0.0.1:48140/"


class AppServer(ThreadingHTTPServer):
    def server_bind(self):
        # Windows must allow only one listener, including simultaneous launches.
        self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

    allow_reuse_address = False


class AppHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        # pythonw runs without a console or stderr.
        pass


def app_is_running(index):
    connection = HTTPConnection(*ADDRESS, timeout=3)
    try:
        connection.request("GET", "/index.html")
        response = connection.getresponse()
        return response.status == 200 and response.read(len(index) + 1) == index
    except (OSError, HTTPException):
        return False
    finally:
        connection.close()


def launch():
    index = (DIST / "index.html").read_bytes()
    try:
        server = AppServer(ADDRESS, partial(AppHandler, directory=str(DIST)))
    except OSError as error:
        # An existing exclusive listener can yield WSAEACCES or WSAEADDRINUSE.
        if error.errno not in (errno.EACCES, errno.EADDRINUSE) and error.winerror not in (10013, 10048):
            raise
        if not app_is_running(index):
            raise RuntimeError(f"無法在 {URL} 啟動日語行路。請確認連接埠 48140 可用，再重新開啟。") from error
        os.startfile(URL)
        return
    with server:
        os.startfile(URL)
        server.serve_forever()


if __name__ == "__main__":
    try:
        launch()
    except (OSError, RuntimeError) as error:
        ctypes.windll.user32.MessageBoxW(None, str(error), "日語行路 · 啟動失敗", 0x10)
