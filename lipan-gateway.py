# -*- coding: utf-8 -*-
# lipan-gateway.py —— 历盘本地网关 v1.2
# 哲学（DocTool / tongluren 同源）：AI 请求在本机完成转发，key 不过任何第三方服务器
# v1.2：防重复启动（已有实例自动退出）+ 文件日志（后台静默运行时可查）
# 零依赖：仅 Python 标准库 —— python lipan-gateway.py 即跑 / 或开机自启静默运行
import sys
import os
import time
import json
import urllib.request
import urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 17821
VERSION = 'v1.2'
LOG_PATH = os.path.join(os.path.expanduser('~'), '.lipan-gateway.log')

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
<h2 style="color:#7dd3fc">历盘本地网关 {version}</h2>
<p>监听 127.0.0.1:{port}（仅本机） · 白名单 {hosts} 个 AI 服务商域 · key 不过第三方</p>
<p>健康检查：<a href="/health" style="color:#7dd3fc">/health</a> ·
转发端点：<code>POST /p/&lt;host&gt;/&lt;path&gt;</code></p>
<p>保持本服务运行，历盘 Web 版即可直连智谱 / DeepSeek 等 AI 服务商（原生流式）。</p>
<p style="color:#64748b">日志：~/.lipan-gateway.log · 停止：Stop-Process -Name lipan-gateway</p>
</body></html>"""

def log(msg):
    print(msg)
    try:
        if os.path.exists(LOG_PATH) and os.path.getsize(LOG_PATH) > 2 * 1024 * 1024:
            os.remove(LOG_PATH)
        with open(LOG_PATH, 'a', encoding='utf-8') as f:
            f.write(time.strftime('[%m-%d %H:%M:%S] ') + msg + '\n')
    except Exception:
        pass

def already_running():
    """开机自启 + 手动启动并存时，避免端口冲突：已有网关实例则退出"""
    try:
        r = urllib.request.urlopen('http://127.0.0.1:%d/health' % PORT, timeout=1)
        j = json.loads(r.read().decode())
        return j.get('app') == 'lipan-gateway'
    except Exception:
        return False

class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.0'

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
            self.send_response(204)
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
            pass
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
        log('[网关] ' + (fmt % args))

if __name__ == '__main__':
    if already_running():
        log('[网关] 检测到网关已在运行，本实例退出（避免端口冲突）')
        sys.exit(0)
    srv = ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
    log('=' * 56)
    log('  历盘本地网关 %s' % VERSION)
    log('  监听 http://127.0.0.1:%d（仅本机）· 日志 %s' % (PORT, LOG_PATH))
    log('  转发白名单：%d 个 AI 服务商域' % len(HOSTS))
    log('=' * 56)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        log('[网关] 已停止')