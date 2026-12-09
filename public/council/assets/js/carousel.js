/* The home-page screenshot carousel.
 *
 * Slides are declared here rather than in the HTML so that an image, its alt
 * text and its caption stay in one place. Adding a screenshot is one entry.
 *
 * Scrolling is native — `scroll-snap-type: x mandatory` on the track — so the
 * thing works with a trackpad, a touchscreen and a scrollbar before any of this
 * runs. The script only adds the arrows, the dots and the focus dimming.
 */
(function () {
  "use strict";

  var SLIDES = [
    {
      src: "assets/img/screens/home.webp",
      alt: "The Council home screen with a daily verse from Romans 15:13, current reading in Romans 8 and a recently opened work by Thomas Aquinas",
      title: "Start where you left off",
      caption:
        "A daily verse, your current reading and recent works on one quiet home screen.",
    },
    {
      src: "assets/img/screens/library.webp",
      alt: "The Library screen with a search field, a pinned-works area and the King James Version listed under Scripture",
      title: "A shelf, not a file browser",
      caption:
        "The King James Bible is built in. Add collections when you want them, then pin the works you return to.",
    },
    {
      src: "assets/img/screens/reader.webp",
      alt: "Psalms 23 open in the Council reader, with contents, text-size and bookmark controls above the King James text",
      title: "Read without clutter",
      caption:
        "A distraction-free reader with text controls, bookmarks and the table of contents close at hand.",
    },
    {
      src: "assets/img/screens/ask.webp",
      alt: "The Ask screen with suggested questions about the Trinity, baptism, Augustine on grace and the Nicene Creed",
      title: "Ask across your library",
      caption:
        "Draw on the works you have installed, with suggested questions to get you started.",
    },
    {
      src: "assets/img/screens/theme.webp",
      alt: "Theme settings with dark appearance and the slate-blue accent selected, above a list of reading themes",
      title: "Make it your own",
      caption:
        "Light, dark or system appearance, with accent colours and reading themes to suit you.",
    },
    {
      src: "assets/img/screens/notes.webp",
      alt: "The Notes screen with Notes and Highlights tabs, a search field and instructions for adding a note while reading",
      title: "Keep your place—and your thoughts",
      caption:
        "Write notes against any verse or paragraph, then find them alongside your highlights.",
    },
  ];

  var root = document.querySelector("[data-carousel]");
  if (!root) return;

  var track = root.querySelector("[data-carousel-track]");
  var dots = root.querySelector("[data-carousel-dots]");
  var prev = root.querySelector("[data-carousel-prev]");
  var next = root.querySelector("[data-carousel-next]");

  SLIDES.forEach(function (slide, i) {
    var fig = document.createElement("figure");
    fig.className = "slide";
    fig.innerHTML =
      '<div class="phone"><div class="phone__screen">' +
      '<img src="' +
      slide.src +
      '" alt="' +
      slide.alt.replace(/"/g, "&quot;") +
      '" width="600" height="1305" loading="' +
      (i === 0 ? "eager" : "lazy") +
      '"></div></div>' +
      '<figcaption class="slide__caption"><h3>' +
      slide.title +
      "</h3><p>" +
      slide.caption +
      "</p></figcaption>";
    track.appendChild(fig);

    var dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("role", "tab");
    dot.setAttribute("aria-label", slide.title);
    dot.addEventListener("click", function () {
      scrollTo(i);
    });
    dots.appendChild(dot);
  });

  var slides = Array.prototype.slice.call(track.children);
  var current = 0;

  function scrollTo(i) {
    var el = slides[i];
    if (!el) return;
    // Paint the new state *before* scrolling rather than waiting for the scroll
    // to settle. Deriving it only from the scroll event means the dots and the
    // arrows lag a smooth scroll by its whole duration — and freeze completely
    // wherever requestAnimationFrame is throttled, which is any background tab.
    paint(i);
    // Centre the slide in the track by hand. `scrollIntoView` would also scroll
    // the *page* vertically to reach it, which yanks the reader down to the
    // carousel every time they press an arrow.
    track.scrollTo({
      left: el.offsetLeft - (track.clientWidth - el.clientWidth) / 2,
      behavior: "smooth",
    });
  }

  /** Which slide is nearest the centre of the viewport right now. */
  function nearest() {
    var mid = track.scrollLeft + track.clientWidth / 2;
    var best = 0;
    var bestGap = Infinity;
    slides.forEach(function (el, i) {
      var gap = Math.abs(el.offsetLeft + el.clientWidth / 2 - mid);
      if (gap < bestGap) {
        bestGap = gap;
        best = i;
      }
    });
    return best;
  }

  /** Reflect [index] — or, with no argument, whatever the track is scrolled to. */
  function paint(index) {
    current = index == null ? nearest() : index;
    slides.forEach(function (el, i) {
      el.classList.toggle("is-active", i === current);
    });
    Array.prototype.forEach.call(dots.children, function (d, i) {
      d.setAttribute("aria-selected", String(i === current));
    });
    prev.disabled = current === 0;
    next.disabled = current === slides.length - 1;
  }

  prev.addEventListener("click", function () {
    scrollTo(current - 1);
  });
  next.addEventListener("click", function () {
    scrollTo(current + 1);
  });

  track.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      scrollTo(current + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      scrollTo(current - 1);
    }
  });

  // Coalesce scroll events; the handler would otherwise run on every pixel of a
  // trackpad flick. requestAnimationFrame is the right tool when the page is
  // being painted and the wrong one when it is not — it simply never fires in a
  // background tab, which would leave the dots frozen mid-swipe. So: rAF when
  // it is available, and a timeout as the floor.
  var queued = false;
  var frame =
    window.requestAnimationFrame ||
    function (fn) {
      return setTimeout(fn, 16);
    };
  track.addEventListener(
    "scroll",
    function () {
      if (queued) return;
      queued = true;
      frame(function () {
        queued = false;
        paint();
      });
    },
    { passive: true }
  );

  window.addEventListener("resize", paint);
  paint();
})();
