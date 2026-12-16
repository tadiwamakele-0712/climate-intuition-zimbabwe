(() => {
  const header = document.querySelector(".site-header");
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector("#site-nav");
  const themeToggle = document.querySelector(".theme-toggle");
  const form = document.querySelector("#contact-form");
  const status = document.querySelector("#form-status");
  const year = document.querySelector("#year");
  const newsList = document.querySelector("#news-list");
  const root = document.documentElement;

  if (year) {
    year.textContent = String(new Date().getFullYear());
  }

  const getTheme = () => root.getAttribute("data-theme") === "dark" ? "dark" : "light";

  const setTheme = (theme) => {
    root.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("ciz-theme", theme);
    } catch (_) {
      /* ignore storage errors */
    }
    if (themeToggle) {
      themeToggle.setAttribute(
        "aria-label",
        theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
      );
    }
  };

  if (!root.getAttribute("data-theme")) {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    setTheme(prefersDark ? "dark" : "light");
  } else if (themeToggle) {
    themeToggle.setAttribute(
      "aria-label",
      getTheme() === "dark" ? "Switch to light mode" : "Switch to dark mode"
    );
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      setTheme(getTheme() === "dark" ? "light" : "dark");
    });
  }

  const onScroll = () => {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 12);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (toggle && nav) {
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      nav.classList.toggle("is-open", open);
      document.body.style.overflow = open ? "hidden" : "";
    };

    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      setOpen(open);
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setOpen(false);
    });
  }

  const observeReveal = (items) => {
    if (!items.length) return;

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.2, rootMargin: "0px 0px -40px 0px" }
      );

      items.forEach((item, index) => {
        item.style.transitionDelay = `${(index % 4) * 80}ms`;
        observer.observe(item);
      });
    } else {
      items.forEach((item) => item.classList.add("is-visible"));
    }
  };

  observeReveal(document.querySelectorAll(".work-item, .objective-item"));

  const escapeHtml = (value) =>
    String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const formatNewsDate = (value) => {
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const renderNews = (items) => {
    if (!newsList) return;

    if (!items.length) {
      newsList.innerHTML = "<p class=\"news-loading\">No updates published yet.</p>";
      return;
    }

    newsList.innerHTML = items
      .map(
        (item) => `
          <article class="news-item">
            <time class="news-date" datetime="${escapeHtml(item.date)}">${escapeHtml(formatNewsDate(item.date))}</time>
            <div>
              <h3>${escapeHtml(item.title)}</h3>
              <p>${escapeHtml(item.summary)}</p>
            </div>
          </article>
        `
      )
      .join("");

    observeReveal(newsList.querySelectorAll(".news-item"));
  };

  const applySiteContent = (site) => {
    if (!site) return;

    document.querySelectorAll("[data-cms=\"organisation\"]").forEach((el) => {
      el.textContent = site.organisation || el.textContent;
    });

    document.querySelectorAll("[data-cms=\"address\"]").forEach((el) => {
      el.textContent = site.address || el.textContent;
    });

    document.querySelectorAll("[data-cms=\"focus\"]").forEach((el) => {
      el.textContent = site.focus || el.textContent;
    });

    document.querySelectorAll("[data-cms=\"phone-link\"]").forEach((el) => {
      if (site.phone) el.setAttribute("href", `tel:${site.phone}`);
      if (site.phone_display) el.textContent = site.phone_display;
    });

    document.querySelectorAll("[data-cms=\"whatsapp-link\"]").forEach((el) => {
      if (site.whatsapp) el.setAttribute("href", `https://wa.me/${site.whatsapp}`);
    });
  };

  const loadCmsContent = async () => {
    try {
      const [newsRes, siteRes] = await Promise.all([
        fetch(`content/news.json?v=${Date.now()}`, { cache: "no-store" }),
        fetch(`content/site.json?v=${Date.now()}`, { cache: "no-store" }),
      ]);

      if (newsRes.ok) {
        const newsData = await newsRes.json();
        const items = Array.isArray(newsData.items) ? newsData.items : [];
        items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
        renderNews(items);
      } else if (newsList) {
        newsList.innerHTML = "<p class=\"news-loading\">Unable to load updates right now.</p>";
      }

      if (siteRes.ok) {
        applySiteContent(await siteRes.json());
      }
    } catch (_) {
      if (newsList) {
        newsList.innerHTML = "<p class=\"news-loading\">Unable to load updates right now.</p>";
      }
    }
  };

  loadCmsContent();

  if (form && status) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      status.classList.remove("is-error");

      const data = new FormData(form);
      const name = String(data.get("name") || "").trim();
      const email = String(data.get("email") || "").trim();
      const message = String(data.get("message") || "").trim();

      if (!name || !email || !message) {
        status.textContent = "Please complete all required fields.";
        status.classList.add("is-error");
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        status.textContent = "Please enter a valid email address.";
        status.classList.add("is-error");
        return;
      }

      status.textContent = "Thank you — your message has been noted. We will be in touch soon.";
      form.reset();
    });
  }
})();
