"use client"

import { useEffect } from "react"
import { darkQuery, grounds, themeKey } from "@/lib/theme"

type Mode = keyof typeof grounds
let choice: Mode | null = null
let memoryOnly = false

function device(): Mode {
  return matchMedia(darkQuery).matches ? "dark" : "light"
}

function apply() {
  const mode = choice ?? device()
  document.documentElement.dataset.theme = mode
  updateBars()
}

// Keep the two server-rendered tags owned by React, including across navigation.
function updateBars() {
  const mode = document.documentElement.dataset.theme
  for (const bar of document.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  )) {
    const scheme = bar.content === grounds.dark ? "dark" : "light"
    bar.media =
      mode === device()
        ? `(prefers-color-scheme: ${scheme})`
        : scheme === mode
          ? "all"
          : "not all"
  }
}

function refresh() {
  if (!memoryOnly) {
    try {
      const saved = localStorage.getItem(themeKey)
      choice = saved === "dark" || saved === "light" ? saved : null
    } catch {
      memoryOnly = true
    }
  }
  apply()
}

export function ThemeSync() {
  useEffect(() => {
    const media = matchMedia(darkQuery)
    function storage(event: StorageEvent) {
      if (event.key === themeKey || event.key === null) refresh()
    }
    refresh()
    const head = new MutationObserver(updateBars)
    head.observe(document.head, { childList: true })
    media.addEventListener("change", apply)
    window.addEventListener("storage", storage)
    window.addEventListener("pageshow", refresh)
    return () => {
      head.disconnect()
      media.removeEventListener("change", apply)
      window.removeEventListener("storage", storage)
      window.removeEventListener("pageshow", refresh)
    }
  }, [])
  return null
}

function toggle() {
  const next =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark"
  choice = next === device() ? null : next
  try {
    if (choice) localStorage.setItem(themeKey, choice)
    else localStorage.removeItem(themeKey)
  } catch {
    memoryOnly = true
  }
  apply()
}

const moon = [
  "..####...",
  ".####....",
  "####.....",
  "####.....",
  "#####....",
  ".######.#",
  ".########",
  "..######.",
  "....##...",
]
const sun = [
  "....#....",
  ".#.....#.",
  "...###...",
  "..#####..",
  "#.#####.#",
  "..#####..",
  "...###...",
  ".#.....#.",
  "....#....",
]
function icon(rows: string[]) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 9 9"
      fill="currentColor"
      shapeRendering="crispEdges"
    >
      {rows.map((row, y) =>
        [...row].map((cell, x) =>
          cell === "#" ? (
            <rect key={x} x={x} y={y} width="1" height="1" />
          ) : null,
        ),
      )}
    </svg>
  )
}
export function ThemeButton() {
  return (
    <button type="button" className="theme-switch" onClick={toggle}>
      <span className="moon">
        {icon(moon)}
        <span className="sr-only">Switch to dark mode</span>
      </span>
      <span className="sun">
        {icon(sun)}
        <span className="sr-only">Switch to light mode</span>
      </span>
    </button>
  )
}
