// Council TestFlight sign-ups: what one looks like, how it is checked, and
// where it is kept.
//
// Each sign-up is one small JSON file in a *private* Vercel Blob store, at
// council-beta/<sha256 of the lower-cased email>.json. Private means every read
// and write needs the project's credentials: there is no public URL for anyone
// to find. Keying the file on the email's hash means signing up twice updates
// the one entry instead of adding a second, and keeps the address itself out of
// the pathname.
//
// On Vercel the SDK authenticates with the project's OIDC token once the store
// is connected to the project (Storage tab), so there is no token to manage.

import { createHash } from "node:crypto"

export const PREFIX = "council-beta/"

export const DEVICES = ["iPhone", "iPad"] as const
export type Device = (typeof DEVICES)[number]

export interface Signup {
  email: string
  firstName: string
  lastName: string
  device: Device | ""
  signedUpAt: string // ISO 8601, UTC
}

const MAX_EMAIL = 254
const MAX_NAME = 60

// Deliberately loose: the real check is Apple sending the invitation. This
// only turns away what is plainly not an address. A first character of = + -
// or @ is refused as well, because a spreadsheet reads those as a formula when
// the export is opened in Numbers or Excel.
const EMAIL = /^[^\s@<>()",;:\\[\]=+\-][^\s@<>()",;:\\[\]]*@[^\s@<>()",;:\\[\]]+\.[^\s@<>()",;:\\[\]]{2,}$/

export function pathFor(email: string): string {
  const key = createHash("sha256").update(email.trim().toLowerCase()).digest("hex")
  return `${PREFIX}${key}.json`
}

/** A name as typed, minus control characters, doubled spaces and anything a
 *  spreadsheet would run as a formula. */
function cleanName(value: unknown): string {
  if (typeof value !== "string") return ""
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[=+\-@]+/, "")
    .trim()
    .slice(0, MAX_NAME)
}

export type Parsed =
  | { ok: true; signup: Omit<Signup, "signedUpAt"> }
  | { ok: false; error: string }

export function parseSignup(body: unknown): Parsed {
  if (!body || typeof body !== "object") return { ok: false, error: "Something went wrong. Please try again." }
  const b = body as Record<string, unknown>

  const email = typeof b.email === "string" ? b.email.trim() : ""
  if (!email) return { ok: false, error: "Please enter your email address." }
  if (email.length > MAX_EMAIL || !EMAIL.test(email)) {
    return { ok: false, error: "That email address doesn’t look right." }
  }

  const device = DEVICES.includes(b.device as Device) ? (b.device as Device) : ""

  return {
    ok: true,
    signup: {
      email,
      firstName: cleanName(b.firstName),
      lastName: cleanName(b.lastName),
      device,
    },
  }
}

/** One CSV field, quoted only when it has to be. */
function field(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** The file App Store Connect imports on a TestFlight group's Testers tab:
 *  first name, last name, email, one tester per line, no header row. */
export function testflightCsv(rows: Signup[]): string {
  if (!rows.length) return ""
  return rows.map((r) => [r.firstName, r.lastName, r.email].map(field).join(",")).join("\r\n") + "\r\n"
}

/** Everything, with a header, for keeping a record or opening in Numbers. */
export function fullCsv(rows: Signup[]): string {
  const head = "Signed up (UTC),First name,Last name,Email,Device"
  const body = rows.map((r) =>
    [r.signedUpAt.replace("T", " ").replace(/\.\d+Z$/, "").replace("Z", ""), r.firstName, r.lastName, r.email, r.device]
      .map(field)
      .join(","),
  )
  return [head, ...body].join("\r\n") + "\r\n"
}
