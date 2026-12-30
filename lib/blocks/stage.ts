import * as THREE from "three"
import { models, K, type Model } from "./models"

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
const ease = (k: number) =>
  k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2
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
  const scene = new THREE.Scene(),
    group = new THREE.Group()
  scene.add(group)
  const camera = new THREE.OrthographicCamera()
  camera.position.set(40, (40 / Math.SQRT2) * 1.15, 40)
  camera.lookAt(0, 0, 0)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a28c, 2.1))
  const sun = new THREE.DirectionalLight(0xffffff, 2.4)
  sun.position.set(-14, 40, 26)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, {
    left: -34,
    right: 34,
    top: 40,
    bottom: -34,
    far: 110,
  })
  sun.shadow.bias = -0.002
  sun.shadow.normalBias = 0.05
  scene.add(sun)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.ShadowMaterial({ opacity: 0.2 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  floor.position.y = -0.5
  group.add(floor)
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.95, 0.95, 0.95),
    new THREE.MeshStandardMaterial({ roughness: 0.55 }),
    count,
  )
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  group.add(mesh)
  const cube = new THREE.Object3D()
  const blocks = Array.from({ length: count }, () => {
    const angle = Math.random() * 2 * Math.PI
    const radius =
      innerWidth < 840 ? 5 + Math.random() * 9 : 12 + Math.random() * 16
    return {
      position: new THREE.Vector3(
        Math.cos(angle) * radius,
        0,
        Math.sin(angle) * radius,
      ),
      from: new THREE.Vector3(),
      to: new THREE.Vector3(),
      color: new THREE.Color([K.o, K.t, K.d][Math.floor(Math.random() * 3)]),
      fromColor: new THREE.Color(),
      toColor: new THREE.Color(),
      size: 1,
      fromSize: 1,
      toSize: 1,
      rotation: 0,
      fromRotation: 0,
      toRotation: 0,
      start: 0,
      duration: 1,
      arc: 0,
    }
  })
  let model: Model = "logo",
    hero = false,
    first = true
  let width = 0,
    height = 0,
    ratio = Math.min(devicePixelRatio, 2)
  let frame = 0,
    visible = false,
    moving = false,
    rebuildTimer = 0
  let yaw = 0,
    targetYaw = 0,
    angle = 0.42
  let previousTime = 0,
    slowFrames = 0
  function request() {
    if (!frame && visible && !document.hidden)
      frame = requestAnimationFrame(draw)
  }
  function visibility() {
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame)
      frame = previousTime = 0
    } else request()
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    visibility()
  })
  observer.observe(canvas)
  document.addEventListener("visibilitychange", visibility)

  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h || (width === w && height === h)) return
    width = w
    height = h
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    place()
    request()
  }
  function place() {
    if (!width || !height) return
    const narrow = matchMedia("(max-width:839px)").matches
    // Bound the projection by the available column on tall, narrow windows.
    const vh = narrow
      ? Math.max(36 - framing, (35 * height) / width)
      : Math.max(44 + 6 * framing, ((78 - 6 * framing) * height) / width)
    const vw = (vh * width) / height
    Object.assign(camera, {
      left: -vw / 2,
      right: vw / 2,
      top: vh / 2,
      bottom: -vh / 2,
      near: -200,
      far: 400,
    })
    const x = narrow ? 0 : 0.23 + 0.05 * framing
    const y = narrow ? 7 + 4 * framing : 8.64 + vh * 0.02
    camera.setViewOffset(
      width,
      height,
      -x * width,
      (-y / vh) * height,
      width,
      height,
    )
    camera.updateProjectionMatrix()
  }

  function transition(falling = false) {
    const now = performance.now() / 1000
    const target = models[model]
    const maxHeight = Math.max(...target.map((q) => q[1])) || 1
    blocks.forEach((b, i) => {
      // Snapshot the rendered position including any mid-flight arc.
      b.from.copy(b.position)
      b.fromColor.copy(b.color)
      b.fromSize = b.size
      b.fromRotation = b.rotation
      b.toRotation = 0
      const q = target[i]
      if (falling) {
        const a = Math.random() * Math.PI * 2
        const r = width < 840 ? 5 + Math.random() * 9 : 9 + Math.random() * 13
        b.to.set(Math.cos(a) * r, 0, Math.sin(a) * r)
        b.toRotation = Math.random() * 6
        b.toColor.copy(b.color)
        b.toSize = b.size
        b.start = now + Math.random() * 0.12
        b.duration = 0.7 + Math.random() * 0.3
        b.arc = 4 + Math.random() * 9
      } else {
        if (q) {
          b.to.set(q[0], q[1], q[2])
          b.toColor.setHex(q[3])
        } else {
          b.to.set(b.position.x * 1.2, 0, b.position.z * 1.2)
          b.toColor.copy(b.color)
        }
        b.toSize = q ? 1 : 0
        b.start =
          now + (b.to.y / maxHeight) * (first ? 1 : 0.5) + Math.random() * 0.25
        b.duration = 0.55 + Math.random() * 0.25
        b.arc = 3 + Math.random() * 5
      }
    })
    moving = true
    request()
  }
  function fade() {
    canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 })
  }
  function build(next: Model, isHero: boolean) {
    clearTimeout(rebuildTimer)
    model = next
    hero = isHero
    targetYaw = 0
    if (reduced.matches) {
      yaw = 0
      angle = angles[model] ?? 0
      fade()
    }
    transition()
    first = false
  }
  function knock() {
    if (reduced.matches) {
      fade()
      return
    }
    clearTimeout(rebuildTimer)
    transition(true)
    rebuildTimer = window.setTimeout(() => transition(), 1500)
  }
  function turn() {
    targetYaw += Math.PI / 4
    request()
  }
  function update(t: number) {
    moving = false
    blocks.forEach((b, i) => {
      const k = reduced.matches
        ? 1
        : ease(THREE.MathUtils.clamp((t - b.start) / b.duration, 0, 1))
      if (k < 1) moving = true
      b.position.lerpVectors(b.from, b.to, k)
      b.position.y += Math.sin(k * Math.PI) * b.arc
      b.size = THREE.MathUtils.lerp(b.fromSize, b.toSize, k)
      b.rotation = THREE.MathUtils.lerp(b.fromRotation, b.toRotation, k)
      b.color.lerpColors(b.fromColor, b.toColor, k)
      cube.position.copy(b.position)
      cube.rotation.y = b.rotation
      cube.scale.setScalar(Math.max(b.size, 0.0001))
      cube.updateMatrix()
      mesh.setMatrixAt(i, cube.matrix)
      mesh.setColorAt(i, b.color)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
  }
  let framing = 0
  function draw(ms: number) {
    frame = 0
    const t = ms / 1000
    if (moving) update(t)
    yaw += (targetYaw - yaw) * (reduced.matches ? 1 : 0.1)
    angle += ((angles[model] ?? 0) - angle) * (reduced.matches ? 1 : 0.08)
    group.rotation.y =
      angle + yaw + (reduced.matches ? 0 : Math.sin(t * 0.5) * 0.09)
    if (framing !== Number(hero)) {
      framing = THREE.MathUtils.lerp(
        framing,
        Number(hero),
        reduced.matches ? 1 : 0.1,
      )
      if (Math.abs(framing - Number(hero)) < 0.001) framing = Number(hero)
      place()
    }
    renderer.render(scene, camera)
    if (!reduced.matches) {
      if (previousTime && ms - previousTime > 20) slowFrames++
      else slowFrames = Math.max(0, slowFrames - 1)
      if (slowFrames >= 30 && ratio > 1) {
        ratio = Math.max(1, ratio - 0.25)
        renderer.setPixelRatio(ratio)
        slowFrames = 0
      }
      previousTime = ms
      request()
    }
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
      if (e.isPrimary && drag && drag.distance < 6) knock()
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
  reduced.addEventListener("change", () => build(model, hero), options)
  const controls = [
    document.getElementById("knock"),
    document.getElementById("turn"),
  ]
  controls.forEach((button, i) => {
    if (!button) return
    button.hidden = false
    button.addEventListener("click", i === 0 ? knock : turn, options)
  })
  const layout = new ResizeObserver(resize)
  layout.observe(canvas)
  return {
    resize,
    build,
    dispose() {
      events.abort()
      controls.forEach((button) => {
        if (button) button.hidden = true
      })
      clearTimeout(rebuildTimer)
      cancelAnimationFrame(frame)
      document.removeEventListener("visibilitychange", visibility)
      layout.disconnect()
      observer.disconnect()
      mesh.dispose()
      mesh.geometry.dispose()
      mesh.material.dispose()
      sun.shadow.dispose()
      floor.geometry.dispose()
      floor.material.dispose()
      renderer.dispose()
    },
  }
}
