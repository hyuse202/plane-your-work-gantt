// Plane Your Work Gantt: on the profile Activity page, replaces "Download today's activity" with a date picker
// (default: today) and a download button, so the CSV of any single day can be downloaded.
// Uses the same internal endpoint as Plane's own button, with the logged-in session (cookies).
(() => {
  if (window.__planeActivityDay) return;
  window.__planeActivityDay = true;

  const pad = n => String(n).padStart(2, "0");
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date());
  const HIDE = "pg-act-hide";

  // /{slug}/profile/{userId}/activity
  function route() {
    const parts = location.pathname.split("/").filter(Boolean);
    const i = parts.indexOf("profile");
    if (i < 0 || parts[i + 2] !== "activity") return null;
    return { slug: parts[0], uid: parts[i + 1] };
  }
  // Plane's button: the only button in the "Recent activity" header row. Plane shows it on your own profile only.
  function nativeButton() {
    return [...document.querySelectorAll("button")].find(b => !b.closest(".pg-act") && /download/i.test(b.textContent || "") && b.parentElement && b.parentElement.querySelector("h3"));
  }

  async function exportDay(slug, uid, date) {
    const r = await fetch(`/api/workspaces/${slug}/user-activity/${uid}/export/`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" }, // no Accept: text/csv, the API answers 406
      body: JSON.stringify({ date }),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.text();
  }
  function save(csv, name) {
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ------------------------------------------------------------ UI
  const box = document.createElement("div");
  box.className = "pg-act flex items-center gap-2";
  box.innerHTML = `<input type="date" title="Day to download" class="h-6 rounded-md border border-subtle bg-layer-transparent px-2 text-11 text-secondary outline-none" style="color-scheme:light dark">
    <button type="button" class="inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-none disabled:pointer-events-none bg-accent-primary text-on-color hover:bg-accent-primary-hover active:bg-accent-primary-active disabled:bg-layer-disabled disabled:text-on-color-disabled h-6 rounded-md px-2 text-body-xs-medium">Download activity</button>`;
  const input = box.querySelector("input"), dl = box.querySelector("button");
  let touched = false, lastToday = today();
  input.value = input.max = lastToday;
  input.addEventListener("change", () => { touched = true; });

  dl.onclick = async () => {
    const r = route(), date = input.value;
    if (!r || !/^\d{4}-\d\d-\d\d$/.test(date)) return;
    dl.disabled = true; dl.textContent = "Downloading…"; dl.title = "";
    try {
      save(await exportDay(r.slug, r.uid, date), `profile-activity-${date}.csv`);
      dl.textContent = "Download activity";
    } catch (e) {
      dl.textContent = "Download failed"; dl.title = e.message;
      setTimeout(() => { dl.textContent = "Download activity"; }, 3000);
    }
    dl.disabled = false;
  };

  const style = document.createElement("style");
  style.textContent = `.${HIDE}{display:none!important}`;

  // ------------------------------------------------------------ keep in sync with the page (Plane is an SPA and React may re-render)
  function tick() {
    const r = route(), nb = r && nativeButton();
    if (!nb) { box.remove(); return; }
    const t = today();
    if (t !== lastToday) { // the page stayed open past midnight
      input.max = t;
      if (!touched) input.value = t;
      lastToday = t;
    }
    if (!style.isConnected) document.head.appendChild(style);
    nb.classList.add(HIDE);
    if (box.nextElementSibling !== nb) nb.before(box);
  }

  const start = () => setTimeout(() => { tick(); setInterval(tick, 400); }, 1200);
  if (document.readyState === "complete") start();
  else addEventListener("load", start, { once: true });
})();
