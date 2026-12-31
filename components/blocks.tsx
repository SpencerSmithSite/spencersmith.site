"use client"
import { useEffect, useRef } from "react"
import type { Model } from "@/lib/blocks/models"
import type { Slot, Stage } from "@/lib/blocks/stage"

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
    const root = document.documentElement
    const skyCanvas = background.current!
    const dark = () => root.dataset.theme === "dark"
    const sky = createSky(skyCanvas, initial, dark(), reduced)
    const area = canvas.parentElement!
    let stage: Stage | undefined
    let disposed = false
    let active = -1
    let large = innerHeight
    // Positions on the page. They change with the layout, so scrolling never has to measure.
    let places: {
      slot: Slot
      palette: Palette
      sceneTop: number
      copyTop: number
      copyBottom: number
    }[] = []

    function measure() {
      const probe = document.createElement("div")
      probe.style.cssText = "position:absolute;height:100lvh;visibility:hidden"
      area.append(probe)
      large = probe.offsetHeight || innerHeight
      probe.remove()
      const origin = area.getBoundingClientRect().top
      places = scenes.map((scene) => {
        const box = scene.getBoundingClientRect()
        const slot = scene.querySelector(".model-slot")!.getBoundingClientRect()
        const copy = scene.querySelector(".wrap")!.getBoundingClientRect()
        return {
          palette: scene.dataset.palette as Palette,
          sceneTop: box.top - origin,
          copyTop: copy.top - origin,
          copyBottom: copy.bottom - origin,
          slot: {
            model: (scene.querySelector<HTMLElement>("[data-selection]")
              ?.dataset.selection ?? scene.dataset.model) as Model,
            hero: scene.id === "top",
            top: slot.top - origin,
            bottom: slot.bottom - origin,
          },
        }
      })
    }
    function choose(scroll: number) {
      const line = (i: number) =>
        narrow.matches
          ? places[i].slot.top - innerHeight * (i > active ? 0.78 : 0.84)
          : places[i].sceneTop - innerHeight * (i > active ? 0.5 : 0.54)
      let next = 0
      for (let i = 1; i < places.length; i++) if (line(i) < scroll) next = i
      return next
    }
    /** Runs on scroll. Reads only the scroll position. */
    function update() {
      const scroll = Math.max(0, scrollY)
      const next = choose(scroll)
      if (header && !narrow.matches)
        header.classList.toggle(
          "over-copy",
          places.some(
            (p) =>
              p.copyTop < scroll + header.offsetHeight && p.copyBottom > scroll,
          ),
        )
      if (next !== active) {
        active = next
        const { palette } = places[active]
        sky?.show(palette, dark())
        for (const [name, color] of Object.entries(fallback(palette)))
          skyCanvas.parentElement!.style.setProperty(name, color)
      }
      stage?.look(scroll, innerHeight)
      stage?.show(places[active].slot)
    }
    function layout() {
      measure()
      if (active >= places.length) active = -1
      const now = Math.max(0, active)
      sky?.layout(
        narrow.matches,
        places.map((p) => ({ palette: p.palette, top: p.sceneTop })),
        large,
      )
      stage?.layout(narrow.matches, places[now].slot)
      update()
    }
    function scrolled() {
      update()
      stage?.wake()
    }
    const appearance = new MutationObserver(() => {
      stage?.light(dark())
      sky?.show(places[Math.max(0, active)].palette, dark())
    })
    appearance.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme"],
    })
    const observer = new MutationObserver(layout)
    if (more)
      observer.observe(more, {
        attributes: true,
        attributeFilter: ["data-selection"],
      })
    // Measure wrapped navigation so keyboard focus and anchors stay clear of it.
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
    const sizes = new ResizeObserver(layout)
    scenes.forEach((scene) => sizes.observe(scene))
    sizes.observe(canvas)
    window.addEventListener("scroll", scrolled, { passive: true })
    layout()
    if (sky) main.classList.add("has-sky")
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(async () => {
        if (disposed) return
        try {
          const { createStage } = await import("@/lib/blocks/stage")
          if (disposed) return
          stage = createStage(canvas, reduced)
          stage.light(dark())
          main.classList.add("has-model")
          layout()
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
      sizes.disconnect()
      bars.disconnect()
      root.style.removeProperty("--header")
      root.style.removeProperty("--tabs")
      window.removeEventListener("scroll", scrolled)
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
