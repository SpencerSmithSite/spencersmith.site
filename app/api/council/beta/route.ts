// POST /api/council/beta — one TestFlight sign-up from /council/beta.
//
// Takes JSON only. A form on another site cannot send application/json to here
// without a CORS preflight, which this route never answers, and the Origin check
// below turns away anything that slips through. The page also carries a hidden
// "website" field that people never see: a bot that fills it gets a cheerful
// 200 and nothing is stored.

import { get, put } from "@vercel/blob"
import { type Signup, parseSignup, pathFor } from "@/lib/council-beta"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MAX_BODY = 2048

function reply(status: number, body: Record<string, unknown>) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  })
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin")
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  if (!origin || !host) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/** When this address signed up first, so a second visit keeps its place. */
async function firstSignedUp(pathname: string): Promise<string | null> {
  try {
    const existing = await get(pathname, { access: "private", useCache: false })
    if (existing?.statusCode !== 200) return null
    const prior = JSON.parse(await new Response(existing.stream).text()) as Partial<Signup>
    return typeof prior.signedUpAt === "string" ? prior.signedUpAt : null
  } catch {
    return null
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply(403, { error: "Please sign up from the Council page." })
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
    return reply(415, { error: "Something went wrong. Please try again." })
  }

  const text = await request.text()
  if (text.length > MAX_BODY) return reply(413, { error: "Something went wrong. Please try again." })

  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return reply(400, { error: "Something went wrong. Please try again." })
  }

  // The honeypot. People never see the field, so anything in it is a bot.
  const website = (body as Record<string, unknown> | null)?.website
  if (typeof website === "string" && website.trim() !== "") return reply(200, { ok: true })

  const parsed = parseSignup(body)
  if (!parsed.ok) return reply(400, { error: parsed.error })

  const pathname = pathFor(parsed.signup.email)

  try {
    const signup: Signup = {
      ...parsed.signup,
      signedUpAt: (await firstSignedUp(pathname)) ?? new Date().toISOString(),
    }
    await put(pathname, JSON.stringify(signup), {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
    })
  } catch (error) {
    // Most likely the Blob store is not connected to the project yet.
    console.error("council beta: could not save a sign-up", error)
    return reply(503, {
      error: "Sign-ups aren’t working right now. Please try again a little later.",
    })
  }

  return reply(200, { ok: true })
}
