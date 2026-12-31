export const themeKey = "spencersmith-theme"
export const darkQuery = "(prefers-color-scheme: dark)"
export const grounds = { light: "#fbf7f2", dark: "#0b171c" }

// Run before body content is parsed, including when external JS is slow.
export const bootstrap = `(() => {
  const device = matchMedia("${darkQuery}").matches ? "dark" : "light";
  let mode = device;
  try {
    const saved = localStorage.getItem("${themeKey}");
    if (saved === "dark" || saved === "light") mode = saved;
  } catch {}
  document.documentElement.dataset.theme = mode;
  if (mode !== device) {
    for (const bar of document.querySelectorAll('meta[name="theme-color"]')) {
      bar.media = bar.media.includes(mode) ? "all" : "not all";
    }
  }
})()`
