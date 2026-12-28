# -*- coding: utf-8 -*-
# lipan-gateway.py —— 历盘本地网关 v1.1
# 哲学（DocTool / tongluren 同源）：AI 请求在本机完成转发，key 不过任何第三方服务器
# 作用：Web 版直连 AI 服务商被浏览器 CORS 拦截时，经本网关中转（服务器对服务器无 CORS）
# 零依赖：仅 Python 标准库 —— python lipan-gateway.py 即跑
# 安全：仅监听 127.0.0.1；白名单域转发（非开放代理）；SSE 流式逐块透传
import json
import urllib.request
import urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 17821
VERSION = 'v1.1'

# 转发白名单：host -> 上游 base（历盘 providers 全集）
HOSTS = {
    'open.bigmodel.cn': 'https://open.bigmodel.cn',
    'api.deepseek.com': 'https://api.deepseek.com',
    'openrouter.ai': 'https://openrouter.ai',
    'api.siliconflow.cn': 'https://api.siliconflow.cn',
    'api.groq.com': 'https://api.groq.com',
    'generativelanguage.googleapis.com': 'https://generativelanguage.googleapis.com',
    'api.together.xyz': 'https://api.together.xyz',
    '127.0.0.1:11434': 'http://127.0.0.1:11434',
    'localhost:11434': 'http://localhost:11434',
}

PASS_HEADERS = ('Authorization', 'Content-Type', 'Accept')

INDEX_HTML = """<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>历盘本地网关</title></head>
<body style="font-family:Consolas,monospace;max-width:640px;margin:48px auto;padding:0 24px;background:#0f172a;color:#e2e8f0">
<h2 style="color:#7dd3fc">历盘本地网关 v{version}</h2>
<p>监听 127.0.0.1:{port}（仅本机） · 白名单 {hosts} 个 AI 服务商域 · key 不过第三方</p>
<p>健康检查：<a href="/health" style="color:#7dd3fc">/health</a> ·
转发端点：<code>POST /p/&lt;host&gt;/&lt;path&gt;</code></p>
<p>保持本服务运行，历盘 Web 版即可直连智谱 / DeepSeek 等 AI 服务商（原生流式）。</p>
<p style="color:#64748b">停止：在终端窗口按 Ctrl+C</p>
</body></html>"""

class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.0'   # 连接关闭界定响应体，免手动 chunked

    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Private-Network', 'true')

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        if self.path == '/health':
            body = json.dumps({'app': 'lipan-gateway', 'version': VERSION, 'ok': True}).encode()
            self.send_response(200)
            self._cors()
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        elif self.path == '/favicon.ico':
            self.send_response(204)   # 抑制浏览器图标请求的 404 噪音
            self._cors()
            self.send_header('Content-Length', '0')
            self.end_headers()
        elif self.path in ('/', '/index.html'):
            body = (INDEX_HTML.format(version=VERSION, port=PORT, hosts=len(HOSTS))).encode()
            self.send_response(200)
            self._cors()
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self._plain(404, 'not found')

    def do_POST(self):
        # 路由：/p/<host>/<path...> -> <scheme>://<host>/<path...>
        if not self.path.startswith('/p/'):
            self._plain(404, 'not found')
            return
        rest = self.path[3:]
        host = rest.split('/', 1)[0]
        base = HOSTS.get(host)
        if not base:
            self._plain(403, 'host not allowed: ' + host)
            return
        upstream = base + rest[len(host):]
        length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(length) if length else None
        fwd = {}
        for h in PASS_HEADERS:
            v = self.headers.get(h)
            if v:
                fwd[h] = v
        fwd.setdefault('Accept', 'text/event-stream, application/json')
        req = urllib.request.Request(upstream, data=body, headers=fwd, method='POST')
        try:
            resp = urllib.request.urlopen(req, timeout=300)
        except urllib.error.HTTPError as e:
            # 上游错误（401/429...）原样透传状态码与响应体——前端错误映射照常工作
            eb = e.read()
            self.send_response(e.code)
            self._cors()
            self.send_header('Content-Type', e.headers.get('Content-Type', 'application/json'))
            self.send_header('Content-Length', str(len(eb)))
            self.end_headers()
            try:
                self.wfile.write(eb)
            except Exception:
                pass
            return
        except Exception as e:
            self._plain(502, 'upstream error: ' + str(e))
            return
        try:
            self.send_response(resp.status)
            self._cors()
            self.send_header('Content-Type', resp.headers.get('Content-Type', 'application/json'))
            self.end_headers()
            while True:
                chunk = resp.read(1024)
                if not chunk:
                    break
                self.wfile.write(chunk)
                self.wfile.flush()
        except (BrokenPipeError, ConnectionAbortedError):
            pass   # 页面停止生成（用户点停止）属正常
        finally:
            try:
                resp.close()
            except Exception:
                pass

    def _plain(self, code, text):
        b = text.encode()
        self.send_response(code)
        self._cors()
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        try:
            self.wfile.write(b)
        except Exception:
            pass

    def log_message(self, fmt, *args):
        print('[网关] ' + (fmt % args))

if __name__ == '__main__':
    srv = ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
    print('=' * 56)
    print('  历盘本地网关 %s' % VERSION)
    print('  监听 http://127.0.0.1:%d（仅本机）' % PORT)
    print('  转发白名单：%d 个 AI 服务商域' % len(HOSTS))
    print('  用法：保持本窗口开着 -> 历盘 Web 版自动发现并使用')
    print('  停止：Ctrl+C')
    print('=' * 56)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print('\n[网关] 已停止')