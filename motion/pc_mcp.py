"""Tiny MCP stdio client for photocraft-cli: keeps one headless session open."""
import json, subprocess, sys
class MCP:
    def __init__(self, cmd=("photocraft-cli", "mcp")):
        cmd = tuple(cmd)
        self.p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, bufsize=1)
        self.n = 0
        self.req("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "labi", "version": "1"}})
        self.p.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n")
    def req(self, method, params):
        self.n += 1
        self.p.stdin.write(json.dumps({"jsonrpc": "2.0", "id": self.n, "method": method, "params": params}) + "\n"); self.p.stdin.flush()
        while True:
            line = self.p.stdout.readline()
            if not line: raise RuntimeError("server closed")
            m = json.loads(line)
            if m.get("id") == self.n: return m
    def tool(self, name, args=None):
        m = self.req("tools/call", {"name": name, "arguments": args or {}})
        if "error" in m: raise RuntimeError(json.dumps(m["error"]))
        r = m["result"]; txt = "".join(c.get("text", "") for c in r.get("content", []) if c.get("type") == "text")
        if r.get("isError"): raise RuntimeError(txt[:800])
        try: return json.loads(txt)
        except Exception: return txt
    def preview(self, path, max_side=1024):
        import base64
        m = self.req("tools/call", {"name": "doc_render_preview", "arguments": {"max_side": max_side}})
        for c in m["result"].get("content", []):
            if c.get("type") == "image": open(path, "wb").write(base64.b64decode(c["data"])); return path
        raise RuntimeError(str(m)[:400])
    def run(self, cid, params=None):
        return self.tool("command_run", {"id": cid, "params": params or {}})
