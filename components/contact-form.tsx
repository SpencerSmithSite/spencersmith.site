"use client"

import type React from "react"
import { useState } from "react"

export default function ContactForm() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [message, setMessage] = useState("")

  const errorMessage =
    "There was an error sending your message. Please try again later."
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSubmitting(true)
    setMessage("")

    const form = event.currentTarget
    const formData = new FormData(form)

    try {
      const response = await fetch("https://formspree.io/f/mldbgwbb", {
        method: "POST",
        body: formData,
        headers: {
          Accept: "application/json",
        },
      })

      if (response.ok) {
        setMessage("Your message has been sent successfully!")
        form.reset()
      } else {
        const data = await response.json()
        setMessage(data.error || errorMessage)
      }
    } catch {
      setMessage(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <input type="hidden" name="_replyto" value="website@spencersmith.site" />
      <div hidden>
        <label>
          Leave this field empty
          <input name="_gotcha" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="two">
        <label>
          Name
          <input name="name" autoComplete="name" required />
        </label>
        <label>
          Email
          <input type="email" name="email" autoComplete="email" required />
        </label>
      </div>
      <label>
        Subject
        <input name="subject" required />
      </label>
      <label>
        Message
        <textarea name="message" rows={4} required />
      </label>
      <div>
        <button
          className="btn main disabled:cursor-wait"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Sending…" : "Send Message"}
        </button>
      </div>
      <p role="status">{message}</p>
    </form>
  )
}
