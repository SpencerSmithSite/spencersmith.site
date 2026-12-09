/* The home-page screenshot carousel.
 *
 * Slides are declared here rather than in the HTML so that an image, its alt
 * text and its label stay in one place. Adding a screenshot is one entry.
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
      lightSrc: "assets/img/screens/home-light.webp",
      alt: "The Council home screen with a daily verse, current reading and recently opened works",
      title: "Home",
    },
    {
      src: "assets/img/screens/library-installed.webp",
      alt: "The Library screen with a search field, a pinned-works area and the King James Version listed under Scripture",
      title: "Library",
    },
    {
      src: "assets/img/screens/reader-psalms.webp",
      alt: "Psalms 23 open in the Council reader, with contents, text-size and bookmark controls above the King James text",
      title: "Reader",
    },
    {
      src: "assets/img/screens/ask.webp",
      alt: "The Ask screen with suggested questions about the Trinity, baptism, Augustine on grace and the Nicene Creed",
      title: "Ask",
    },
    {
      src: "assets/img/screens/theme.webp",
      alt: "Theme settings with dark appearance and the slate-blue accent selected, above a list of reading themes",
      title: "Themes",
    },
    {
      src: "assets/img/screens/notes.webp",
      alt: "The Notes screen with Notes and Highlights tabs, a search field and instructions for adding a note while reading",
      title: "Notes",
    },
  ];

  var root = document.querySelector("[data-carousel]");
  if (!root) return;

  var track = root.querySelector("[data-carousel-track]");
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var dots = root.querySelector("[data-carousel-dots]");
  var prev = root.querySelector("[data-carousel-prev]");
  var next = root.querySelector("[data-carousel-next]");

  SLIDES.forEach(function (slide, i) {
    var fig = document.createElement("figure");
    var alt = slide.alt.replace(/"/g, "&quot;");
    var dimensions = '" width="600" height="1305" loading="eager">';
    fig.className = "slide";
    fig.innerHTML =
      '<div class="phone"><div class="phone__screen">' +
      (slide.lightSrc
        ? '<img class="theme-image theme-image--light" src="' + slide.lightSrc + '" alt="' + alt + dimensions +
          '<img class="theme-image theme-image--dark" src="' + slide.src + '" alt="' + alt + dimensions
        : '<img src="' + slide.src + '" alt="' + alt + dimensions) +
      '</div></div>' +
      '<figcaption class="slide__caption"><h3>' + slide.title + "</h3></figcaption>";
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
      behavior: reducedMotion.matches ? "auto" : "smooth",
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
