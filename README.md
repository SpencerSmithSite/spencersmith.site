![Spencer Smith and the block-built S logo](public/photos/Portfolio.jpg)

# Spencer Smith's portfolio

[spencersmith.site](https://spencersmith.site) brings together my software projects, photography, writing and contact form.

## Design

Light and dark modes follow your device until you choose a different mode. Switch back to your device’s current mode to follow it again.

The Dawn palette pairs two soft pools of color with a pale ground and still film grain. The background shader only redraws during transitions, scrolling on narrow screens and resizing. CSS radial gradients provide the fallback.

One set of blocks forms my logo, then rebuilds into a different object as you scroll. The project pages use the same models and colors above a solid reading area. Archivo's width axis gives the headings their shape. The layout switches to one column below 840px and moves navigation to the bottom below 600px.

Next.js 15 and React 19 render the text first. A separate Three.js chunk draws the blocks in a single instanced mesh. Reduced motion swaps models with a fade. Without WebGL, the page keeps its project colors and text.

## Development

Run `npm ci` and `npm run dev`. Before opening a pull request, run `npm run lint`, `npm run build` and `npm run check:council`.

- Edit project descriptions, colors and model assignments in [the project list](lib/projects.ts). Detail copy and metadata live in [project pages](lib/project-pages.ts).
- Add a shape in [models.ts](lib/blocks/models.ts). Each function paints cubes at integer coordinates. The renderer discards hidden cubes.
- [Global CSS](app/globals.css) defines spacing, type and layout. Tailwind scans the app and component folders.
- The photo strip loads thumbnails from `public/photos/thumbs`. The viewer loads the larger JPEG on demand.
- Council has a [separate static site](docs/council-site.md). The portfolio reads the library size from Council's totals during the build.

Vercel hosts the site and provides Analytics and Speed Insights. Formspree handles contact messages.

## 📫 Contact

For any inquiries or collaboration opportunities, please reach out through:
- [LinkedIn](https://www.linkedin.com/in/spencersmithsite)
- [GitHub](https://github.com/SpencerSmithSite)
- [X.com](https://x.com/spencersmthsite)

## 📄 License

This project is proprietary and available for viewing only. While the code is publicly visible for educational purposes, it may not be used, copied, modified, or distributed without explicit permission. See the [LICENSE](LICENSE) file for details. 
