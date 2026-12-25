export default function AboutPanel() {
  return (
    <section className="panel">
      <h2>关于历盘</h2>
      <p>「历盘」是一款本地运行的开放工具：干支历法换算、四柱结构整理、紫微星曜结构展示。排盘计算完全在本地完成，不上传任何个人数据。</p>
      <h3>技术栈</h3>
      <ul>
        <li>Tauri 2.0（Rust + WebView，一套内核多端发行）</li>
        <li>lunar-typescript（干支 / 节气 / 农历换算）</li>
        <li>iztro（紫微斗数星曜模型）</li>
        <li>React + TypeScript + Vite</li>
      <li>framer-motion（界面动效）</li>
      </ul>
      <h3>AI 解读合规</h3>
      <ul>
        <li>AI 解读（四柱 / 紫微 / 解梦）由用户自行配置的第三方大模型生成，其内容不代表本工具立场。</li>
        <li>服务商密钥仅保存在用户本地，请求由用户设备直连所选模型服务，不经过本工具的任何服务器。</li>
        <li>AI 输出仅为传统典籍结构的辅助性文字整理，不构成对任何现实事项的判断或建议，请理性看待。</li>
      </ul>
      <h3>版本规划</h3>
      <ul>
        <li>v0.2：自带密钥（BYOK）AI 辅助典籍结构解读——密钥由用户自行配置，解读请求直连用户所选模型服务，数据不出本地</li>
        <li>v0.3：结构报告长图导出</li>
        <li>v0.4：多平台发行包（macOS 公证版 / 安卓版）</li>
      </ul>
    </section>
  );
}
