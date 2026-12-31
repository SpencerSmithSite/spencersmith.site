import { fallback } from "@/lib/blocks/sky"
import { ThemeButton } from "./theme"
import Link from "next/link"
import Image from "next/image"
import Gallery from "./gallery"
import Blocks from "./blocks"
import { getProjectPage } from "@/lib/project-pages"

export default function ProjectDetail({ slug }: { slug: string }) {
  const { page, project } = getProjectPage(slug)
  return (
    <main className="detail">
      <header>
        <div className="wrap">
          <Link href="/">All projects</Link>
          <div className="detail-actions">
            <Link className="wide" href="/">
              Spencer Smith
            </Link>
            <ThemeButton />
          </div>
        </div>
      </header>
      <article>
        <section
          className="scene"
          data-model={project.model}
          data-palette={project.palette}
          style={fallback(project.palette) as React.CSSProperties}
        >
          <Blocks initial={project.palette} />
          <div className="model-slot" aria-hidden="true" />
          <div className="wrap">
            <div className="stack">
              <h1 className="wide display">{project.title}</h1>
              <p>{page.tagline}</p>
              <p className="small">{project.tags.join(", ")}</p>
              <div className="row">
                {project.links.live && (
                  <a
                    className="btn main"
                    href={project.links.live}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {page.liveLabel ?? "Visit site"}
                  </a>
                )}
                <a
                  className={project.links.live ? "btn quiet" : "btn main"}
                  href={project.links.github}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Source on GitHub
                </a>
              </div>
            </div>
          </div>
        </section>
        <div className="wrap content stack">
          <Image
            className="lead"
            src={project.image}
            alt={`${project.title} screenshot`}
            width={1200}
            height={675}
          />
          {page.gallery.length > 0 && (
            <section className="stack">
              <h2 className="wide title">Screenshots</h2>
              <Gallery shots={page.gallery} />
            </section>
          )}
          <section className="stack">
            <h2 className="wide title">Overview</h2>
            {page.overview.map((para) => (
              <p key={para}>{para}</p>
            ))}
          </section>
          {page.features.length > 0 && (
            <section className="stack">
              <h2 className="wide title">What it does</h2>
              <div className="features">
                {page.features.map((feature) => (
                  <div key={feature.title} className="stack">
                    <h3>{feature.title}</h3>
                    <p>{feature.description}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
          {page.specs.length > 0 && (
            <section className="stack">
              <h2 className="wide title">Under the hood</h2>
              <dl>
                {page.specs.map((spec) => (
                  <div key={spec.label}>
                    <dt>{spec.label}</dt>
                    <dd>{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {(page.status || page.note) && (
            <section className="stack">
              <h2 className="wide title">Status</h2>
              {page.status && <p>{page.status}</p>}
              {page.note && <p>{page.note}</p>}
            </section>
          )}
          <Link href="/" className="btn main">
            Back to all projects
          </Link>
        </div>
      </article>
    </main>
  )
}
