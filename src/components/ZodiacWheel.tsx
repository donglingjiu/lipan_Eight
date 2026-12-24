/* ZodiacWheel.tsx —— 黄道星盘轮（SVG 图腾）
   十二地支金字环 + 72 刻度 + 内接十二边形 + 子午卯酉十字 + 中心四芒星
   framer-motion：常态 90s 缓旋；spinning=true 时 2.6s 快旋（开盘仪式） */
import { motion } from 'framer-motion';

const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const CX = 200, CY = 200;

function polar(r: number, deg: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
}

export default function ZodiacWheel({ spinning = false }: { spinning?: boolean }) {
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5);
  const major12 = Array.from({ length: 12 }, (_, i) => i * 30);
  const poly = major12.map((d) => polar(132, d));
  const cross = [0, 90, 180, 270];

  return (
    <svg viewBox="0 0 400 400" role="img" aria-label="黄道星盘轮">
      <defs>
        <linearGradient id="zwGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0d9a8" />
          <stop offset="0.55" stopColor="#d4b06a" />
          <stop offset="1" stopColor="#9c7c3f" />
        </linearGradient>
      </defs>
      <motion.g
        style={{ transformOrigin: '200px 200px' }}
        animate={{ rotate: 360 }}
        transition={spinning
          ? { duration: 2.6, repeat: Infinity, ease: 'linear' }
          : { duration: 90, repeat: Infinity, ease: 'linear' }}
      >
        <circle cx={CX} cy={CY} r="192" fill="none" stroke="rgba(212,176,106,.30)" strokeWidth="1" />
        <circle cx={CX} cy={CY} r="164" fill="none" stroke="rgba(212,176,106,.45)" strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r="132" fill="none" stroke="rgba(212,176,106,.22)" strokeWidth="0.8" />
        {ticks.map((d) => {
          const a = polar(164, d);
          const b = polar(d % 30 === 0 ? 152 : 158, d);
          return (
            <line key={'t' + d} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              stroke="rgba(212,176,106,.35)" strokeWidth={d % 30 === 0 ? 1.6 : 0.8} />
          );
        })}
        {BRANCHES.map((c, i) => {
          const p = polar(178, i * 30);
          return (
            <text key={c} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central"
              fontSize="22" fill="url(#zwGold)" style={{ fontFamily: 'var(--serif)' }}>
              {c}
            </text>
          );
        })}
        <polygon points={poly.map((p) => p.x + ',' + p.y).join(' ')}
          fill="none" stroke="rgba(212,176,106,.28)" strokeWidth="1" />
        {cross.map((d) => {
          const a = polar(120, d);
          const b = polar(24, d);
          return (
            <line key={'c' + d} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              stroke="rgba(212,176,106,.16)" strokeWidth="0.9" />
          );
        })}
        <text x={CX} y={CY} textAnchor="middle" dominantBaseline="central" fontSize="26"
          fill="#e8c98a" style={{ filter: 'drop-shadow(0 0 10px rgba(212,176,106,.6))' }}>
          ✦
        </text>
      </motion.g>
    </svg>
  );
}