(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const themeButton = $("#theme-toggle");
  const toast = $("#toast");
  let toastTimer;
  const notify = message => {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2300);
  };

  // Theme preference: explicit user choice wins; otherwise follow the OS.
  const storedTheme = (() => { try { return localStorage.getItem("itworld-social-theme"); } catch { return null; } })();
  const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  function setTheme(theme) {
    document.body.dataset.theme = theme;
    const dark = theme === "dark";
    if (themeButton) {
      themeButton.textContent = dark ? "☾" : "☼";
      themeButton.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
      themeButton.title = dark ? "Switch to light theme" : "Switch to dark theme";
    }
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = dark ? "#0e141b" : "#17212d";
  }
  setTheme(storedTheme === "dark" || storedTheme === "light" ? storedTheme : (systemDark ? "dark" : "light"));
  themeButton?.addEventListener("click", () => {
    const next = document.body.dataset.theme === "dark" ? "light" : "dark";
    setTheme(next);
    try { localStorage.setItem("itworld-social-theme", next); } catch {}
  });

  // Search and feed filters operate on the visible demo cards.
  const search = $("#search");
  let activeFilter = "all";
  function applyFeedView() {
    const query = (search?.value || "").trim().toLocaleLowerCase();
    let visible = 0;
    $$(".post-card").forEach(card => {
      const category = card.dataset.category || "";
      const matchesFilter = activeFilter === "all" ||
        (activeFilter === "favorites" && card.querySelector(".save-action")?.classList.contains("saved")) ||
        (activeFilter === "friends" && category === "friends") ||
        (activeFilter === "groups" && category === "groups");
      const matchesQuery = !query || (card.dataset.search + " " + card.textContent).toLocaleLowerCase().includes(query);
      card.hidden = !(matchesFilter && matchesQuery);
      if (!card.hidden) visible++;
    });
    const status = $("#feed-status");
    if (status) status.textContent = visible ? "Sample UI content — connect the Social API to load real community posts." : "No posts match this filter. Try another view or search term.";
  }
  $$(".feed-tab").forEach(button => button.addEventListener("click", () => {
    activeFilter = button.dataset.filter || "all";
    $$(".feed-tab").forEach(item => item.classList.toggle("active", item === button));
    applyFeedView();
  }));
  search?.addEventListener("input", applyFeedView);

  // Local interaction previews. These do not persist to a server.
  $$(".like-action").forEach(button => button.addEventListener("click", () => {
    const liked = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(liked));
    button.classList.toggle("liked", liked);
    const count = button.querySelector("span");
    if (count) {
      const number = Number.parseInt(count.textContent, 10) || 0;
      count.textContent = String(Math.max(0, number + (liked ? 1 : -1)));
    }
    button.firstChild.textContent = liked ? "♥ " : "♡ ";
  }));

  const savedTitles = new Map();
  function renderSaved() {
    const list = $("#saved-list");
    const empty = $("#saved-empty");
    if (!list) return;
    list.replaceChildren();
    savedTitles.forEach(title => {
      const item = document.createElement("div");
      item.className = "saved-item";
      item.textContent = title;
      list.append(item);
    });
    if (empty) empty.hidden = savedTitles.size > 0;
  }
  $$(".save-action").forEach(button => button.addEventListener("click", () => {
    const card = button.closest(".post-card");
    const title = card?.querySelector(".post-author strong")?.textContent || "Community post";
    const saved = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(saved));
    button.classList.toggle("saved", saved);
    button.textContent = saved ? "▣" : "▢";
    if (saved) savedTitles.set(card, title); else savedTitles.delete(card);
    renderSaved();
    notify(saved ? "Saved to your reading list" : "Removed from saved posts");
    if (activeFilter === "favorites") applyFeedView();
  }));

  $$(".comment-action").forEach(button => button.addEventListener("click", () => notify("Comments will be available when the Social API is connected.")));
  $$(".more-btn").forEach(button => button.addEventListener("click", () => notify("Post options will be available with your account.")));
  $$(".share-action").forEach(button => button.addEventListener("click", async () => {
    const card = button.closest(".post-card");
    const author = card?.querySelector(".post-author strong")?.textContent || "ITWORLDKL Community";
    const data = { title: "ITWORLDKL Social Hub", text: "Community post by " + author, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(data.url); notify("Page link copied"); }
      else notify("Sharing is not supported in this browser.");
    } catch (error) { if (error?.name !== "AbortError") notify("Could not share this post."); }
  }));

  $$(".follow-btn").forEach(button => button.addEventListener("click", () => {
    const following = button.classList.toggle("following");
    button.textContent = following ? "Following" : "Follow";
  }));

  // Composer preview appends a local draft card only; backend publishing is not wired.
  const dialog = $("#composer-dialog");
  const composerOpen = $("#composer-open");
  const postText = $("#post-text");
  const publish = $("#publish-post");
  const openComposer = () => {
    if (typeof dialog?.showModal === "function") dialog.showModal();
    else notify("Post composer is not supported in this browser.");
    postText?.focus();
  };
  composerOpen?.addEventListener("click", openComposer);
  $("#photo-open")?.addEventListener("click", openComposer);
  $("#story-add")?.addEventListener("click", () => notify("Story uploads will be enabled with media storage."));
  $$(".story").forEach(button => button.addEventListener("click", () => {
    const name = button.dataset.story || "Community";
    notify(name === "Your story" ? "Story uploads will be enabled with media storage." : "Story preview: " + name);
  }));
  publish?.addEventListener("click", event => {
    event.preventDefault();
    const text = postText?.value.trim();
    if (!text) { postText?.focus(); return; }
    const card = document.createElement("article");
    card.className = "post-card panel";
    card.dataset.category = "friends";
    card.dataset.search = text.toLocaleLowerCase();
    const head = document.createElement("header");
    head.className = "post-head";
    const avatar = document.createElement("div");
    avatar.className = "avatar avatar-self";
    avatar.textContent = "A";
    const author = document.createElement("div");
    author.className = "post-author";
    const strong = document.createElement("strong");
    strong.textContent = "You";
    const meta = document.createElement("span");
    meta.textContent = "Just now · Friends";
    author.append(strong, meta);
    head.append(avatar, author);
    const copy = document.createElement("p");
    copy.className = "post-copy";
    copy.textContent = text;
    const foot = document.createElement("footer");
    foot.className = "post-actions";
    const like = document.createElement("button");
    like.className = "post-action like-action";
    like.type = "button";
    like.setAttribute("aria-pressed", "false");
    like.innerHTML = '♡ <span>0</span>';
    like.addEventListener("click", () => {
      const liked = like.getAttribute("aria-pressed") !== "true";
      like.setAttribute("aria-pressed", String(liked));
      like.classList.toggle("liked", liked);
      like.innerHTML = (liked ? "♥ " : "♡ ") + "<span>" + (liked ? "1" : "0") + "</span>";
    });
    foot.append(like);
    card.append(head, copy, foot);
    $("#posts")?.prepend(card);
    postText.value = "";
    dialog.close();
    activeFilter = "all";
    $$(".feed-tab").forEach(item => item.classList.toggle("active", item.dataset.filter === "all"));
    applyFeedView();
    notify("Local preview created — not published to the server.");
  });
  dialog?.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });

  renderSaved();
})();