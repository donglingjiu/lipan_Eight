import type { Profile } from '../services/profiles';
const HOURS = Array.from({ length: 24 }, (_, i) => i);
export default function ProfileInput({ value, onChange }: {
  value: Partial<Profile>;
  onChange: (next: Partial<Profile>) => void;
}) {
  const set = (patch: Partial<Profile>) => onChange({ ...value, ...patch });
  return (
    <div className="profile-input">
      <div className="field"><label>姓名（可选）</label>
        <input value={value.name ?? ''} placeholder="用于档案区分" onChange={(e) => set({ name: e.target.value })} />
      </div>
      <div className="field"><label>性别</label>
        <select value={value.gender ?? '男'} onChange={(e) => set({ gender: e.target.value as '男' | '女' })}>
          <option>男</option><option>女</option>
        </select>
      </div>
      <div className="field"><label>历法</label>
        <select value={value.cal ?? 'solar'} onChange={(e) => set({ cal: e.target.value as 'solar' | 'lunar' })}>
          <option value="solar">公历</option><option value="lunar">农历</option>
        </select>
      </div>
      <div className="field"><label>出生日期</label>
        <input type="date" value={value.date ?? '1990-01-01'} onChange={(e) => set({ date: e.target.value })} />
      </div>
      <div className="field"><label>时辰（24小时制）</label>
        <select value={value.hour ?? 12} onChange={(e) => set({ hour: Number(e.target.value) })}>
          {HOURS.map((h) => <option key={h} value={h}>{String(h).padStart(2, '0')} 时</option>)}
        </select>
      </div>
    </div>
  );
}