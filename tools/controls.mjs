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

// Run once per size on an isolated local game at the home screen. This only
// follows the visible UI. Existing saves are resumed, never replaced.
export async function inspectLocalJourney() {
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) throw Error('Use a local test profile')
  const actions = (name) =>
    [...document.querySelectorAll('[data-act="' + name + '"]')].filter(
      (el) => el.offsetHeight && !el.disabled && !el.closest('[inert]')
    )
  const click = (...names) => {
    for (const name of names) {
      const el = actions(name)[0]
      if (!el) throw Error('Unavailable button ' + name)
      el.click()
    }
  }
  const results = []
  async function checkScroll(name) {
    const body = document.querySelector('#dialog-body')
    const tabs = document.querySelector('.modal .chips')
    if (!body || !tabs || tabs.getBoundingClientRect().bottom > body.getBoundingClientRect().top)
      throw Error('Filters cover scrollable content in ' + name)
    const bottom = body.scrollHeight - body.clientHeight
    if (!bottom) return
    for (const offset of new Set([Math.min(183, bottom), Math.min(218, bottom), bottom])) {
      body.scrollTop = offset
      await check(name + '@' + offset)
    }
    body.scrollTop = 0
  }
  async function check(name, ...steps) {
    click(...steps)
    if (actions('agree').length) click('agree')
    await new Promise((done) => setTimeout(done, 360))
    const result = inspectVisibleControls()
    if (!result.n) throw Error('No controls on ' + name)
    results.push({ name, size: innerWidth + 'x' + innerHeight, ...result })
  }
  if (document.querySelector('#app')?.dataset.page !== 'home' || document.querySelector('[role=dialog]'))
    throw Error('Start at the home screen')
  await check('home')
  for (const name of ['weather', 'guide', 'medals', 'rank', 'settings']) {
    await check(name, name)
    if (name === 'guide') await checkScroll(name)
    click('back')
  }
  for (const name of ['lobby', 'atlas', 'gear']) {
    await check(name, name)
    click('home')
  }
  await check('quick', 'quick')
  const initial = document.querySelector('.challenge.chosen')?.dataset.mode
  await check('browsed', 'browse:1')
  if (initial === document.querySelector('.challenge.chosen')?.dataset.mode)
    throw Error('Preview did not advance')
  await check('hud', 'begin:1')
  await check('pause', 'pause')
  click('continue')
  for (const name of ['body', 'inventory', 'map']) {
    await check(name, name)
    if (name === 'inventory') {
      await checkScroll(name)
      await check('tools', 'tab:4')
      await checkScroll('tools')
    }
    click('back')
  }
  click('pause', 'home')
  if (actions('resume').length) click('resume')
  else click('gear', 'depart')
  await check('journey')
  await check('journeyPause', 'pause')
  click('home')
  return results
}
