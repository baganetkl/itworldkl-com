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

  const shoutForm = $("#shout-form");
  const shoutInput = $("#shout-input");
  const shoutMessages = $("#shout-messages");
  const shoutStatus = $("#shout-status");
  const shoutButton = shoutForm?.querySelector("button");

  function renderShouts(items) {
    if (!shoutMessages) return;
    const fragment = document.createDocumentFragment();
    items.forEach(item => {
      const row = document.createElement("div");
      row.className = "shout-message";
      const author = document.createElement("b");
      author.textContent = item.author || "Guest";
      const message = document.createElement("span");
      message.textContent = item.message || "";
      const time = document.createElement("small");
      const date = new Date(item.createdAt);
      time.textContent = Number.isNaN(date.valueOf()) ? "Recently" :
        new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
      row.append(author, message, time);
      fragment.append(row);
    });
    shoutMessages.replaceChildren(fragment);
    shoutMessages.scrollTop = shoutMessages.scrollHeight;
  }

  async function loadShouts() {
    if (!shoutMessages) return;
    try {
      const response = await fetch(API_BASE_URL + "/api/shouts", { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) throw new Error("Shoutbox API returned " + response.status);
      const payload = await response.json();
      renderShouts(Array.isArray(payload.items) ? payload.items : []);
      if (shoutStatus) shoutStatus.textContent = "Messages update automatically.";
    } catch (error) {
      if (shoutStatus) shoutStatus.textContent = "Community messages are temporarily unavailable.";
      console.error("ITWORLDKL Shoutbox:", error);
    }
  }

  shoutForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const message = shoutInput?.value.trim();
    if (!message || !shoutButton) return;
    shoutButton.disabled = true;
    if (shoutStatus) shoutStatus.textContent = "Sending…";
    try {
      const response = await fetch(API_BASE_URL + "/api/shouts", {
        method: "POST",
        headers: { "Accept": "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ author: "Guest", message })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Message could not be sent");
      shoutInput.value = "";
      await loadShouts();
      if (shoutStatus) shoutStatus.textContent = "Message published.";
    } catch (error) {
      if (shoutStatus) shoutStatus.textContent = error.message || "Message could not be sent.";
    } finally {
      shoutButton.disabled = false;
      shoutInput?.focus();
    }
  });

  loadShouts();
  const shoutRefresh = window.setInterval(loadShouts, 15000);
  window.addEventListener("pagehide", () => window.clearInterval(shoutRefresh));

  // Live public data integrations (read-only API hosted on Cloudflare Workers).
  const API_BASE_URL = "https://itworldkl-api.baganetkl.workers.dev";

  // HLS live player. The playback URL is supplied by the Worker at runtime.
  const liveButton = $("#live-play");
  const liveVideo = $("#live-video");
  const livePlaceholder = $("#live-placeholder");
  const liveStatus = $("#live-status");
  const liveIndicator = $("#live-indicator");
  let hlsPlayer = null;
  let livePlaybackUrl = null;
  let hlsLoaderPromise = null;

  function setLiveState(message, state = "offline") {
    if (liveStatus) liveStatus.textContent = message;
    if (liveIndicator) {
      liveIndicator.lastChild.textContent = " " + state.toUpperCase();
      liveIndicator.classList.toggle("is-live", state === "live");
      liveIndicator.classList.toggle("is-ready", state === "ready");
    }
  }

  function loadHlsLibrary() {
    if (window.Hls) return Promise.resolve(window.Hls);
    if (hlsLoaderPromise) return hlsLoaderPromise;
    hlsLoaderPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/hls.js@1";
      script.async = true;
      script.onload = () => window.Hls ? resolve(window.Hls) : reject(new Error("HLS.js failed to initialize"));
      script.onerror = () => reject(new Error("Could not load the HLS playback library"));
      document.head.append(script);
    });
    return hlsLoaderPromise;
  }

  async function configureLivePlayer() {
    if (!liveVideo || !liveButton) return;
    liveButton.disabled = true;
    setLiveState("Connecting to the live player…", "offline");
    try {
      const response = await fetch(API_BASE_URL + "/api/live", {
        headers: { "Accept": "application/json" },
        cache: "no-store"
      });
      if (!response.ok) throw new Error("Live API returned HTTP " + response.status);
      const config = await response.json();
      if (!config.configured || !config.playbackUrl) {
        setLiveState(config.message || "Live broadcast is not configured yet.", "offline");
        return;
      }

      const source = new URL(config.playbackUrl);
      if (source.protocol !== "https:" || !/\.m3u8$/i.test(source.pathname)) {
        throw new Error("The configured stream must be an HTTPS HLS manifest");
      }
      livePlaybackUrl = source.href;
      let Hls = null;
      try {
        Hls = await loadHlsLibrary();
      } catch (libraryError) {
        if (!liveVideo.canPlayType("application/vnd.apple.mpegurl")) throw libraryError;
      }
      if (Hls && Hls.isSupported()) {
        if (hlsPlayer) hlsPlayer.destroy();
        hlsPlayer = new Hls({ enableWorker: true, lowLatencyMode: true, liveSyncDurationCount: 3 });
        hlsPlayer.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hlsPlayer.startLoad();
            setLiveState("Reconnecting to the live stream…", "ready");
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hlsPlayer.recoverMediaError();
            setLiveState("Recovering video playback…", "ready");
          } else {
            setLiveState("Stream playback failed. Check the broadcast source.", "offline");
            hlsPlayer.destroy();
            hlsPlayer = null;
          }
        });
        hlsPlayer.loadSource(livePlaybackUrl);
        hlsPlayer.attachMedia(liveVideo);
      } else if (liveVideo.canPlayType("application/vnd.apple.mpegurl")) {
        liveVideo.src = livePlaybackUrl;
      } else {
        throw new Error("This browser does not support HLS playback");
      }

      if (livePlaceholder) livePlaceholder.hidden = true;
      liveVideo.hidden = false;
      liveButton.textContent = "Ⅱ";
      liveButton.setAttribute("aria-label", "Pause live stream");
      liveButton.setAttribute("aria-pressed", "true");
      setLiveState("Stream configured. Starting playback…", "ready");
      try {
        await liveVideo.play();
      } catch {
        setLiveState("Stream ready. Press Play in the video controls.", "ready");
      }
    } catch (error) {
      setLiveState(error.message || "Unable to load the live stream.", "offline");
      console.error("ITWORLDKL live player:", error);
    } finally {
      liveButton.disabled = false;
    }
  }

  liveButton?.addEventListener("click", async () => {
    if (!liveVideo) return;
    if (liveVideo.hidden) {
      await configureLivePlayer();
      return;
    }
    if (liveVideo.paused) {
      try {
        await liveVideo.play();
      } catch {
        setLiveState("Press Play in the video controls to start.", "ready");
      }
    } else {
      liveVideo.pause();
    }
  });

  liveVideo?.addEventListener("playing", () => {
    if (liveButton) {
      liveButton.textContent = "Ⅱ";
      liveButton.setAttribute("aria-label", "Pause live stream");
      liveButton.setAttribute("aria-pressed", "true");
    }
    setLiveState("Live stream is playing.", "live");
  });
  liveVideo?.addEventListener("pause", () => {
    if (liveVideo.ended || liveVideo.hidden) return;
    if (liveButton) {
      liveButton.textContent = "▶";
      liveButton.setAttribute("aria-label", "Resume live stream");
      liveButton.setAttribute("aria-pressed", "false");
    }
    setLiveState("Playback paused.", "ready");
  });
  liveVideo?.addEventListener("waiting", () => setLiveState("Buffering live stream…", "ready"));
  liveVideo?.addEventListener("error", () => setLiveState("Unable to play this stream. Check its HLS URL and CORS settings.", "offline"));




  const productGrid = $("#jersey-product-grid");
  const catalogMore = $("#catalog-more");
  const catalogCount = $("#catalog-count");
  const WHATSAPP_NUMBER = "601126238907";
  const CATALOG_PAGE_SIZE = 12;
  let catalogItems = [];
  let catalogVisible = 0;

  function createProductCard(filename) {
    const id = filename.replace(/\.(?:webp|jpg)$/i, "");
    const imageUrl = "https://cdn.itworldkl.com/photo/" + filename;
    const card = document.createElement("article");
    card.className = "product-card r2-product-card catalog-product-card";
    const preview = document.createElement("button");
    preview.className = "catalog-image-button";
    preview.type = "button";
    preview.setAttribute("aria-label", "Zoom product " + id);
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = "IT WORLD JERSEY Design " + id;
    image.loading = "lazy";
    image.decoding = "async";
    preview.append(image);
    const meta = document.createElement("div");
    meta.className = "product-meta";
    const details = document.createElement("div");
    const name = document.createElement("b");
    name.textContent = "Designed " + id;
    const price = document.createElement("small");
    price.textContent = "Price on request";
    details.append(name, price);
    const order = document.createElement("button");
    order.className = "catalog-order-button";
    order.type = "button";
    order.textContent = "Order ↗";
    meta.append(details, order);
    card.append(preview, meta);
    const open = () => openProduct(filename);
    preview.addEventListener("click", open);
    order.addEventListener("click", open);
    return card;
  }

  let productDialog;
  function ensureProductDialog() {
    if (productDialog) return productDialog;
    productDialog = document.createElement("dialog");
    productDialog.className = "product-dialog";
    productDialog.setAttribute("aria-label", "Product details");
    productDialog.innerHTML = '<div class="product-dialog-panel"><button class="product-dialog-close" type="button" aria-label="Close">×</button><img class="product-dialog-image" alt=""><div class="product-dialog-info"><div><span class="eyebrow">IT WORLD JERSEY</span><h3 class="product-dialog-title"></h3><p class="product-dialog-price">Price on request</p></div><div class="product-dialog-actions"><a class="product-download" target="_blank" rel="noopener noreferrer">Open / Download image ↗</a><a class="product-whatsapp" target="_blank" rel="noopener noreferrer">Chat to Ask / Click to Order ↗</a></div></div></div>';
    document.body.append(productDialog);
    productDialog.querySelector(".product-dialog-close").addEventListener("click", () => productDialog.close());
    productDialog.addEventListener("click", event => {
      if (event.target === productDialog) productDialog.close();
    });
    return productDialog;
  }

  function openProduct(filename) {
    const dialog = ensureProductDialog();
    const id = filename.replace(/\.(?:webp|jpg)$/i, "");
    const imageUrl = "https://cdn.itworldkl.com/photo/" + filename;
    const message = [
      "Hello IT WORLD JERSEY! I would like to order this product.",
      "Product Name: Designed " + id,
      "Design: Design " + id,
      "Product ID: " + id,
      "Product Image: " + imageUrl,
      "Please confirm price and availability. Thank you!"
    ].join("\n");
    dialog.querySelector(".product-dialog-image").src = imageUrl;
    dialog.querySelector(".product-dialog-image").alt = "Design " + id;
    dialog.querySelector(".product-dialog-title").textContent = "Designed " + id;
    dialog.querySelector(".product-download").href = imageUrl;
    dialog.querySelector(".product-whatsapp").href = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
    if (!dialog.open) dialog.showModal();
  }

  function renderCatalogPage() {
    if (!productGrid) return;
    const end = Math.min(catalogVisible + CATALOG_PAGE_SIZE, catalogItems.length);
    const fragment = document.createDocumentFragment();
    catalogItems.slice(catalogVisible, end).forEach(filename => fragment.append(createProductCard(filename)));
    productGrid.append(fragment);
    catalogVisible = end;
    if (catalogCount) catalogCount.textContent = "Showing " + catalogVisible + " of " + catalogItems.length + " designs";
    if (catalogMore) catalogMore.hidden = catalogVisible >= catalogItems.length;
  }

  async function loadProductCatalog() {
    if (!productGrid) return;
    try {
      const response = await fetch("./product-catalog.json", { headers: { Accept: "application/json" }, cache: "no-cache" });
      if (!response.ok) throw new Error("Catalogue returned HTTP " + response.status);
      const payload = await response.json();
      if (!Array.isArray(payload.products) || payload.products.length === 0) throw new Error("Catalogue is empty");
      catalogItems = payload.products.filter(filename => typeof filename === "string" && /^[A-Za-z0-9]+\.(?:webp|jpg)$/i.test(filename));
      productGrid.replaceChildren();
      renderCatalogPage();
    } catch (error) {
      const message = document.createElement("p");
      message.className = "catalog-loading";
      message.textContent = "Product catalogue is temporarily unavailable. Please try again later.";
      productGrid.replaceChildren(message);
      if (catalogCount) catalogCount.textContent = "";
      console.error("ITWORLDKL product catalogue:", error);
    }
  }
  catalogMore?.addEventListener("click", renderCatalogPage);
  loadProductCatalog();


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