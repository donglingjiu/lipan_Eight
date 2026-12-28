// 服务层：每日历法通知——桌宠形态"实时感知"的第一步
// 数据源：engines/fortune.ts 的确定性演算（同日同签、节气/宜忌/方位）
// 纯 Web Notification API，零 Rust 依赖；桌面版后续可平滑接入 tauri-plugin-notification
import { getDailyFortune, todayStr } from '../engines/fortune';

const ON_KEY = 'lipan.notify';
const LAST_KEY = 'lipan.notify-last';

export function notificationsSupported(): boolean {
  return typeof Notification !== 'undefined';
}

export function isDailyNotifyOn(): boolean {
  try {
    return (
      localStorage.getItem(ON_KEY) === '1' &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    );
  } catch {
    return false;
  }
}

// 开启每日提醒：请求权限 → 授权则写开关并立即推送一条今日概览（效果预览）
export async function enableDailyNotify(): Promise<{ ok: boolean; message: string }> {
  if (typeof Notification === 'undefined') {
    return { ok: false, message: '当前环境不支持系统通知（建议使用浏览器打开，或桌面版）' };
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    return { ok: false, message: '通知权限未授予——可在浏览器站点设置中重新开启' };
  }
  try {
    localStorage.setItem(ON_KEY, '1');
    const today = todayStr();
    sendDaily(today); // 立即演示一条，让用户确认效果
    localStorage.setItem(LAST_KEY, today);
    return { ok: true, message: '已开启——每天首次打开时推送今日历法概览' };
  } catch (e) {
    return { ok: false, message: '开启失败：' + String(e) };
  }
}

export function disableDailyNotify(): void {
  try { localStorage.removeItem(ON_KEY); } catch { /* ignore */ }
}

// 构建今日概览（标题策略：有节气用节气，无则用常规历法）
function buildDailyBody(dateStr: string): { title: string; body: string } {
  const f = getDailyFortune(dateStr);
  const jq = f.jieQi || '';
  const hasJieqi = !!jq && !jq.includes('无');
  const lines: string[] = ['农历 ' + f.lunarShort];
  if (hasJieqi) lines.push('今日节气：' + jq);
  lines.push('宜：' + (f.yi && f.yi.length ? f.yi.slice(0, 3).join('·') : '—'));
  lines.push('忌：' + (f.ji && f.ji.length ? f.ji.slice(0, 3).join('·') : '—'));
  lines.push('喜神 ' + (f.xiDesc || '—') + ' · 财神 ' + (f.caiDesc || '—'));
  return { title: '历盘 · ' + (hasJieqi ? '今日' + jq : '今日历法'), body: lines.join('\n') };
}

function sendDaily(dateStr: string): void {
  try {
    const { title, body } = buildDailyBody(dateStr);
    const n = new Notification(title, { body, tag: 'lipan-daily-' + dateStr });
    n.onclick = () => { window.focus(); n.close(); };
  } catch {
    /* 通知发送失败静默——不打断主流程 */
  }
}

// 启动检查：已开启 && 今日未发 → 推送并记录（App 挂载时调用）
export function checkDailyNotify(): void {
  try {
    if (!isDailyNotifyOn()) return;
    const today = todayStr();
    if (localStorage.getItem(LAST_KEY) === today) return;
    sendDaily(today);
    localStorage.setItem(LAST_KEY, today);
  } catch {
    /* 静默 */
  }
}