// Run against npm run build && npm start with Chrome and an external Playwright installation.
// NODE_PATH=/path/to/node_modules node scripts/check-block-motion.cjs http://localhost:3000
const { chromium } = require("playwright")
const base = process.argv[2] || "http://localhost:3000"
const assert = require("node:assert/strict")
const failures = []
function check(ok, label) {
  if (!ok) failures.push(label)
}
function install() {
  let seed = 42
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const realNow = performance.now.bind(performance),
    rect = Element.prototype.getBoundingClientRect
  let clock = 0,
    id = 0,
    reading = false,
    stats,
    mesh,
    camera,
    renders = 0
  const callbacks = new Map(),
    timers = new Map()
  const raf = window.requestAnimationFrame.bind(window)
  const timeout = window.setTimeout.bind(window),
    clear = window.clearTimeout.bind(window)
  window.setTimeout = (fn, ms, ...args) => {
    if (ms !== 1400 && ms !== 1500) return timeout(fn, ms, ...args)
    const key = -++id
    timers.set(key, { fn, at: clock + ms })
    return key
  }
  window.clearTimeout = (k) => (k < 0 ? timers.delete(k) : clear(k))
  performance.now = () => clock
  window.requestAnimationFrame = (f) => {
    callbacks.set(++id, f)
    return id
  }
  window.cancelAnimationFrame = (k) => callbacks.delete(k)
  Element.prototype.getBoundingClientRect = function () {
    if (reading) stats.rects++
    return rect.call(this)
  }
  const width = Object.getOwnPropertyDescriptor(
    Element.prototype,
    "clientWidth",
  )
  Object.defineProperty(Element.prototype, "clientWidth", {
    ...width,
    get() {
      if (reading) stats.widths++
      return width.get.call(this)
    },
  })
  for (const key of ["width", "height"]) {
    const prop = Object.getOwnPropertyDescriptor(
      HTMLCanvasElement.prototype,
      key,
    )
    Object.defineProperty(HTMLCanvasElement.prototype, key, {
      ...prop,
      set(v) {
        if (reading) stats.resizes++
        prop.set.call(this, v)
      },
    })
  }
  const draw = WebGLRenderingContext.prototype.drawArrays
  WebGLRenderingContext.prototype.drawArrays = function (...args) {
    if (reading && this.canvas.closest(".sky")) stats.sky++
    if (window.paint) return draw.apply(this, args)
  }
  // Only the geometry pass bypasses GPU submission. Timing and photos use real rendering.
  window.captureScene = (scene, cam) => {
    if (!mesh)
      scene.traverse((o) => {
        if (o.isInstancedMesh) mesh = o
      })
    camera = cam
    renders++
    if (!window.paint) {
      scene.updateMatrixWorld()
      cam.updateMatrixWorld()
      return true
    }
    return false
  }
  const canvas = () => document.querySelector(".blocks")
  function positions() {
    if (!mesh) return []
    const box = rect.call(canvas()),
      m = mesh.instanceMatrix.array,
      pts = []
    const projection = camera.projectionMatrix
      .clone()
      .multiply(camera.matrixWorldInverse)
      .multiply(mesh.matrixWorld)
    const p = camera.position.clone()
    for (let i = 0; i < mesh.count; i++) {
      const j = i * 16
      if (Math.hypot(m[j], m[j + 1], m[j + 2]) < 0.001) continue
      p.set(m[j + 12], m[j + 13], m[j + 14]).applyMatrix4(projection)
      pts[i] = [
        box.left + ((1 + p.x) * box.width) / 2,
        scrollY + box.top + ((1 - p.y) * box.height) / 2,
      ]
    }
    return pts
  }
  function reset() {
    stats = {
      rects: 0,
      widths: 0,
      resizes: 0,
      sky: 0,
      moves: 0,
      worst: 0,
      blank: 0,
      times: [],
    }
  }
  reset()
  function tick(y, measure = true) {
    const lastY = scrollY
    const before = measure ? positions() : null,
      style = canvas()?.style,
      prior = style?.transform
    clock += 16.7
    if (y != null) scrollTo({ top: y, behavior: "instant" })
    reading = true
    const start = realNow()
    if (y != null) dispatchEvent(new Event("scroll"))
    for (const [key, t] of timers)
      if (clock >= t.at) {
        timers.delete(key)
        t.fn()
      }
    const jobs = [...callbacks.values()]
    callbacks.clear()
    for (const job of jobs) job(clock)
    stats.times.push(realNow() - start)
    reading = false
    if (prior !== style?.transform) stats.moves++
    if (!before) return
    const after = positions()
    let visible = 0
    after.forEach(([x, y], i) => {
      if (y >= scrollY && y < scrollY + innerHeight && x >= 0 && x < innerWidth)
        visible++
      const old = before[i]
      // Compare the union of instances on screen at either end of the frame.
      const onScreen = (px, py, top) =>
        px >= 0 && px < innerWidth && py >= top && py < top + innerHeight
      if (old && (onScreen(x, y, scrollY) || onScreen(old[0], old[1], lastY)))
        stats.worst = Math.max(stats.worst, Math.hypot(x - old[0], y - old[1]))
    })
    if (!visible) stats.blank++
  }
  function run(n, y) {
    for (let i = 0; i < n; i++) tick(y, false)
  }
  function sweep(speed) {
    const end = document.documentElement.scrollHeight - innerHeight
    reset()
    for (let y = 0; y < end; y += speed) tick(y)
    for (let y = end; y >= 0; y -= speed) tick(y)
    tick(0)
    return report()
  }
  function report() {
    const { times, ...rest } = stats
    return {
      ...rest,
      frames: times.length,
      p95: times.slice().sort((a, b) => a - b)[
        Math.ceil(0.95 * times.length) - 1
      ],
    }
  }
  window.test = {
    raf,
    realNow,
    tick,
    reset,
    report,
    sweep,
    run,
    positions,
    get renders() {
      return renders
    },
    realFrame: () => new Promise((r) => raf(() => raf(() => r()))),
  }
}
async function main() {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 402, height: 750 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    })
    page.on("pageerror", (err) => failures.push(String(err)))
    await page.addInitScript(install)
    // Observe the renderer in the served bundle, without instrumenting production files.
    await page.route("**/*.js", async (route) => {
      const response = await route.fetch()
      const body = (await response.text()).replace(
        /this\.render=function\((\w+),(\w+)\)\{(?=.{0,110}THREE.WebGLRenderer.render:)/,
        "$&if(window.captureScene($1,$2))return;",
      )
      await route.fulfill({ response, body })
    })
    const evaluate = (fn, arg) => page.evaluate(fn, arg)
    async function load(path = "/") {
      await page.goto(base + path)
      await page.waitForSelector(".sky")
      await evaluate(async () => {
        await document.fonts.ready
        await test.realFrame()
        test.run(3)
      })
      await page.waitForSelector(".has-model", { timeout: 12000 })
      if (path === "/")
        await evaluate(async () => {
          await test.realFrame()
          test.run(180)
          await test.realFrame()
          test.run(3)
        })
      else await evaluate(() => test.run(1))
      assert(await evaluate(() => test.renders > 0), "renderer hook missing")
    }
    await load()
    for (const speed of [8, 60]) {
      const r = await page.evaluate((s) => test.sweep(s), speed)
      console.log("sweep", speed, r)
      check(r.worst <= (speed === 8 ? 75 : 150), "jump " + speed)
      if (speed === 8)
        check(
          !r.rects && !r.widths && !r.sky && !r.resizes && r.moves < 30,
          "scroll work",
        )
      await evaluate(() => test.run(180, 0))
    }
    const cdp = await page.context().newCDPSession(page)
    await evaluate(() => {
      window.paint = true
      test.tick(0, false)
    })
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
    await evaluate(() => test.reset())
    for (let i = 0; i < 180; i += 10)
      await page.evaluate((offset) => {
        for (let j = 1; j <= 10; j++) test.tick(8 * (offset + j), false)
      }, i)
    const timing = await evaluate(() => test.report())
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 })
    console.log("4x real render", timing)
    check(timing.p95 < 8, "frame budget")
    await evaluate(() => {
      window.paint = false
      test.run(180, 0)
    })
    if (process.env.SWEEPS_ONLY) {
      assert.deepEqual(failures, [])
      return
    }
    const interruptions = await evaluate(async () => {
      const { tick, reset, report, run } = test
      const c = document.querySelector(".blocks")
      const tap = () => {
        c.dispatchEvent(
          new PointerEvent("pointerdown", { isPrimary: true, pointerId: 1 }),
        )
        c.dispatchEvent(
          new PointerEvent("pointerup", { isPrimary: true, pointerId: 1 }),
        )
      }
      reset()
      for (const y of [345, 0, 345]) for (let i = 0; i < 24; i++) tick(y)
      tap()
      for (let i = 0; i < 12; i++) tick()
      tap()
      tap()
      for (let i = 0; i < 195; i++) tick()
      const first = report()
      const more = document.querySelector("#more")
      run(180, more.offsetTop)
      reset()
      for (const btn of [...document.querySelectorAll(".pick button")].slice(
        1,
        4,
      )) {
        btn.click()
        await test.realFrame()
        for (let i = 0; i < 22; i++) tick()
      }
      for (let i = 0; i < 155; i++) tick()
      return [first.worst, report().worst]
    })
    console.log("interruptions", interruptions)
    check(
      interruptions.every((n) => n <= 75),
      "interruption",
    )
    await evaluate(() => test.run(180, 0))
    async function destination(hash, count) {
      const result = await page.evaluate(async (hash) => {
        if (hash) {
          document.querySelector('.tabs a[href="' + hash + '"]').click()
          await test.realFrame()
        }
        // Native smooth anchor scrolling uses real time. Step the springs alongside it.
        const start = test.realNow()
        let n = 0
        while (n < 175) {
          await new Promise(test.raf)
          while (n < 175 && n * 16.7 <= test.realNow() - start) {
            test.tick(null, false)
            n++
          }
        }
        const pts = test.positions().filter(Boolean)
        return [
          pts.length,
          pts.filter(
            ([x, y]) =>
              x >= 0 &&
              x < innerWidth &&
              y >= scrollY &&
              y < scrollY + innerHeight,
          ).length,
          scrollY,
        ]
      }, hash)
      console.log(hash || "direct", result)
      check(result[0] === count && result[1] > 0, "navigation " + hash)
    }
    for (const [hash, count] of Object.entries({
      "#council": 1077,
      "#photos": 1194,
      "#writing": 1194,
      "#contact": 878,
    }))
      await destination(hash, count)
    await page.goto("about:blank")
    await load("/#contact")
    await destination("", 878)
    await page.goto("about:blank")
    await load()
    await evaluate(() => test.run(180, 0))
    for (const [height, y] of [
      [830, 100],
      [750, 380],
    ]) {
      await evaluate((y) => {
        test.run(20, y)
        window.old = test.positions()
        window.slot = document.querySelector(
          (y > 200 ? "#council" : "#top") + " .model-slot",
        )
        window.origin = slot.getBoundingClientRect().top + scrollY
      }, y)
      await page.setViewportSize({ width: 402, height })
      const result = await evaluate(async () => {
        await test.realFrame()
        const delta = slot.getBoundingClientRect().top + scrollY - origin
        let peak = 0
        test.positions().forEach(([x, y], i) => {
          if (old[i])
            peak = Math.max(
              peak,
              Math.hypot(x - old[i][0], y - old[i][1] - delta),
            )
        })
        test.reset()
        for (let i = 0; i < 25; i++) test.tick(scrollY + 1)
        return [peak, test.report()]
      })
      console.log("resize", height, result)
      check(
        result[0] <= 75 && result[1].worst <= 75 && !result[1].blank,
        "resize " + height,
      )
    }
    for (const [width, height] of [
      [750, 402],
      [402, 750],
    ]) {
      await page.setViewportSize({ width, height })
      check(
        await evaluate(async () => {
          await test.realFrame()
          test.run(180, 0)
          return test
            .positions()
            .some(
              ([x, y]) => x > 0 && x < innerWidth && y > 0 && y < innerHeight,
            )
        }),
        "rotation " + width,
      )
    }
    if (process.env.PICTURES) {
      await evaluate(() => {
        window.paint = true
        test.tick(0, false)
      })
      await page.setViewportSize({ width: 402, height: 751 })
      await evaluate(async () => {
        await test.realFrame()
        test.tick(0, false)
      })
      await page.setViewportSize({ width: 402, height: 750 })
      await evaluate(async () => {
        await test.realFrame()
        test.tick(0, false)
      })
      for (const [n, y] of [
        [0, 0],
        [6, 175],
        [10, 254],
        [13, 354],
        [14, 466],
        [32, 650],
      ]) {
        await page.evaluate(
          ([n, y]) => {
            window.paint = false
            test.run(n, y)
            window.paint = true
            test.tick(y, false)
          },
          [n, y],
        )
        await page.screenshot({
          path: process.env.PICTURES + "/" + y + ".jpg",
          quality: 88,
          scale: "css",
        })
      }
    }
    await evaluate(() => {
      window.paint = false
      test.run(180, 0)
    })
    // Real pointer events verify that spinning does not trigger a knockdown.
    const initial = await evaluate(() => test.positions())
    await page.mouse.move(160, 310)
    await page.mouse.down()
    await page.mouse.move(260, 310, { steps: 6 })
    await page.mouse.up()
    await evaluate(() => test.run(60))
    const spun = await evaluate(() => test.positions())
    // A cube near the rotation axis can stay almost still. Check the whole logo.
    const travel = spun.flatMap((point, i) =>
      point && initial[i] ? [Math.abs(point[0] - initial[i][0])] : [],
    )
    console.log("Drag max horizontal travel", Math.max(...travel))
    check(Math.max(...travel) > 40, "drag")
    await evaluate(() => (window.beforeTap = test.positions()[0][1]))
    await page.touchscreen.tap(160, 310)
    await evaluate(() => test.run(30))
    check(
      await evaluate(
        () => Math.abs(test.positions()[0][1] - window.beforeTap) > 10,
      ),
      "tap",
    )
    await evaluate(() => test.run(240))
    await page.emulateMedia({ reducedMotion: "reduce" })
    await evaluate(async () => {
      await test.realFrame()
      test.run(5)
      test.tick(750, false)
    })
    const still = await evaluate(() => test.positions())
    await evaluate(() => test.run(120))
    assert.equal(still.filter(Boolean).length, 1077)
    assert.deepEqual(await evaluate(() => test.positions()), still)
    console.log("Drag, tap and reduced motion checked")
  } finally {
    await browser.close()
  }
  assert.deepEqual(failures, [])
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
