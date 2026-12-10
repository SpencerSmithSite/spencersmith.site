// GET /api/council/beta/signups — Captain's view of the TestFlight sign-ups.
//
// Behind HTTP Basic auth: the browser asks for a password, which must match the
// COUNCIL_BETA_PASSWORD environment variable (any user name). With that unset
// the route refuses everyone, so it can never be open by accident.
//
//   (no format)          a page listing everyone, newest first
//   ?format=testflight   CSV for App Store Connect's "Import Testers"
//   ?format=csv          everything, with a header and sign-up dates
//   &since=YYYY-MM-DD    only sign-ups on or after that day (UTC)

import { createHash, timingSafeEqual } from "node:crypto"
import { get, list } from "@vercel/blob"
import { PREFIX, type Signup, fullCsv, testflightCsv } from "@/lib/council-beta"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const PRIVATE = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
}

function digest(value: string) {
  return createHash("sha256").update(value).digest()
}

function authorised(request: Request): boolean {
  const expected = process.env.COUNCIL_BETA_PASSWORD
  if (!expected) return false
  const header = request.headers.get("authorization") ?? ""
  if (!header.startsWith("Basic ")) return false
  let decoded = ""
  try {
    decoded = Buffer.from(header.slice(6), "base64").toString("utf8")
  } catch {
    return false
  }
  const password = decoded.slice(decoded.indexOf(":") + 1)
  // Compared as hashes so the comparison takes the same time whatever the length.
  return timingSafeEqual(digest(password), digest(expected))
}

async function readAll(): Promise<Signup[]> {
  const pathnames: string[] = []
  let cursor: string | undefined
  do {
    const page = await list({ prefix: PREFIX, limit: 1000, cursor })
    for (const blob of page.blobs) pathnames.push(blob.pathname)
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)

  const rows: Signup[] = []
  const queue = [...pathnames]
  async function worker() {
    for (let path = queue.shift(); path; path = queue.shift()) {
      const result = await get(path, { access: "private", useCache: false })
      if (result?.statusCode !== 200) continue
      try {
        rows.push(JSON.parse(await new Response(result.stream).text()) as Signup)
      } catch {
        // A file that is not a sign-up: skip it rather than fail the export.
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker))
  return rows.sort((a, b) => b.signedUpAt.localeCompare(a.signedUpAt))
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

function page(rows: Signup[], since: string): string {
  const q = since ? `&since=${since}` : ""
  const body = rows.length
    ? rows
        .map(
          (r) => `<tr>
  <td class="num">${escapeHtml(r.signedUpAt.slice(0, 16).replace("T", " "))}</td>
  <td>${escapeHtml([r.firstName, r.lastName].filter(Boolean).join(" ")) || '<span class="muted">—</span>'}</td>
  <td>${escapeHtml(r.email)}</td>
  <td>${escapeHtml(r.device) || '<span class="muted">—</span>'}</td>
</tr>`,
        )
        .join("\n")
    : `<tr><td colspan="4" class="muted">No sign-ups${since ? " since then" : " yet"}.</td></tr>`

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Beta sign-ups — Council</title>
<link rel="icon" href="/council/assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/council/assets/css/site.css">
<style>
  main { padding: clamp(2rem, 6vw, 4rem) 0; }
  h1 { font-size: clamp(2rem, 5vw, 2.75rem); margin: 0 0 .5rem; }
  .bar { display: flex; flex-wrap: wrap; gap: .75rem; align-items: end; margin: 2rem 0; }
  .bar form { display: flex; gap: .5rem; align-items: end; margin-left: auto; }
  .bar label { display: grid; gap: .25rem; font-size: .875rem; color: var(--text-dim); }
  .bar input { font: inherit; font-size: .9375rem; color: var(--text); background: var(--surface-solid);
    border: 1px solid var(--border-strong); border-radius: var(--radius); padding: .5rem .625rem; min-height: 44px; }
  .list { width: 100%; border-collapse: collapse; font-size: .9375rem; }
  .list th, .list td { text-align: left; padding: .625rem .75rem; border-bottom: 1px solid var(--border); vertical-align: top; }
  .list th { font-weight: 500; color: var(--text-dim); font-size: .8125rem; }
  .list td { overflow-wrap: anywhere; }
  .hint { font-size: .875rem; color: var(--text-dim); max-width: 40rem; }
</style>
</head>
<body class="ui">
<main class="wrap">
  <h1>Beta sign-ups</h1>
  <p class="muted">${rows.length} ${rows.length === 1 ? "person" : "people"}${since ? ` since ${escapeHtml(since)}` : ""}. Newest first; times are UTC.</p>
  <div class="bar">
    <a class="btn btn--primary" href="?format=testflight${q}">Download for TestFlight</a>
    <a class="btn btn--ghost" href="?format=csv${q}">Download everything (CSV)</a>
    <form method="get">
      <label>Signed up since<input type="date" name="since" value="${escapeHtml(since)}"></label>
      <button class="btn btn--ghost" type="submit">Filter</button>
    </form>
  </div>
  <p class="hint">In App Store Connect, open the app’s TestFlight tab, choose the external group,
  then the add button next to Testers and Import from CSV. The TestFlight file is first name,
  last name and email, one tester per line. Use “since” to import only the people who are new
  since your last import.</p>
  <div class="scroll-x">
  <table class="list">
    <thead><tr><th>Signed up</th><th>Name</th><th>Email</th><th>Device</th></tr></thead>
    <tbody>
${body}
    </tbody>
  </table>
  </div>
</main>
</body>
</html>`
}

export async function GET(request: Request) {
  if (!process.env.COUNCIL_BETA_PASSWORD) {
    return new Response("Set COUNCIL_BETA_PASSWORD in the Vercel project to open this page.\n", {
      status: 503,
      headers: { ...PRIVATE, "Content-Type": "text/plain; charset=utf-8" },
    })
  }
  if (!authorised(request)) {
    return new Response("Password required.\n", {
      status: 401,
      headers: {
        ...PRIVATE,
        "Content-Type": "text/plain; charset=utf-8",
        "WWW-Authenticate": 'Basic realm="Council beta sign-ups", charset="UTF-8"',
      },
    })
  }

  const url = new URL(request.url)
  const format = url.searchParams.get("format")
  const sinceParam = url.searchParams.get("since") ?? ""
  const since = /^\d{4}-\d{2}-\d{2}$/.test(sinceParam) ? sinceParam : ""

  let rows: Signup[]
  try {
    rows = await readAll()
  } catch (error) {
    console.error("council beta: could not read sign-ups", error)
    return new Response("Could not read the sign-ups. Is the Blob store connected to this project?\n", {
      status: 503,
      headers: { ...PRIVATE, "Content-Type": "text/plain; charset=utf-8" },
    })
  }
  if (since) rows = rows.filter((r) => r.signedUpAt.slice(0, 10) >= since)

  const stamp = new Date().toISOString().slice(0, 10)
  if (format === "testflight" || format === "csv") {
    const csv = format === "testflight" ? testflightCsv(rows) : fullCsv(rows)
    const name = format === "testflight" ? `council-testflight-${stamp}.csv` : `council-beta-signups-${stamp}.csv`
    return new Response(csv, {
      headers: {
        ...PRIVATE,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}"`,
      },
    })
  }

  return new Response(page(rows, since), {
    headers: { ...PRIVATE, "Content-Type": "text/html; charset=utf-8" },
  })
}
