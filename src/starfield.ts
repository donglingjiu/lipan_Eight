/* starfield.ts —— Canvas 动态星空：闪烁星群 + 金色流星
   自挂载（body 末尾，zIndex 0，位于 .app 之下）；零依赖；reduced-motion 自动降级 */
const cv = document.createElement('canvas')
cv.setAttribute('aria-hidden', 'true')
cv.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0'
document.body.appendChild(cv)
const ctx = cv.getContext('2d')!
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const dpr = Math.min(devicePixelRatio || 1, 2)

type Star = { x: number; y: number; r: number; p: number; s: number; g: boolean }
type Meteor = { x: number; y: number; vx: number; vy: number; life: number; max: number }
let stars: Star[] = []
let meteors: Meteor[] = []
let nextMeteor = performance.now() + 2200

function resize() {
  cv.width = innerWidth * dpr
  cv.height = innerHeight * dpr
  cv.style.width = innerWidth + 'px'
  cv.style.height = innerHeight + 'px'
  const n = Math.round((innerWidth * innerHeight) / 9000)
  stars = Array.from({ length: n }, () => ({
    x: Math.random() * cv.width, y: Math.random() * cv.height,
    r: (Math.random() * 1.1 + 0.4) * dpr,
    p: Math.random() * Math.PI * 2,
    s: Math.random() * 0.9 + 0.35,
    g: Math.random() < 0.18,
  }))
}
resize()
addEventListener('resize', resize)

const WHITE = '231,231,229', GOLD = '212,176,106', GOLD_HI = '240,217,168'

function tick(t: number) {
  ctx.clearRect(0, 0, cv.width, cv.height)
  for (const st of stars) {
    const a = 0.22 + 0.5 * (0.5 + 0.5 * Math.sin((t / 1000) * st.s + st.p))
    ctx.beginPath()
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2)
    ctx.fillStyle = st.g ? 'rgba(' + GOLD + ',' + a + ')' : 'rgba(' + WHITE + ',' + a + ')'
    ctx.fill()
  }
  if (t > nextMeteor) {
    nextMeteor = t + 3500 + Math.random() * 6000
    meteors.push({
      x: cv.width * (0.15 + Math.random() * 0.7), y: -20 * dpr,
      vx: -(2 + Math.random() * 2.5) * dpr, vy: (3.5 + Math.random() * 2) * dpr,
      life: 0, max: 70 + Math.random() * 40,
    })
  }
  meteors = meteors.filter((m) => m.life < m.max && m.y < cv.height + 60)
  for (const m of meteors) {
    m.x += m.vx; m.y += m.vy; m.life++
    const fade = 1 - m.life / m.max
    const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 14, m.y - m.vy * 14)
    grad.addColorStop(0, 'rgba(' + GOLD + ',' + 0.8 * fade + ')')
    grad.addColorStop(1, 'rgba(' + GOLD + ',0)')
    ctx.strokeStyle = grad
    ctx.lineWidth = 1.6 * dpr
    ctx.beginPath()
    ctx.moveTo(m.x, m.y)
    ctx.lineTo(m.x - m.vx * 14, m.y - m.vy * 14)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(m.x, m.y, 1.6 * dpr, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(' + GOLD_HI + ',' + 0.9 * fade + ')'
    ctx.fill()
  }
  if (!reduced) requestAnimationFrame(tick)
}
if (reduced) tick(0)
else requestAnimationFrame(tick)

export {}