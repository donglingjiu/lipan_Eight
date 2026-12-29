# 历盘 Lipan

传统历法与星曜结构排盘工具 —— Tauri 2.0 桌面应用 + 纯本地计算 Web 版。

本项目为传统文化典籍记载的结构化整理工具，全部计算在本地完成，不收集、不上传任何用户数据。内容供文化研究与娱乐参考，不构成任何预测性结论。

## 功能

- 四柱排盘：干支 / 藏干 / 十神 / 纳音 / 胎元 / 旬空 / 五行分布
- 紫微命盘：十二宫田字格 / 主辅煞曜分级 / 四化徽章 / 对宫联动

## 技术栈

Tauri 2.0 · React 19 · TypeScript · lunar-typescript · iztro · GitHub Actions

## Web 版（公网）

https://donglingjiu.github.io/lipan_Eight/

## 本地开发

安装依赖：npm install
桌面窗口：npm run tauri dev
仅前端：npm run dev（浏览器访问 http://localhost:1420/lipan_Eight/）

## 合规说明

- 不含"算命、占卜、运势、预测"等功能性表述与结论输出
- 纯本地计算：无服务器、无账号、无数据上传
- 请遵守所在地法律法规使用
---

## 本地网关（Web 版直连智谱 / DeepSeek）

Web 版托管于 GitHub Pages，浏览器直连智谱等 CORS 严格厂商会被拦截。解法：**本机网关**——AI 请求在本机完成转发，key 不过任何第三方。

```
浏览器（github.io） → 直连失败自动降级 → lipan-gateway（127.0.0.1:17821） → 智谱 GLM（原生流式）
```

网关已支持**开机自启**（启动文件夹 VBS 静默拉起，无窗口后台运行）：

```powershell
python -m PyInstaller --onefile --name lipan-gateway --clean lipan-gateway.py   # 打包 exe
Stop-Process -Name lipan-gateway -Force                                          # 停止
notepad $env:USERPROFILE\.lipan-gateway.log                                      # 查日志
```

卸载自启：删除「shell:startup」文件夹中的 lipan-gateway-bg.vbs。

三层通道：桌面版 Tauri 直连 ｜ Web 直连（OpenRouter、硅基流动、Ollama）｜ 本地网关（智谱、DeepSeek 自动降级）。

### 一键拉起（推荐机制，无需重启电脑）

注册 `lipan://` 协议后（VS Code / Zoom 同款标准机制），页面在网关未运行时显示「🚀 一键启动网关」——点击 → 浏览器弹窗选「打开」→ 网关即时拉起（幂等：已在运行则自动跳过）。注册（当前用户级，免管理员）：

```powershell
$exe = "$PWD\dist\lipan-gateway.exe"
New-Item -Path "HKCU:\Software\Classes\lipan" -Force | Out-Null
Set-Item -Path "HKCU:\Software\Classes\lipan" -Value "URL:lipan 本地网关协议"
New-ItemProperty -Path "HKCU:\Software\Classes\lipan" -Name "URL Protocol" -Value "" -Force | Out-Null
New-Item -Path "HKCU:\Software\Classes\lipan\shell\open\command" -Force | Out-Null
Set-Item -Path "HKCU:\Software\Classes\lipan\shell\open\command" -Value ("`"$exe`" `"%1`"")
```

卸载：`Remove-Item -Path "HKCU:\Software\Classes\lipan" -Recurse`。开机自启 VBS 为可选项（重度用户免确认），与一键拉起互不冲突（防重复兜底）。
