/* The beta page: send one TestFlight sign-up to /api/council/beta.
 *
 * Visitors who are not on an iPhone or iPad never get this far: an inline
 * script in the page's <head> sends them to the download page before first
 * paint. The sign-up is stored privately on the site (a private Vercel Blob
 * store) and read back only through a password-protected page, so no inbox
 * address appears anywhere in this page.
 */
(function () {
  "use strict";

  var form = document.getElementById("beta-form");
  var status = document.getElementById("beta-status");
  var done = document.getElementById("beta-done");
  if (!form || !status || !done) return;

  var button = form.querySelector("button[type=submit]");
  var email = form.elements.namedItem("email");

  /** iPad since iPadOS 13 calls itself a Mac; the touchscreen gives it away. */
  function device() {
    var ua = navigator.userAgent || "";
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
    if (/iPhone|iPod/.test(ua)) return "iPhone";
    return "";
  }

  function say(text, kind) {
    status.textContent = text;
    status.className = "form__status" + (kind ? " form__status--" + kind : "");
  }

  email.addEventListener("input", function () {
    email.removeAttribute("aria-invalid");
    if (status.classList.contains("form__status--err")) say("");
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    var value = email.value.trim();
    if (!value || !email.checkValidity()) {
      email.setAttribute("aria-invalid", "true");
      say(value ? "That email address doesn’t look right." : "Please enter your email address.", "err");
      email.focus();
      return;
    }

    button.disabled = true;
    say("Signing you up…");

    fetch("/api/council/beta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: value,
        firstName: form.elements.namedItem("firstName").value,
        lastName: form.elements.namedItem("lastName").value,
        website: form.elements.namedItem("website").value,
        device: device(),
      }),
    })
      .then(function (r) {
        return r.json().then(
          function (body) { return { ok: r.ok, body: body }; },
          function () { return { ok: false, body: {} }; }
        );
      })
      .then(function (res) {
        if (!res.ok) throw { reason: (res.body && res.body.error) || "" };
        form.hidden = true;
        done.hidden = false;
        done.focus();
      })
      .catch(function (err) {
        button.disabled = false;
        say(
          // The server's own words when it gave any; a dropped connection
          // (Safari's bare "Load failed") gets a plain explanation instead.
          (err && typeof err.reason === "string" && err.reason) ||
            "Couldn’t sign you up just now. Check your connection and try again.",
          "err"
        );
      });
  });
})();
