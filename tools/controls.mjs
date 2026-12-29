// Run in the local game document after opening the desired scene and letting transitions settle.
// Only controls in the current scroll viewport are candidates for pointer hits.
export function inspectVisibleControls() {
  const active = [...document.querySelectorAll('button,input,.stick')].filter(
    (e) => !e.closest('[inert]') && !e.disabled && e.offsetWidth && e.offsetHeight
  )
  const bad = [],
    tiny = [],
    text = [],
    outside = [],
    points = []
  for (const el of active) {
    const rect = el.getBoundingClientRect(),
      cx = rect.left + rect.width * 0.5,
      cy = rect.top + rect.height * 0.5
    const sc = el.closest('.scroll'),
      sr = sc?.getBoundingClientRect()
    const tag = el.ariaLabel || el.dataset.act || el.dataset.control || el.textContent.slice(0, 32)
    if (sr && (cy < sr.top || cy > sr.bottom)) continue
    if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) {
      outside.push(tag)
      continue
    }
    if (rect.width < 43.95 || rect.height < 43.95) tiny.push(tag)
    const hit = document.elementFromPoint(cx, cy)
    if (!el.contains(hit) && hit !== el && !el.matches('.dim')) bad.push(tag)
    if (el.scrollWidth - el.clientWidth > 3 && !el.matches('input')) text.push(tag)
    points.push(tag)
  }
  return {
    n: points.length,
    bad,
    tiny,
    text,
    outside,
    scrolls: [...document.querySelectorAll('.scroll')]
      .filter((el) => el.scrollWidth > el.clientWidth + 3)
      .map((e) => [e.id, e.scrollWidth - e.clientWidth]),
    title: document.querySelector('h2')?.textContent || document.getElementById('app')?.dataset.page,
  }
}
