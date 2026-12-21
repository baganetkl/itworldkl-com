(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const menuButton = $(".menu-toggle");
  const nav = $(".main-nav");
  const searchPanel = $(".search-panel");
  const searchInput = $("#site-search");
  const searchStatus = $("#search-status");

  const closeMenu = () => {
    nav?.classList.remove("open");
    menuButton?.setAttribute("aria-expanded", "false");
    if (menuButton) menuButton.textContent = "☰";
  };

  menuButton?.addEventListener("click", () => {
    const open = nav?.classList.toggle("open") ?? false;
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.textContent = open ? "✕" : "☰";
  });

  nav?.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    closeMenu();
    if (searchPanel && !searchPanel.hidden) {
      searchPanel.hidden = true;
      $("#search-toggle")?.setAttribute("aria-expanded", "false");
    }
  });

  $("#today")?.replaceChildren(document.createTextNode(
    new Intl.DateTimeFormat(undefined, {
      weekday: "short", month: "short", day: "numeric"
    }).format(new Date())
  ));
  $("#year")?.replaceChildren(document.createTextNode(String(new Date().getFullYear())));

  $("#search-toggle")?.addEventListener("click", event => {
    if (!searchPanel) return;
    searchPanel.hidden = !searchPanel.hidden;
    event.currentTarget.setAttribute("aria-expanded", String(!searchPanel.hidden));
    if (!searchPanel.hidden) searchInput?.focus();
  });

  searchInput?.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const query = searchInput.value.trim().toLocaleLowerCase();
    if (!query) {
      if (searchStatus) searchStatus.textContent = "Enter a word or section name to search.";
      return;
    }

    const targets = [...document.querySelectorAll("main section[id], .service-card[id]")];
    const match = targets.find(element =>
      (element.id + " " + element.textContent).toLocaleLowerCase().includes(query)
    );

    if (match) {
      match.scrollIntoView({ behavior: "smooth", block: "start" });
      if (searchStatus) searchStatus.textContent = "Section found: " + (match.querySelector("h2, h3")?.textContent || match.id);
      searchPanel.hidden = true;
      $("#search-toggle")?.setAttribute("aria-expanded", "false");
    } else if (searchStatus) {
      searchStatus.textContent = "No matching section found. Try Jersey, Marketplace, Community or Videos.";
    }
  });

  document.querySelectorAll("[data-like]").forEach(button => {
    button.addEventListener("click", () => {
      const liked = button.classList.toggle("liked");
      button.setAttribute("aria-pressed", String(liked));
      const label = button.querySelector("span");
      if (label) label.textContent = liked ? "Liked" : "Like";
      if (button.firstChild?.nodeType === Node.TEXT_NODE) {
        button.firstChild.textContent = liked ? "♥ " : "♡ ";
      }
    });
  });

  document.querySelectorAll("[data-share]").forEach(button => {
    button.addEventListener("click", async () => {
      const shareData = {
        title: "ITWORLDKL",
        text: "Discover ITWORLDKL — one world, connected.",
        url: window.location.href
      };
      try {
        if (navigator.share) {
          await navigator.share(shareData);
        } else if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(shareData.url);
          const label = button.querySelector("span");
          if (label) label.textContent = "Copied";
        } else {
          const label = button.querySelector("span");
          if (label) label.textContent = "Share unavailable";
        }
      } catch (error) {
        if (error?.name !== "AbortError") {
          const label = button.querySelector("span");
          if (label) label.textContent = "Share unavailable";
        }
      }
    });
  });

  $("#live-play")?.addEventListener("click", event => {
    const button = event.currentTarget;
    const status = $("#live-status");
    const playing = button.dataset.playing === "true";
    button.dataset.playing = String(!playing);
    button.setAttribute("aria-pressed", String(!playing));
    button.textContent = playing ? "▶" : "Ⅱ";
    if (status) {
      status.textContent = playing
        ? "Player integration coming soon"
        : "Preview mode — no live stream connected";
    }
  });

  $("#shout-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const input = $("#shout-input");
    const messages = $("#shout-messages");
    const value = input?.value.trim();
    if (!input || !messages || !value) return;

    const item = document.createElement("div");
    item.className = "shout-message";

    const author = document.createElement("b");
    author.textContent = "Guest";
    const message = document.createElement("span");
    message.textContent = value;
    const time = document.createElement("small");
    time.textContent = "Just now";

    item.append(author, message, time);
    messages.append(item);
    messages.scrollTop = messages.scrollHeight;
    input.value = "";
    input.focus();
  });
  // Live public data integrations (read-only API hosted on Cloudflare Workers).
  const API_BASE_URL = "https://itworldkl-api.baganetkl.workers.dev";

  const formatRate = (value, currency) => {
    if (!Number.isFinite(value)) return "Unavailable";
    return new Intl.NumberFormat(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: currency === "MMK" ? 2 : 4
    }).format(value);
  };

  async function loadExchangeRates() {
    const status = $("#rate-status");
    const fields = {
      USD: $("#rate-usd"),
      SGD: $("#rate-sgd"),
      MMK: $("#rate-mmk")
    };
    try {
      const response = await fetch(API_BASE_URL + "/api/rates", {
        headers: { "Accept": "application/json" }
      });
      if (!response.ok) throw new Error("Rates API returned HTTP " + response.status);
      const payload = await response.json();
      if (payload.base !== "MYR" || !payload.rates) throw new Error("Invalid rates response");
      for (const currency of Object.keys(fields)) {
        const value = Number(payload.rates[currency]);
        fields[currency].textContent = Number.isFinite(value)
          ? formatRate(value, currency) + " " + currency
          : "Unavailable";
      }
      if (status) {
        const asOf = payload.asOf ? new Date(payload.asOf + "T00:00:00Z") : null;
        const dateText = asOf && !Number.isNaN(asOf.valueOf())
          ? new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }).format(asOf)
          : "latest available";
        status.textContent = "1 MYR reference · Updated " + dateText;
      }
    } catch (error) {
      Object.values(fields).forEach(field => { if (field) field.textContent = "Unavailable"; });
      if (status) status.textContent = "Live rates are temporarily unavailable. Please try again later.";
      console.error("ITWORLDKL exchange rates:", error);
    }
  }

  async function loadNews(region, containerId, regionLabel) {
    const container = $("#" + containerId);
    if (!container) return;
    try {
      const response = await fetch(API_BASE_URL + "/api/news?region=" + encodeURIComponent(region), {
        headers: { "Accept": "application/json" }
      });
      if (!response.ok) throw new Error("News API returned HTTP " + response.status);
      const payload = await response.json();
      if (!Array.isArray(payload.items) || payload.items.length === 0) {
        throw new Error("No headlines are currently available");
      }
      const fragment = document.createDocumentFragment();
      payload.items.slice(0, 5).forEach(item => {
        if (!item || typeof item.title !== "string" || typeof item.url !== "string") return;
        let safeUrl;
        try {
          safeUrl = new URL(item.url);
          if (safeUrl.protocol !== "https:") return;
        } catch { return; }

        const link = document.createElement("a");
        link.className = "news-link live-news-link";
        link.href = safeUrl.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        const source = document.createElement("span");
        source.className = "news-date";
        source.textContent = String(payload.source || regionLabel).toUpperCase();

        const title = document.createElement("b");
        title.textContent = item.title;

        const meta = document.createElement("small");
        const date = item.publishedAt ? new Date(item.publishedAt) : null;
        meta.textContent = date && !Number.isNaN(date.valueOf())
          ? new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date)
          : "Read full story";

        link.append(source, title, meta);
        fragment.append(link);
      });
      if (!fragment.childNodes.length) throw new Error("Feed did not contain usable headlines");
      container.replaceChildren(fragment);
    } catch (error) {
      const message = document.createElement("p");
      message.className = "feed-status";
      message.textContent = regionLabel + " headlines are temporarily unavailable. Visit the source website below.";
      container.replaceChildren(message);
      console.error("ITWORLDKL " + regionLabel + " news:", error);
    }
  }

  loadExchangeRates();
  loadNews("MY", "news-malaysia-feed", "Malaysia");
  loadNews("MM", "news-myanmar-feed", "Myanmar");

})();