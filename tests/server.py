import http.server, json, sys, urllib.parse, os
DOCS = {}
SITE = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**k): super().__init__(*a,directory=SITE,**k)
    def log_message(self,*a): pass
    def _doc(self): return urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)['path'][0]
    def _send(self,code,body=b'',ct='application/json'):
        self.send_response(code); self.send_header('Content-Type',ct); self.send_header('Content-Length',str(len(body))); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        if self.path.startswith('/__fake/doc'):
            d=DOCS.get(self._doc()); return self._send(404) if d is None else self._send(200,json.dumps(d).encode())
        if self.path.startswith('/__fake/dump'): return self._send(200,json.dumps(DOCS).encode())
        return super().do_GET()
    def do_PUT(self):
        n=int(self.headers.get('Content-Length',0)); DOCS[self._doc()]=json.loads(self.rfile.read(n)); self._send(200,b'{}')
    def do_DELETE(self): DOCS.pop(self._doc(),None); self._send(200,b'{}')
http.server.ThreadingHTTPServer(('127.0.0.1',8766),H).serve_forever()
