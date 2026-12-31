import * as THREE from "three"
import { models, K, type Model } from "./models"

/** Where one scene shows its model. `top` and `bottom` are its slot's edges in page pixels. */
export type Slot = {
  model: Model
  hero: boolean
  top: number
  bottom: number
}

const angles: Partial<Record<Model, number>> = {
  logo: 0.68,
  schizo: 0.4,
  maple: 0.42,
  camera: 0.3,
  mail: 0.42,
  wallets: 0.25,
  council: 0.55,
  airtype: 0.12,
}
const count = Math.max(...Object.values(models).map((m) => m.length))
const LIGHT = new THREE.Vector3(-14, 40, 26)
const LIGHT_DIR = LIGHT.clone().normalize()

export type Stage = ReturnType<typeof createStage>
export function createStage(
  canvas: HTMLCanvasElement,
  reduced: MediaQueryList,
) {
  if (
    !canvas.getContext("webgl2", { alpha: true, antialias: true }) &&
    !canvas.getContext("webgl", { alpha: true, antialias: true })
  )
    throw new Error("WebGL unavailable")
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera()
  const home = new THREE.Vector3(40, (40 / Math.SQRT2) * 1.15, 40)
  camera.position.copy(home)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  // Moving along this vector moves a model straight up the screen and changes nothing else.
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0xb9a28c, 2.1)
  scene.add(hemisphere)
  const sun = new THREE.DirectionalLight(0xffffff, 2.4)
  sun.castShadow = true
  sun.shadow.bias = -0.002
  sun.shadow.normalBias = 0.05
  scene.add(sun, sun.target)
  const shadowX = new THREE.Vector3(0, 1, 0).cross(LIGHT_DIR).normalize()
  const shadowY = LIGHT_DIR.clone().cross(shadowX)
  // One floor for the current model and one for the model the blocks are leaving.
  const floorMaterial = new THREE.ShadowMaterial({
    opacity: 0.2,
    depthWrite: false,
  })
  const floors = [0, 1].map(() => {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      floorMaterial,
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    floor.renderOrder = -1
    scene.add(floor)
    return floor
  })
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.95, 0.95, 0.95),
    new THREE.MeshStandardMaterial({ roughness: 0.55 }),
    count,
  )
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  scene.add(mesh)

  // Each block is a set of springs. They start from wherever the block is and keep its
  // speed, so a new target can arrive at any moment without a jump.
  // x, y, z, size, turn, screen offset (page px), scale, r, g, b
  const N = 10
  const [X, Y, Z, SIZE, TURN, OFFSET, SCALE, R] = [0, 1, 2, 3, 4, 5, 6, 7]
  const value = new Float64Array(count * N)
  const speed = new Float64Array(count * N)
  const target = new Float64Array(count * N)
  const queued = new Float64Array(count * N)
  const wait = new Float64Array(count).fill(-1)
  const STIFFNESS = 7.5

  let slot: Slot | undefined
  let narrow = false
  let width = 0,
    height = 0,
    unit = 1,
    top = 0
  let ratio = Math.min(devicePixelRatio, 2)
  let frame = 0,
    visible = false,
    settled = true,
    fallen = false,
    rebuildTimer = 0
  let yaw = 0,
    targetYaw = 0,
    angle = 0.42,
    framing = 0
  let clock = 0,
    previous = 0,
    slowFrames = 0
  let view = { scroll: 0, height: 1 }
  const color = new THREE.Color()

  function request() {
    // A narrow canvas can be left behind by a jump down the page, so it must be free to catch up.
    if (!frame && (visible || narrow) && !document.hidden)
      frame = requestAnimationFrame(draw)
  }
  function visibility() {
    if ((!visible && !narrow) || document.hidden) {
      cancelAnimationFrame(frame)
      frame = previous = 0
    } else request()
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    visibility()
  })
  observer.observe(canvas)
  document.addEventListener("visibilitychange", visibility)

  /** Pixels per block and the model's origin for a slot. Wide layouts frame the model with the camera instead. */
  function frameOf(s: Slot) {
    if (!narrow) return { y: 0, scale: 1 }
    const h = s.bottom - s.top
    const px = h / Math.max(36 - Number(s.hero), (35 * h) / width)
    return {
      y: s.top + h / 2 + (7 + 2.4 * Number(s.hero)) * px,
      scale: px / unit,
    }
  }

  function aim() {
    // The camera follows the canvas down the page, so blocks keep their place on the page.
    camera.position
      .copy(home)
      .addScaledVector(up, narrow ? -(top + height / 2) / unit : 0)
    camera.updateMatrixWorld()
  }
  function project() {
    if (!width || !height) return
    let vh = height / unit,
      x = 0,
      y = 0
    if (!narrow) {
      vh = Math.max(44 + 6 * framing, ((78 - 6 * framing) * height) / width)
      x = 0.23 + 0.05 * framing
      y = 8.64 + vh * 0.02
    }
    const vw = (vh * width) / height
    Object.assign(camera, {
      left: -vw / 2,
      right: vw / 2,
      top: vh / 2,
      bottom: -vh / 2,
      near: -400,
      far: 600,
    })
    camera.setViewOffset(
      width,
      height,
      -x * width,
      (-y / vh) * height,
      width,
      height,
    )
    camera.updateProjectionMatrix()
    aim()
  }

  /** Light the current model, and the one before it while blocks travel between them. */
  function light(from?: Slot) {
    if (!slot) return
    const a = frameOf(slot)
    let b = from ? frameOf(from) : a
    if (Math.abs(a.y - b.y) > view.height * 2) b = a
    const apart = Math.abs(a.y - b.y) / unit
    const middle = -(a.y + b.y) / 2 / unit
    const reach = (axis: THREE.Vector3) => (Math.abs(up.dot(axis)) * apart) / 2
    const [sx, sy, sz] = [reach(shadowX), reach(shadowY), reach(LIGHT_DIR)]
    sun.target.position.copy(up).multiplyScalar(narrow ? middle : 0)
    sun.position
      .copy(sun.target.position)
      .add(LIGHT)
      .addScaledVector(LIGHT_DIR, sz)
    Object.assign(sun.shadow.camera, {
      left: -34 - sx,
      right: 34 + sx,
      top: 40 + sy,
      bottom: -34 - sy,
      far: 110 + 2 * sz,
    })
    sun.shadow.camera.updateProjectionMatrix()
    ;[a, b].forEach((f, i) => {
      floors[i].position
        .copy(up)
        .multiplyScalar(narrow ? -f.y / unit : 0)
        .add(new THREE.Vector3(0, -0.5 * f.scale, 0))
      floors[i].visible = i === 0 || a !== b
    })
  }

  function setQueued(i: number, at: number, ...v: number[]) {
    v.forEach((n, k) => (queued[i * N + at + k] = n))
  }
  function send(i: number, delay: number) {
    wait[i] = delay
    settled = false
  }
  function snap() {
    value.set(queued)
    target.set(queued)
    speed.fill(0)
    wait.fill(-1)
    settled = true
  }

  /** Send every block to its place in the current slot's model. */
  function assemble(spread = 0.32) {
    if (!slot) return
    fallen = false
    const shape = models[slot.model]
    const f = frameOf(slot)
    const tallest = Math.max(...shape.map((q) => q[1])) || 1
    for (let i = 0; i < count; i++) {
      // Spare blocks shrink into the model and grow back out of it later.
      const q = shape[i % shape.length]
      color.setHex(q[3])
      setQueued(i, X, q[0], q[1], q[2], i < shape.length ? 1 : 0, 0)
      setQueued(i, OFFSET, f.y, f.scale, color.r, color.g, color.b)
      send(i, (q[1] / tallest) * spread + Math.random() * 0.16)
    }
    if (reduced.matches) snap()
    request()
  }
  function scatter() {
    if (!slot) return
    const f = frameOf(slot)
    const near = narrow ? [5, 9] : [12, 16]
    for (let i = 0; i < count; i++) {
      const turn = Math.random() * 2 * Math.PI
      const far = near[0] + Math.random() * near[1]
      color.setHex([K.o, K.t, K.d][Math.floor(Math.random() * 3)])
      setQueued(i, X, Math.cos(turn) * far, 0, Math.sin(turn) * far, 1, 0)
      setQueued(i, OFFSET, f.y, f.scale, color.r, color.g, color.b)
    }
    snap()
  }
  function fade() {
    canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 })
  }
  function knock() {
    if (!slot || reduced.matches) {
      fade()
      return
    }
    clearTimeout(rebuildTimer)
    if (!fallen) {
      fallen = true
      for (let i = 0; i < count; i++) {
        const turn = Math.random() * Math.PI * 2
        const far = narrow ? 5 + Math.random() * 9 : 9 + Math.random() * 13
        for (let k = 0; k < N; k++)
          queued[i * N + k] =
            wait[i] < 0 ? target[i * N + k] : queued[i * N + k]
        queued[i * N + X] = Math.cos(turn) * far
        queued[i * N + Y] = 0
        queued[i * N + Z] = Math.sin(turn) * far
        queued[i * N + TURN] = Math.random() * 6
        // A push upwards changes the block's speed, never its place.
        speed[i * N + Y] += 60 + Math.random() * 110
        send(i, Math.random() * 0.1)
      }
      request()
    }
    rebuildTimer = window.setTimeout(() => assemble(), 1400)
  }

  function step(dt: number) {
    let busy = false
    const decay = Math.exp(-STIFFNESS * dt)
    for (let i = 0; i < count; i++) {
      if (wait[i] >= 0) {
        busy = true
        wait[i] -= dt
        if (wait[i] < 0)
          for (let k = i * N; k < i * N + N; k++) target[k] = queued[k]
      }
      for (let k = i * N; k < i * N + N; k++) {
        const gap = value[k] - target[k]
        const push = (speed[k] + STIFFNESS * gap) * dt
        value[k] = target[k] + (gap + push) * decay
        speed[k] = (speed[k] - STIFFNESS * push) * decay
        const small = k % N === OFFSET ? 0.05 : 0.002
        if (Math.abs(value[k] - target[k]) > small) busy = true
      }
    }
    if (!busy) {
      value.set(target)
      speed.fill(0)
      settled = true
    }
  }
  const matrix = new THREE.Matrix4()
  function pose() {
    const turn =
      angle + yaw + (reduced.matches ? 0 : Math.sin(clock * 0.5) * 0.09)
    const c = Math.cos(turn),
      s = Math.sin(turn)
    for (let i = 0; i < count; i++) {
      const k = i * N
      const scale = value[k + SCALE]
      const size = Math.max(value[k + SIZE] * scale, 0.0001)
      const x = value[k + X] * scale,
        z = value[k + Z] * scale
      const lift = narrow ? -value[k + OFFSET] / unit : 0
      const own = turn + value[k + TURN]
      const oc = Math.cos(own) * size,
        os = Math.sin(own) * size
      matrix.set(
        oc,
        0,
        os,
        x * c + z * s + up.x * lift,
        0,
        size,
        0,
        value[k + Y] * scale + up.y * lift,
        -os,
        0,
        oc,
        z * c - x * s + up.z * lift,
        0,
        0,
        0,
        1,
      )
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(
        i,
        color.setRGB(value[k + R], value[k + R + 1], value[k + R + 2]),
      )
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
  }

  /** Narrow screens: move the canvas a long way at once, and rarely. The browser scrolls it the rest of the time. */
  function follow() {
    const room = Math.max(0, height - view.height)
    const limit = Math.max(0, canvas.parentElement!.clientHeight - height)
    if (
      view.scroll < top + 40 ||
      view.scroll + view.height > top + height - 40
    ) {
      // Leave more canvas ahead of the scroll, with room for a reversal.
      const margin = Math.min(80, room / 2)
      const behind = view.scroll < top + 40 ? room - margin : margin
      const next = Math.min(limit, Math.max(0, Math.round(view.scroll - behind)))
      if (next !== top) {
        top = next
        canvas.style.transform = `translate3d(0,${top}px,0)`
        aim()
      }
    }
  }

  function draw(ms: number) {
    frame = 0
    if (!slot || !width) return
    const gap = previous ? (ms - previous) / 1000 : 1 / 60
    previous = ms
    // After a stall, carry on from the same place rather than skipping ahead.
    const dt = Math.min(gap, 1 / 30)
    clock += dt
    if (narrow) follow()
    if (!settled) step(dt)
    const glide = (k: number) => (reduced.matches ? 1 : 1 - Math.exp(-k * dt))
    yaw += (targetYaw - yaw) * glide(6)
    angle += ((angles[slot.model] ?? 0) - angle) * glide(5)
    const hero = Number(slot.hero)
    if (!narrow && framing !== hero) {
      framing += (hero - framing) * glide(6)
      if (Math.abs(framing - hero) < 0.001) framing = hero
      project()
    }
    if (gap > 0.024 && gap < 0.25) slowFrames++
    else slowFrames = Math.max(0, slowFrames - 1)
    if (slowFrames > 45 && ratio > 1.5 && settled) {
      // Sharpness changes only at rest, and in the same frame as the next picture.
      ratio = 1.5
      renderer.setPixelRatio(ratio)
      slowFrames = 0
    }
    pose()
    renderer.render(scene, camera)
    const away =
      narrow &&
      settled &&
      (slot.bottom < view.scroll - 80 ||
        slot.top > view.scroll + view.height + 80)
    if (!reduced.matches && !away) request()
    else previous = 0
  }

  let drag:
    { x: number; y: number; start: number; distance: number } | undefined
  const events = new AbortController()
  const options = { signal: events.signal }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isPrimary || e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      drag = { x: e.clientX, y: e.clientY, start: targetYaw, distance: 0 }
    },
    options,
  )
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!drag || !e.isPrimary) return
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      drag.distance = Math.max(drag.distance, Math.hypot(dx, dy))
      if (Math.abs(dx) > Math.abs(dy) && drag.distance >= 6) {
        targetYaw = drag.start + dx * 0.012
        request()
      }
    },
    options,
  )
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (
        e.isPrimary &&
        drag &&
        drag.distance < 6 &&
        Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6
      )
        knock()
      drag = undefined
    },
    options,
  )
  canvas.addEventListener(
    "pointercancel",
    () => {
      drag = undefined
    },
    options,
  )
  reduced.addEventListener("change", () => assemble(), options)

  return {
    wake: request,
    look(scroll: number, viewHeight: number) {
      view = { scroll, height: viewHeight }
    },
    /** Call when the page's layout changes, never while scrolling. */
    layout(isNarrow: boolean, slotNow: Slot) {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h) return
      const reshaped = w !== width || isNarrow !== narrow
      const resized = reshaped || h !== height
      const same = slot && slot.model === slotNow.model
      const before = slot && width ? frameOf(slot) : undefined
      if (resized) {
        width = w
        height = h
        narrow = isNarrow
        unit = narrow ? w / 35 : 1
        renderer.setPixelRatio(ratio)
        renderer.setSize(w, h, false)
        const size = narrow ? 2048 : 1024
        if (sun.shadow.mapSize.x !== size) {
          sun.shadow.mapSize.set(size, size)
          sun.shadow.map?.dispose()
          sun.shadow.map = null
        }
        if (!narrow) {
          top = 0
          canvas.style.transform = ""
        } else if (reshaped) top = -1e6
        project()
      }
      // A new model is a change of shape, which show() animates.
      if (slot && (same || reshaped)) {
        slot = slotNow
        const now = frameOf(slot)
        if (reshaped) {
          assemble()
          snap()
        } else if (before) {
          // The page moved the model, so its blocks move with it and keep going.
          const grow = now.scale / before.scale
          for (const list of [value, target, queued])
            for (let k = 0; k < list.length; k += N) {
              list[k + OFFSET] += now.y - before.y
              list[k + SCALE] *= grow
            }
        }
        light()
      }
      if (resized) {
        // Resizing clears the canvas, so draw again before the browser paints.
        cancelAnimationFrame(frame)
        draw(performance.now())
      } else request()
    },
    show(next: Slot) {
      if (slot && slot.model === next.model && slot.top === next.top) return
      clearTimeout(rebuildTimer)
      const last = slot
      slot = next
      targetYaw = 0
      if (!last) {
        framing = Number(next.hero)
        project()
        scatter()
        light()
        assemble(0.9)
        return
      }
      light(last)
      if (reduced.matches) fade()
      assemble()
    },
    light(dark: boolean) {
      floorMaterial.opacity = dark ? 0.42 : 0.2
      hemisphere.intensity = dark ? 1.75 : 2.1
      sun.intensity = dark ? 2.6 : 2.4
      request()
    },
    dispose() {
      events.abort()
      clearTimeout(rebuildTimer)
      cancelAnimationFrame(frame)
      document.removeEventListener("visibilitychange", visibility)
      observer.disconnect()
      mesh.dispose()
      mesh.geometry.dispose()
      mesh.material.dispose()
      sun.shadow.dispose()
      floors.forEach((floor) => floor.geometry.dispose())
      floorMaterial.dispose()
      renderer.dispose()
    },
  }
}
