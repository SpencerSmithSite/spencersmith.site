import Blocks from "@/components/blocks"
import ContactForm from "@/components/contact-form"
import PhotoGallery from "@/components/photo-gallery"
import MoreBuilds from "@/components/more-builds"
import { featuredProjects, projects, type Project } from "@/lib/projects"
import { detailHrefForProject } from "@/lib/project-slugs"
import type { Model } from "@/lib/blocks/models"
import type { ReactNode } from "react"

function Navigation({ mobile = false }) {
  return (
    <nav aria-label="Main" className={mobile ? "tabs" : undefined}>
      <a href="#council">Projects</a>
      <a href="#photos">{mobile ? "Photos" : "Photography"}</a>
      <a href="#writing">Writing</a>
      <a href="#contact">Contact</a>
    </nav>
  )
}
function Scene({
  id,
  model,
  color,
  children,
}: {
  id: string
  model: Model
  color: string
  children: ReactNode
}) {
  return (
    <section className="scene" id={id} data-model={model} data-color={color}>
      {id === "council" && <span className="absolute top-0" id="projects" />}
      {id === "photos" && <span className="absolute top-0" id="photography" />}
      <div className="model-slot" aria-hidden="true" />
      <div className="wrap">
        <div className="stack">{children}</div>
      </div>
    </section>
  )
}
function Summary({ project }: { project: Project }) {
  const { id, title, description, tags, links, featured } = project
  const href = detailHrefForProject(id)
  return (
    <>
      <p>{description}</p>
      {featured && <p className="small">{tags.join(", ")}</p>}
      <div className="row">
        {href && (
          <a
            className="btn main"
            href={href}
            aria-label={
              id === "council" ? "Visit Council" : `See details, ${title}`
            }
          >
            {id === "council" ? "Visit Council" : "See details"}
          </a>
        )}
        {links.live && id !== "council" && (
          <a
            className="btn quiet"
            href={href ? links.live : "#top"}
            aria-label={href ? `Visit site, ${title}` : undefined}
          >
            {href ? "Visit site" : "Back to top"}
          </a>
        )}
        {links.github && (
          <a
            className="btn quiet"
            href={links.github}
            aria-label={`Source, ${title}`}
          >
            Source
          </a>
        )}
      </div>
    </>
  )
}
export default function Home() {
  const more = projects.filter((p) => !p.featured)
  return (
    <>
      <header>
        <div className="wrap">
          <a className="wide" href="#top">
            Spencer Smith
          </a>
          <Navigation />
        </div>
      </header>
      <Navigation mobile />
      <main>
        <Blocks />
        <section
          className="scene"
          id="top"
          data-model="logo"
          data-color="#ff9429"
        >
          <div className="wrap stack">
            <h1 className="wide">
              Spencer
              <br />
              Smith
            </h1>
            <div className="model-slot" aria-hidden="true" />
            <div className="stack">
              <p className="head">I build things.</p>
              <div className="row">
                <button className="btn main" id="knock" hidden>
                  Knock it down
                </button>
                <button className="btn quiet" id="turn" hidden>
                  Turn it
                </button>
                <a className="btn quiet" href="#council">
                  See my work
                </a>
              </div>
            </div>
          </div>
        </section>
        {featuredProjects.map((project) => (
          <Scene
            key={project.id}
            id={project.model}
            model={project.model}
            color={project.color}
          >
            <h2 className="wide display">{project.title}</h2>
            <Summary project={project} />
          </Scene>
        ))}
        <Scene id="more" model={more[0].model} color={more[0].color}>
          <h2 className="wide title">More builds</h2>
          <MoreBuilds
            items={more.map((project) => ({
              title: project.title,
              model: project.model,
              content: <Summary project={project} />,
            }))}
          />
        </Scene>
        <Scene id="photos" model="camera" color="#7fd4e6">
          <h2 className="wide title">Photography</h2>
          <PhotoGallery />
          <h2 className="wide title" id="writing">
            Writing
          </h2>
          <p>Writings coming soon...maybe</p>
        </Scene>
        <Scene id="contact" model="mail" color="#ff9429">
          <h2 className="wide title">Get in touch</h2>
          <p>
            Have a project in mind or just want to say hello? Feel free to reach
            out!
          </p>
          <ContactForm />
          <div className="links">
            <a href="https://x.com/spencersmthsite">X</a>
            <a href="https://www.linkedin.com/in/spencersmithsite">LinkedIn</a>
            <a href="https://github.com/SpencerSmithSite">GitHub</a>
          </div>
          <p className="small">© {new Date().getFullYear()} Spencer Smith</p>
        </Scene>
      </main>
    </>
  )
}
