(() => {
  "use strict";
  const upcoming = [
    ["01", "Live sale", "Jersey drop"],
    ["02", "Match day", "Sports broadcast"],
    ["03", "Esports", "Community gaming"],
    ["04", "Live sale", "New arrivals"],
    ["05", "Highlights", "Replay session"]
  ];
  const jerseys = ["07", "10", "11", "14", "18"];
  const nextRoot = document.getElementById("upNext");
  const jerseyRoot = document.getElementById("jerseyGrid");
  if (nextRoot) {
    nextRoot.innerHTML = upcoming.map(([number, title, detail]) =>
      `<article class="next-item"><span class="next-number">${number}</span><div><strong>${title}</strong><small>${detail}</small></div></article>`
    ).join("");
  }
  if (jerseyRoot) {
    jerseyRoot.innerHTML = jerseys.map(number =>
      `<article class="jersey-tile"><span>JERSEY NUMBER</span><strong>${number}</strong><span>PLACEHOLDER</span></article>`
    ).join("");
  }
  const info = document.getElementById("saleInfo");
  if (info) info.addEventListener("click", () => {
    info.textContent = "Inventory connection pending";
  });
})();