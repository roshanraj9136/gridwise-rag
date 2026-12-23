"""Serve only the web app, with optional inference restricted to loopback."""
import argparse
import functools
import json
import mimetypes
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Lock
from urllib.parse import urlparse
import webbrowser

ROOT = Path(__file__).resolve().parents[1] / "docs"
mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("text/javascript", ".js")
lock = Lock()
offline = False

@functools.lru_cache(maxsize=1)
def encoder():
    return MiniLM()

@functools.lru_cache(maxsize=1)
def generator():
    return Qwen()

@functools.lru_cache(maxsize=384)
def embed(text):
    return encoder().encode(text)

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def reply(self, data, status=200):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/status":
            return self.reply({"local":offline})
        super().do_GET()

    def do_POST(self):
        host = self.headers.get("Host")
        if host not in ("localhost:"+str(self.server.server_port),"127.0.0.1:"+str(self.server.server_port)):
            return self.send_error(403)
        if self.headers.get("Origin", "http://"+host) != "http://"+host or self.headers.get_content_type() != "application/json":
            return self.send_error(403)
        if not offline or self.path not in ("/api/embed","/api/generate"):
            return self.send_error(404)
        try:
            size = int(self.headers["Content-Length"])
            if not 0 < size < 256000:
                return self.send_error(413)
            data = json.loads(self.rfile.read(size))
            with lock:
                if self.path == "/api/embed":
                    texts = data["texts"]
                    if not isinstance(texts,list) or len(texts)>128 or not all(isinstance(t,str) and len(t)<=5000 for t in texts):
                        return self.send_error(400)
                    self.reply([embed(t) for t in texts])
                else:
                    system, question = data["system"], data["user"]
                    if not all(isinstance(t,str) and len(t)<=6000 for t in [system,question]):
                        return self.send_error(400)
                    self.reply({"text":generator().generate(system,question)})
        except (ValueError,TypeError,KeyError):
            self.reply({"error":"Invalid request or context too large"},400)
        except (ConnectionError, BrokenPipeError):
            pass
        except Exception as error:
            print("Inference error:", type(error).__name__, flush=True)
            self.reply({"error":"Local inference unavailable"},503)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--open",action="store_true")
    args = parser.parse_args()
    try:
        from models import MiniLM, Qwen, checkpoint
        checkpoint(MiniLM.name)
        checkpoint(Qwen.name)
        offline = True
    except (ImportError, FileNotFoundError) as error:
        print(error, "Using browser inference options.")
    with ThreadingHTTPServer(("127.0.0.1",args.port),Handler) as http:
        url = "http://127.0.0.1:"+str(http.server_port)+"/"
        print(url, "MiniLM + Qwen ready" if offline else "Browser mode", flush=True)
        if args.open:
            webbrowser.open(url)
        http.serve_forever()