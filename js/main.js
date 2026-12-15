// Jayson Abel — header, mobile menu, active link, film player.
document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  // Header background after scrolling
  const header = document.querySelector(".site-header");
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 10);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Mobile menu
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.getElementById("site-nav");
  const setMenu = (open) => {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Close" : "Menu";
  };
  toggle.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

  // Highlight the link for the section on screen
  const links = [...nav.querySelectorAll("a")];
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${entry.target.id}`));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  document.querySelectorAll("main section[id]").forEach((s) => observer.observe(s));

  // Film player
  const player = document.querySelector("[data-player]");
  const video = document.getElementById("film-video");
  if (player && video) {
    const play = () => { video.controls = true; video.play().catch(() => {}); };
    player.querySelector(".play").addEventListener("click", play);
    video.addEventListener("play", () => player.classList.add("playing"));
    video.addEventListener("ended", () => { player.classList.remove("playing"); video.controls = false; video.load(); });
    document.querySelectorAll("[data-seek]").forEach((btn) => {
      btn.setAttribute("aria-label", `Play from ${btn.querySelector("span").textContent}`);
      btn.addEventListener("click", () => {
        const t = Number(btn.dataset.seek);
        const go = () => { video.currentTime = t; play(); };
        if (video.readyState >= 1) go(); else video.addEventListener("loadedmetadata", go, { once: true });
        player.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  }

  document.getElementById("year").textContent = new Date().getFullYear();
});
