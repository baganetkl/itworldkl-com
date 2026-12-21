(() => {
  const $ = (selector, root=document) => root.querySelector(selector);
  const menuButton = $(".menu-toggle");
  const nav = $(".main-nav");
  menuButton?.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.textContent = open ? "✕" : "☰";
  });
  nav?.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    nav.classList.remove("open"); menuButton?.setAttribute("aria-expanded","false");
    if (menuButton) menuButton.textContent = "☰";
  }));
  $("#today").textContent = new Intl.DateTimeFormat("en", {weekday:"short",month:"short",day:"numeric"}).format(new Date());
  $("#year").textContent = new Date().getFullYear();
  $("#search-toggle")?.addEventListener("click", () => {
    const panel = $(".search-panel"); panel.hidden = !panel.hidden;
    if (!panel.hidden) $("#site-search").focus();
  });
  $("#site-search")?.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    const query = event.currentTarget.value.trim().toLowerCase();
    const targets = [...document.querySelectorAll("main section[id], .service-card[id]")];
    const match = targets.find(el => (el.id + " " + el.textContent).toLowerCase().includes(query));
    if (match) { match.scrollIntoView({behavior:"smooth",block:"start"}); $(".search-panel").hidden = true; }
  });
  document.querySelectorAll("[data-like]").forEach(button => button.addEventListener("click", () => {
    const liked = button.classList.toggle("liked"); button.innerHTML = (liked ? "♥ " : "♡ ") + "<span>" + (liked ? "Liked" : "Like") + "</span>";
  }));
  document.querySelectorAll("[data-share]").forEach(button => button.addEventListener("click", async () => {
    const data = {title:"ITWORLDKL",text:"Discover ITWORLDKL — one world, connected.",url:location.href};
    try { if (navigator.share) await navigator.share(data); else if (navigator.clipboard) { await navigator.clipboard.writeText(data.url); button.innerHTML="✓ <span>Copied</span>"; } }
    catch (error) { if (error.name !== "AbortError") button.innerHTML="↗ <span>Share</span>"; }
  }));
  $("#live-play")?.addEventListener("click", event => {
    const status = $("#live-status"); const playing = event.currentTarget.dataset.playing === "true";
    event.currentTarget.dataset.playing = String(!playing);
    event.currentTarget.textContent = playing ? "▶" : "Ⅱ";
    status.textContent = playing ? "Player integration coming soon" : "Preview mode — no live stream connected";
  });
  $("#shout-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const input = $("#shout-input"), value = input.value.trim();
    if (!value) return;
    const item = document.createElement("div"); item.className = "shout-message";
    const author = document.createElement("b"); author.textContent = "Guest";
    const message = document.createElement("span"); message.textContent = value;
    const time = document.createElement("small"); time.textContent = "Just now";
    item.append(author,message,time); $("#shout-messages").append(item);
    $("#shout-messages").scrollTop = $("#shout-messages").scrollHeight; input.value = ""; input.focus();
  });
})();