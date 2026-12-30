export const dawn = {
  top: ["#fbf7f2", "#ffb98c", "#7fe3da"],
  council: ["#f7f7fb", "#a9bcff", "#ffc6a3"],
  sats: ["#f5faf7", "#86e6d2", "#ffd29a"],
  airtype: ["#f9f6fb", "#cdb0ff", "#8fe3e0"],
  more: ["#fcf9f1", "#ffd27a", "#ffab9a"],
  photos: ["#f5fafb", "#8fd9f5", "#c3b4ff"],
  contact: ["#fbf7f3", "#7fe3da", "#ffb08a"],
} as const
export type Palette = keyof typeof dawn

export const night = {
  top: ["#0b171c", "#a84a22", "#0f706c"],
  council: ["#0d1122", "#3547b8", "#8a4426"],
  sats: ["#091916", "#0f7261", "#7d4e17"],
  airtype: ["#130e22", "#6036b0", "#116a6c"],
  more: ["#18130a", "#97640f", "#8a3527"],
  photos: ["#091522", "#1a669a", "#4c389c"],
  contact: ["#0c171b", "#0f706c", "#96451f"],
} as const satisfies Record<Palette, readonly [string, string, string]>
