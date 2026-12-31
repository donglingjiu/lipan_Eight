import type { Profile } from '../services/profiles';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

export default function ProfileInput({
  value,
  onChange,
}: {
  value: Partial<Profile>;
  onChange: (next: Partial<Profile>) => void;
}) {
  const set = (patch: Partial<Profile>) => onChange({ ...value, ...patch });
  const isLunar = (value.cal ?? 'solar') === 'lunar';
  return (
    <div className="profile-input">
      <div className="field">
        <label>姓名（可选）</label>
        <input value={value.name ?? ''} name="name" aria-label="档案姓名" placeholder="用于档案区分" onChange={(e) => set({ name: e.target.value })} />
      </div>
      <div className="field">
        <label>性别</label>
        <select name="gender" aria-label="性别" value={value.gender ?? '男'} onChange={(e) => set({ gender: e.target.value as '男' | '女' })}>
          <option>男</option>
          <option>女</option>
        </select>
      </div>
      <div className="field">
        <label>历法</label>
        <select name="cal" aria-label="历法" value={value.cal ?? 'solar'} onChange={(e) => set({ cal: e.target.value as 'solar' | 'lunar' })}>
          <option value="solar">公历</option>
          <option value="lunar">农历</option>
        </select>
      </div>
      <div className="field">
        <label>出生日期</label>
        <input type="date" name="date" aria-label="出生日期" value={value.date ?? '1990-01-01'} onChange={(e) => set({ date: e.target.value })} />
      </div>
      {/* P0-2：闰月开关，仅农历模式显示 */}
      {isLunar && (
        <div className="field">
          <label>闰月</label>
          <label className="check-inline">
            <input type="checkbox" name="isLeap" checked={value.isLeap ?? false} onChange={(e) => set({ isLeap: e.target.checked })} />
            <span>出生于闰月（如：闰四月）</span>
          </label>
        </div>
      )}
      <div className="field">
        <label>时辰（24小时制）</label>
        <select name="hour" aria-label="出生时辰" value={value.hour ?? 12} onChange={(e) => set({ hour: Number(e.target.value) })}>
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')} 时
            </option>
          ))}
        </select>
      </div>
      {/* P0-2：分钟（真太阳时换算需要分钟级精度） */}
      <div className="field">
        <label>分钟</label>
        <select name="minute" aria-label="出生分钟" value={value.minute ?? 0} onChange={(e) => set({ minute: Number(e.target.value) })}>
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {String(m).padStart(2, '0')} 分
            </option>
          ))}
        </select>
      </div>
      {/* P0-2：经度——填了才启用真太阳时（calendar.ts toTrueSolarTime） */}
      <div className="field">
        <label>出生地经度（真太阳时，可选）</label>
        <input
          type="number"
          step="0.01"
          min="-180"
          max="180"
          placeholder="东经填正值，如北京 116.40；留空则按北京时间排盘"
          value={value.longitude ?? ''}
          onChange={(e) =>
            set({ longitude: e.target.value === '' ? undefined : Number(e.target.value) })
          }
        />
      </div>
      <div className="field">
        <label>出生城市（可选，档案备注）</label>
        <input value={value.place ?? ''} name="place" aria-label="出生地" placeholder="如：北京" onChange={(e) => set({ place: e.target.value })} />
      </div>
    </div>
  );
}