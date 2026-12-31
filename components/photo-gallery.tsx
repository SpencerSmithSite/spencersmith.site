"use client"
import { useState } from "react"
import Gallery from "./gallery"
// Photo data structure
export interface Photo {
  id: number
  src: string
  thumb: string
  alt: string
  category: string
  width: number
  height: number
}

// src is the lightbox JPEG (long edge 2048). thumb is the 800px-wide grid JPEG.
// width and height are the lightbox file's real pixels. Regenerate both files
// with scripts/resize-gallery-photos.mjs.
const photos: Photo[] = [
  {
    id: 1,
    src: "/photos/beach-branch.jpeg",
    thumb: "/photos/thumbs/beach-branch.jpeg",
    alt: "Bare branches frame a view of a calm blue lake",
    category: "Landscape",
    width: 2048,
    height: 1152,
  },
  {
    id: 2,
    src: "/photos/waves-crashing.jpeg",
    thumb: "/photos/thumbs/waves-crashing.jpeg",
    alt: "Waves crashing against rocks on a sunny day",
    category: "Water",
    width: 2048,
    height: 1152,
  },
  {
    id: 3,
    src: "/photos/beach-rocks.jpeg",
    thumb: "/photos/thumbs/beach-rocks.jpeg",
    alt: "Line of rocks along a tranquil shoreline",
    category: "Landscape",
    width: 2048,
    height: 1261,
  },
  {
    id: 4,
    src: "/photos/snowy-stairs.jpeg",
    thumb: "/photos/thumbs/snowy-stairs.jpeg",
    alt: "Stone stairs ascending through a snowy winter forest",
    category: "Winter",
    width: 2048,
    height: 1537,
  },
  {
    id: 5,
    src: "/photos/ocean-sand.jpeg",
    thumb: "/photos/thumbs/ocean-sand.jpeg",
    alt: "Close-up where ocean water meets sandy beach",
    category: "Abstract",
    width: 2048,
    height: 1152,
  },
  {
    id: 6,
    src: "/photos/still-river.jpeg",
    thumb: "/photos/thumbs/still-river.jpeg",
    alt: "Calm turquoise river surrounded by lush forest",
    category: "Nature",
    width: 2048,
    height: 1152,
  },
  {
    id: 7,
    src: "/photos/orange-flower.jpeg",
    thumb: "/photos/thumbs/orange-flower.jpeg",
    alt: "Vibrant orange lily against blurred green background",
    category: "Flora",
    width: 2048,
    height: 1638,
  },
  {
    id: 8,
    src: "/photos/lighthouse.jpeg",
    thumb: "/photos/thumbs/lighthouse.jpeg",
    alt: "Distant lighthouse viewed through bare branches",
    category: "Landscape",
    width: 2048,
    height: 1152,
  },
  {
    id: 9,
    src: "/photos/no-trespassing.jpeg",
    thumb: "/photos/thumbs/no-trespassing.jpeg",
    alt: "Rocky beach with private property sign and evergreen trees",
    category: "Landscape",
    width: 2048,
    height: 1152,
  },
  {
    id: 10,
    src: "/photos/flowing-river.jpeg",
    thumb: "/photos/thumbs/flowing-river.jpeg",
    alt: "Rushing river flowing through dense forest",
    category: "Nature",
    width: 2048,
    height: 1152,
  },
  {
    id: 11,
    src: "/photos/TealAndOrangeSunset.jpeg",
    thumb: "/photos/thumbs/TealAndOrangeSunset.jpeg",
    alt: "An orange sunset blends into a teal sky",
    category: "Landscape",
    width: 2048,
    height: 1638,
  },
]
const categories = Array.from(new Set(photos.map((photo) => photo.category)))
export default function PhotoGallery() {
  const [category, setCategory] = useState("")
  return (
    <>
      <label className="filter">
        Category
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">All</option>
          {categories.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <Gallery
        key={category}
        shots={photos.filter(
          (photo) => !category || category === photo.category,
        )}
        photos
      />
    </>
  )
}
