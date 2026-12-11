/* Council home page: the works ribbon, the pinned phone and the Ask replay.
 * The page reads fully without this file; it only adds the motion. */
{
  // Real titles from the catalogue, two rows drifting in opposite directions.
  const A = [["Confessions", "Augustine"], ["On the Incarnation of the Word", "Athanasius"], ["The Institutes of the Christian Religion", "John Calvin"], ["Summa Theologiae", "Thomas Aquinas"], ["The Imitation of Christ", "Thomas à Kempis"], ["The Pilgrim's Progress", "John Bunyan"], ["The Didache", "c. 100"], ["Religious Affections", "Jonathan Edwards"], ["Catechetical Lectures", "Cyril of Jerusalem"], ["No Cross, No Crown", "William Penn"], ["The Large Catechism", "Martin Luther"], ["City of God", "Augustine"]];
  const B = [["Morning and Evening", "C. H. Spurgeon"], ["The Saints' Everlasting Rest", "Richard Baxter"], ["A Serious Call to a Devout and Holy Life", "William Law"], ["Of the Mortification of Sin in Believers", "John Owen"], ["The Heidelberg Catechism", "1563"], ["Life of St. Anthony", "Athanasius"], ["The True Christian Faith", "Menno Simons"], ["Holiness", "J. C. Ryle"], ["A Plain Account of Christian Perfection", "John Wesley"], ["The Journal of John Woolman", "John Woolman"], ["Olney Hymns", "John Newton"], ["The Longer Catechism of the Orthodox Church", "Philaret of Moscow"]];
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const row = (xs) => xs.map(([t, a]) => `<span>${esc(t)}<i>${esc(a)}</i></span>`).join("");
  // Each row holds its list twice so the loop is seamless; the copy is hidden from screen readers.
  document.getElementById("r1").innerHTML = row(A) + `<span class="dup" aria-hidden="true">${row(A)}</span>`;
  document.getElementById("r2").innerHTML = row(B) + `<span class="dup" aria-hidden="true">${row(B)}</span>`;

  // Pinned story: which caption and screen show depends on how far through the section you are.
  const story = document.getElementById("story");
  const caps = [...story.querySelectorAll(".cap")];
  const shots = [...story.querySelectorAll(".screen img")];
  const dots = [...story.querySelectorAll(".dots i")];
  let at = -1;
  const show = (i) => {
    if (i === at) return; at = i;
    caps.forEach((c, k) => c.classList.toggle("on", k === i));
    shots.forEach((s, k) => s.classList.toggle("on", k === i));
    dots.forEach((d, k) => d.classList.toggle("on", k === i));
  };
  let ticking = false;
  const onScroll = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const r = story.getBoundingClientRect();
      const span = story.offsetHeight - innerHeight;
      const p = Math.min(Math.max(-r.top / span, 0), 0.9999);
      show(Math.floor(p * caps.length));
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  // Two steps turn through a few screens while they are showing: translations, then themes.
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const img of story.querySelectorAll("[data-cycle]")) {
    const list = img.dataset.cycle.split(" ");
    list.forEach((n) => { const i = new Image(); i.src = `assets/img/screens/${n}.webp`; });
    let k = 0;
    if (!calm) setInterval(() => {
      if (!img.classList.contains("on") || document.hidden) return;
      k = (k + 1) % list.length; img.src = `assets/img/screens/${list[k]}.webp`;
    }, 2000);
  }

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const QUESTION = $("q").textContent;
  const ANSWER = "Augustine explains that human hearts are restless until they rest in God because God made us for Himself [4]. He notes that while man bears the witness of sin and mortality, he is moved to delight in praising God, recognizing that God's power and wisdom have no end [4]. The restlessness stems from the desire to find rest in God, as expressed in the phrase “our hearts are restless until they rest in You” [4].";
  const fmt = (s) => s.replace(/\s?\[(\d)\]/g, "<sup>[$1]</sup>");

  // The markup holds the finished answer, so the page reads without JavaScript.
  // With it, the answer is cleared and replayed when it scrolls into view.
  const reset = () => {
    $("demo").classList.remove("open"); $("q").classList.remove("on"); $("src").classList.remove("on");
    $("hit").classList.remove("hit"); $("ans").innerHTML = ""; $("replay").classList.remove("on");
  };
  if (!still) reset();

  // Plays the Ask replay: type, send, answer, sources, open the cited passage.
  let run = 0;
  async function play() {
    const me = ++run, live = () => me === run;
    const demo = $("demo"), typing = $("typing");
    reset();
    if (still) {
      $("q").classList.add("on"); $("ans").innerHTML = fmt(ANSWER); $("src").classList.add("on");
      $("hit").classList.add("hit"); demo.classList.add("open"); return;
    }
    typing.className = "typed"; typing.textContent = "";
    await wait(500);
    for (let i = 1; i <= QUESTION.length && live(); i++) {
      typing.innerHTML = QUESTION.slice(0, i).replace(/&/g, "&amp;").replace(/</g, "&lt;") + '<i class="caret"></i>';
      await wait(26 + Math.random() * 30);
    }
    if (!live()) return;
    await wait(350);
    typing.className = ""; typing.textContent = "Ask a question";
    $("q").classList.add("on"); $("think").classList.add("on");
    await wait(1300); if (!live()) return;
    $("think").classList.remove("on");
    const words = ANSWER.split(" ");
    for (let i = 1; i <= words.length && live(); i++) {
      $("ans").innerHTML = fmt(words.slice(0, i).join(" "));
      await wait(34);
    }
    if (!live()) return;
    await wait(300); $("src").classList.add("on");
    await wait(1400); if (!live()) return;
    $("hit").classList.add("hit");
    await wait(500); if (!live()) return;
    demo.classList.add("open");
    await wait(3200); if (live()) $("replay").classList.add("on");
  }
  $("replay").addEventListener("click", play);
  const seen = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { seen.disconnect(); play(); }
  }, { threshold: 0.35 });
  seen.observe($("demo"));
}
