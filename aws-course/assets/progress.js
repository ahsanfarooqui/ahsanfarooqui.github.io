// Lesson progress, stored only in this browser (localStorage).
(function () {
  const KEY = "cloud-from-zero-done";
  const load = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch (e) { return new Set(); } };
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch (e) { } };
  let done = load();

  function paint() {
    document.querySelectorAll("[data-slug]").forEach((el) => {
      if (el.tagName === "ARTICLE") return;
      el.classList.toggle("done", done.has(el.dataset.slug));
    });
    const art = document.querySelector("article[data-slug]");
    if (art) {
      const is = done.has(art.dataset.slug);
      const btn = art.querySelector(".markdone");
      const badge = art.querySelector(".donebadge");
      if (badge) badge.hidden = !is;
      if (btn) {
        btn.classList.toggle("isdone", is);
        btn.textContent = is ? "✓ Completed (click to undo)" : btn.dataset.label;
      }
    }
    const rows = [...document.querySelectorAll(".lrow[data-slug]")];
    const txt = document.getElementById("progtext");
    if (rows.length && txt) {
      const n = rows.filter((r) => done.has(r.dataset.slug)).length;
      txt.textContent = n ? `${n} of ${rows.length} lessons completed` : "";
      const next = rows.find((r) => !done.has(r.dataset.slug));
      const start = document.getElementById("startbtn");
      if (start && n && next) {
        start.href = next.getAttribute("href");
        start.textContent = "Continue: lesson " + next.querySelector(".n").textContent;
      } else if (start && n && !next) {
        start.textContent = "Course complete: review lesson 1";
      }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const art = document.querySelector("article[data-slug]");
    const btn = art && art.querySelector(".markdone");
    if (btn) {
      btn.dataset.label = btn.textContent;
      btn.addEventListener("click", () => {
        const s = art.dataset.slug;
        done = load();
        done.has(s) ? done.delete(s) : done.add(s);
        save(done);
        paint();
      });
    }
    paint();
  });
})();
