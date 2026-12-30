"use client"
import { useEffect, useRef } from "react"
import type { Model } from "@/lib/blocks/models"
import type { Stage } from "@/lib/blocks/stage"

export default function Blocks() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const main = canvas.closest("main")!
    const scenes = Array.from(main.querySelectorAll<HTMLElement>(".scene"))
    const more = main.querySelector("[data-selection]")
    const reduced = matchMedia("(prefers-reduced-motion: reduce)")
    const narrow = matchMedia("(max-width:839px)")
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
      if (scene !== current) {
        current = scene
        if (scene.dataset.color)
          document.body.style.backgroundColor = scene.dataset.color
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
      observer.disconnect()
      layout.disconnect()
      bars.disconnect()
      root.style.removeProperty("--header")
      root.style.removeProperty("--tabs")
      window.removeEventListener("scroll", sync)
      window.removeEventListener("resize", sync)
      document.body.style.backgroundColor = ""
    }
  }, [])
  return <canvas ref={ref} className="blocks" aria-hidden="true" />
}
