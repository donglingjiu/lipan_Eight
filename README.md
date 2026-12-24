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