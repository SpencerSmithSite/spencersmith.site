"use client"
import Image from "next/image"
import { useRef, useState } from "react"
import type { GalleryShot } from "@/lib/project-pages"

type Shot = GalleryShot & {
  thumb?: string
  category?: string
  width?: number
  height?: number
}
export default function Gallery({
  shots,
  photos = false,
}: {
  shots: Shot[]
  photos?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [index, setIndex] = useState<number | null>(null)
  const active = index === null ? null : shots[index]
  function step(delta: number) {
    setIndex((i) =>
      i === null ? null : (i + delta + shots.length) % shots.length,
    )
  }
  return (
    <>
      <div
        className={photos ? "reel" : "shots"}
        role="region"
        aria-label={photos ? "Photographs" : "Screenshots"}
      >
        {shots.map((shot, i) => (
          <figure key={shot.src}>
            <button
              type="button"
              onClick={() => {
                setIndex(i)
                dialog.current?.showModal()
              }}
            >
              <Image
                src={shot.thumb ?? shot.src}
                alt={shot.alt}
                loading="lazy"
                width={800}
                height={540}
              />
            </button>
            {shot.caption && <figcaption>{shot.caption}</figcaption>}
          </figure>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-label={photos ? "Photograph" : "Screenshot"}
        onClose={() => setIndex(null)}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") step(-1)
          if (event.key === "ArrowRight") step(1)
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close()
        }}
      >
        <div className="stack">
          <div className="row">
            {shots.length > 1 && (
              <>
                <button className="btn quiet" onClick={() => step(-1)}>
                  Previous
                </button>
                <button className="btn quiet" onClick={() => step(1)}>
                  Next
                </button>
              </>
            )}
            <button
              className="btn main"
              onClick={() => dialog.current?.close()}
            >
              Close
            </button>
          </div>
          {active && index !== null && (
            <>
              <Image
                width={active.width ?? 2048}
                height={active.height ?? 1536}
                src={active.src}
                alt={active.alt}
                loading="eager"
              />
              <p aria-live="polite">
                {active.caption ?? active.alt} {active.category} ({index + 1} /{" "}
                {shots.length})
              </p>
            </>
          )}
        </div>
      </dialog>
    </>
  )
}
