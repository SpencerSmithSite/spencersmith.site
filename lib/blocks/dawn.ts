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
