"use client"
import { useEffect, useRef } from "react"
import type { Model } from "@/lib/blocks/models"
import type { Stage } from "@/lib/blocks/stage"

import { createSky, fallback } from "@/lib/blocks/sky"
import type { Palette } from "@/lib/blocks/dawn"

export default function Blocks({ initial = "top" }: { initial?: Palette }) {
  const background = useRef<HTMLCanvasElement>(null)
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const main = canvas.closest("main")!
    const scenes = Array.from(main.querySelectorAll<HTMLElement>(".scene"))
    const header = document.querySelector<HTMLElement>("body > header")
    const more = main.querySelector("[data-selection]")
    const reduced = matchMedia("(prefers-reduced-motion: reduce)")
    const narrow = matchMedia("(max-width:839px)")
    const skyCanvas = background.current!
    const dark = () => document.documentElement.dataset.theme === "dark"
    const sky = createSky(skyCanvas, initial, dark(), reduced)
    let stage: Stage | undefined
    let disposed = false
    let current: HTMLElement | undefined
    let model: Model | undefined
    function sync() {
      const scene = scenes.reduce((active, s) =>
        s.getBoundingClientRect().top < innerHeight / 2 ? s : active,
      )
      const next = (scene.querySelector<HTMLElement>("[data-selection]")
        ?.dataset.selection ?? scene.dataset.model) as Model
      const palette = scene.dataset.palette as Palette
      if (header && header.offsetHeight) {
        const bounds = scene.querySelector(".wrap")!.getBoundingClientRect()
        header.classList.toggle(
          "over-copy",
          bounds.top < header.offsetHeight && bounds.bottom > 0,
        )
      }
      sky?.sync(
        palette,
        narrow.matches && !main.classList.contains("detail")
          ? -scene.getBoundingClientRect().top
          : 0,
        dark(),
      )
      if (scene !== current) {
        current = scene
        for (const [name, color] of Object.entries(fallback(palette))) {
          skyCanvas.parentElement!.style.setProperty(name, color)
        }
      }
      if (!stage) return
      if (model !== next) {
        stage.build(next, scene.id === "top")
        model = next
      }
      if (narrow.matches) {
        const rect = scene.querySelector(".model-slot")!.getBoundingClientRect()
        canvas.style.transform = `translateY(${rect.top}px)`
        canvas.style.height = rect.height + "px"
      } else {
        canvas.style.transform = ""
        canvas.style.height = ""
      }
      stage.resize()
    }
    const appearance = new MutationObserver(() => {
      stage?.light(dark())
      sync()
    })
    appearance.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    })
    const observer = new MutationObserver(sync)
    if (more)
      observer.observe(more, {
        attributes: true,
        attributeFilter: ["data-selection"],
      })
    // Measure wrapped navigation so keyboard focus and anchors stay clear of it.
    const root = document.documentElement
    const bars = new ResizeObserver((entries) => {
      for (const { target } of entries) {
        root.style.setProperty(
          target.matches("header") ? "--header" : "--tabs",
          target.getBoundingClientRect().height + "px",
        )
      }
    })
    document
      .querySelectorAll("header,.tabs")
      .forEach((bar) => bars.observe(bar))
    const layout = new ResizeObserver(sync)
    scenes.forEach((scene) => layout.observe(scene))
    window.addEventListener("scroll", sync, { passive: true })
    window.addEventListener("resize", sync)
    sync()
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(async () => {
        if (disposed) return
        try {
          const { createStage } = await import("@/lib/blocks/stage")
          if (disposed) return
          stage = createStage(canvas, reduced)
          stage.light(dark())
          main.classList.add("has-model")
          sync()
        } catch {
          stage?.dispose()
          stage = undefined
          main.classList.add("no-model")
        }
      }),
    )
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      stage?.dispose()
      appearance.disconnect()
      observer.disconnect()
      layout.disconnect()
      bars.disconnect()
      root.style.removeProperty("--header")
      root.style.removeProperty("--tabs")
      window.removeEventListener("scroll", sync)
      window.removeEventListener("resize", sync)
      sky?.dispose()
    }
  }, [initial])
  return (
    <>
      <div
        className="sky"
        aria-hidden="true"
        style={fallback(initial) as React.CSSProperties}
      >
        <canvas ref={background} />
      </div>
      <canvas ref={ref} className="blocks" aria-hidden="true" />
    </>
  )
}
