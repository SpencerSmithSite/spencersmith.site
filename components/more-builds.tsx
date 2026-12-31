"use client"
import { useState, type ReactNode } from "react"
import type { Model } from "@/lib/blocks/models"

export default function MoreBuilds({
  items,
}: {
  items: { title: string; model: Model; content: ReactNode }[]
}) {
  const [selected, setSelected] = useState(0)
  return (
    <div className="pick" data-selection={items[selected].model}>
      {items.map(({ title, content }, i) => (
        <div key={title}>
          <button
            aria-expanded={selected === i}
            aria-disabled={selected === i}
            aria-controls={`build-${i}`}
            onClick={(event) => {
              const button = event.currentTarget
              setSelected(i)
              requestAnimationFrame(() => {
                if (button.getBoundingClientRect().top < 80)
                  button.scrollIntoView({ block: "center" })
              })
            }}
          >
            {title}
          </button>
          <div id={`build-${i}`} hidden={selected !== i}>
            <div className="stack info">{content}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
