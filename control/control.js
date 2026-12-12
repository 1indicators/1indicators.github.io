// #1 Indicators bot control panel.
// Reads and switches the GitHub Actions workflows of one private repo, using a key
// (fine-grained GitHub token) that the owner pastes in. The key is kept only in this
// browser and only ever sent to api.github.com. Without a key the page shows nothing.
(function () {
  "use strict";

  var REPO = "jpeezy4197/voice-bot";
  var API = "https://api.github.com/repos/" + REPO;
  var STORE = "ctl-key";
  var REFRESH_MS = 60000;
  var DEMO = location.hash === "#demo";

  // Friendly names for each workflow file. Anything not listed shows its own GitHub name.
  // test: a "Test" button that runs it in dry-run mode (posts nothing).
  var BOTS = {
    "daily-quote.yml":        { name: "Daily Mindset Quote", where: "#quote-of-the-day · weekdays 9:02 AM ET", test: { dry_run: "true" } },
    "youtube-to-discord.yml": { name: "#1Films YouTube poster", where: "#trading-vids · checks 6 AM and 8 PM ET", test: { dry_run: "true" } },
    "post-to-x.yml":          { name: "X trade poster", where: "@JPEEZY_TRADES + #jpeezy-trades · when you send \"twitter\"",
                                offNote: "Off means \"twitter\" posts stop, and the monthly X login refresh stops too. Don't leave it off for months." },
    "post-digest.yml":        { name: "Digest PDF poster", where: "#market-digest · when the 5:30 PM digest lands" },
    "post-voice.yml":         { name: "Market Maker voice", where: "#exclusive-chat · 90-sec audio with the digest" },
    "post-link.yml":          { name: "Copy-inputs link button", where: "#market-digest · manual button only" },
    "check-copy-page.yml":    { name: "Copy page checker", where: "Checks the copy-inputs page · manual button only" }
  };
  var ORDER = ["post-digest.yml", "post-voice.yml", "post-to-x.yml", "youtube-to-discord.yml", "daily-quote.yml", "post-link.yml", "check-copy-page.yml"];

  // Automations that do not run on GitHub. This page cannot switch them, so it says where they live.
  var OTHERS = [
    { name: "Daily ES digest build", where: "Claude routine · weekdays 5:30 PM ET", how: "Paused or resumed in Claude, not here" },
    { name: "Digest safety check", where: "Claude routine · weekdays 6:27 PM ET", how: "Paused or resumed in Claude, not here" },
    { name: "RADAR sweep alerts", where: "TradingView · 20 alerts to the radar channels", how: "Switched in TradingView > Alerts", link: "https://www.tradingview.com/chart/" },
    { name: "Shorts and recaps", where: "Buffer · when you send a video", how: "Nothing runs on its own", link: "https://publish.buffer.com/" },
    { name: "FinancialJuice + Econ Calendar", where: "Discord bots · #live-newsfeed", how: "Managed in Discord server settings" }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var key = null;
  var timer = null;
  var busy = false;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function ago(iso) {
    if (!iso) return "";
    var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    if (s < 86400) return Math.floor(s / 3600) + " h ago";
    var d = Math.floor(s / 86400);
    return d + (d === 1 ? " day ago" : " days ago");
  }

  function api(path, opts) {
    opts = opts || {};
    return fetch(API + path, {
      method: opts.method || "GET",
      headers: {
        "Accept": "application/vnd.github+json",
        "Authorization": "Bearer " + key,
        "X-GitHub-Api-Version": "2022-11-28"
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: "no-store",
      referrerPolicy: "no-referrer"
    }).then(function (r) {
      if (r.status === 204) return null;
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.message || ("HTTP " + r.status)); e.status = r.status; throw e; }
        return j;
      });
    });
  }

  // ---------- status rules ----------
  function statusOf(wf, run) {
    if (wf.state === "disabled_manually") return { cls: "s-off", text: "OFF" };
    if (wf.state === "disabled_inactivity") return { cls: "s-warn", text: "PAUSED BY GITHUB" };
    if (wf.state !== "active") return { cls: "s-warn", text: String(wf.state).toUpperCase().replace(/_/g, " ") };
    if (run && (run.status === "queued" || run.status === "in_progress" || run.status === "waiting" || run.status === "pending")) return { cls: "s-run", text: "RUNNING" };
    if (run && ["failure", "timed_out", "startup_failure", "action_required"].indexOf(run.conclusion) >= 0) return { cls: "s-bad", text: "NEEDS A LOOK" };
    return { cls: "s-ok", text: "OPERATIONAL" };
  }

  function lastText(run) {
    if (!run) return "No runs yet";
    var when = ago(run.run_started_at || run.created_at);
    var c = run.conclusion;
    var word = c === "success" ? "worked" : c === "failure" ? "failed" : c === "cancelled" ? "cancelled" : c === "skipped" ? "skipped" : c ? c.replace(/_/g, " ") : run.status.replace(/_/g, " ");
    var how = run.event === "workflow_dispatch" ? " (button)" : run.event === "schedule" ? " (timer)" : run.event === "push" ? " (new file)" : "";
    return "Last run " + when + how + ": " + word;
  }

  // ---------- drawing ----------
  function drawBots(items) {
    var box = $("bots");
    box.textContent = "";
    var bad = 0, off = 0, ok = 0;
    items.forEach(function (it) {
      var wf = it.wf, run = it.run, info = BOTS[it.file] || { name: wf.name, where: it.file };
      var st = statusOf(wf, run);
      if (st.cls === "s-bad" || st.cls === "s-warn") bad++; else if (st.cls === "s-off") off++; else ok++;

      var card = el("div", "bot " + (st.cls === "s-ok" || st.cls === "s-run" ? "is-ok" : st.cls === "s-bad" ? "is-bad" : ""));
      card.appendChild(el("div", "name", info.name));

      var sw = el("label", "switch");
      sw.title = "Turn " + info.name + " on or off";
      var input = el("input");
      input.type = "checkbox";
      input.setAttribute("role", "switch");
      input.setAttribute("aria-label", info.name + " on or off");
      input.checked = wf.state === "active";
      input.addEventListener("change", function () { toggle(wf, input, info); });
      sw.appendChild(input);
      sw.appendChild(el("span", "track"));
      sw.appendChild(el("span", "knob"));
      card.appendChild(sw);

      card.appendChild(el("div", "where", info.where));

      var row = el("div", "row");
      var pill = el("span", "status " + st.cls);
      pill.appendChild(el("span", "dot"));
      pill.appendChild(document.createTextNode(st.text));
      row.appendChild(pill);
      row.appendChild(el("span", "last", lastText(run)));
      var tools = el("span", "tools");
      if (info.test && wf.state === "active") {
        var tb = el("button", null, "Test");
        tb.title = "Run it now in test mode. Posts nothing.";
        tb.addEventListener("click", function () { test(wf, info, tb); });
        tools.appendChild(tb);
      }
      var log = el("a", null, "Log");
      log.href = run ? run.html_url : "https://github.com/" + REPO + "/actions/workflows/" + it.file;
      log.target = "_blank"; log.rel = "noopener noreferrer";
      tools.appendChild(log);
      row.appendChild(tools);
      card.appendChild(row);

      if (wf.state === "disabled_inactivity") card.appendChild(el("div", "note", "GitHub paused this after 60 quiet days. Flip the switch on to restart it."));
      if (wf.state === "disabled_manually" && info.offNote) card.appendChild(el("div", "note", info.offNote));
      box.appendChild(card);
    });

    var sum = $("summary"), txt = $("sumtext");
    if (bad) { sum.className = "summary bad"; txt.textContent = bad + (bad === 1 ? " BOT NEEDS A LOOK" : " BOTS NEED A LOOK"); }
    else if (!ok) { sum.className = "summary warn"; txt.textContent = "ALL BOTS OFF"; }
    else if (off) { sum.className = "summary ok"; txt.textContent = "OPERATIONAL · " + off + " OFF"; }
    else { sum.className = "summary ok"; txt.textContent = "ALL SYSTEMS OPERATIONAL"; }
    $("updated").textContent = "Updated " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function drawOthers() {
    var box = $("others");
    box.textContent = "";
    OTHERS.forEach(function (o) {
      var card = el("div", "bot other");
      card.appendChild(el("div", "name", o.name));
      card.appendChild(el("div", "where", o.where));
      var row = el("div", "row");
      var pill = el("span", "status s-info");
      pill.appendChild(el("span", "dot"));
      pill.appendChild(document.createTextNode("NOT SWITCHABLE HERE"));
      row.appendChild(pill);
      row.appendChild(el("span", "last", o.how));
      if (o.link) {
        var tools = el("span", "tools");
        var a = el("a", null, "Open");
        a.href = o.link; a.target = "_blank"; a.rel = "noopener noreferrer";
        tools.appendChild(a);
        row.appendChild(tools);
      }
      card.appendChild(row);
      box.appendChild(card);
    });
  }

  // ---------- loading ----------
  function load() {
    if (busy) return Promise.resolve();
    busy = true;
    var p = DEMO ? Promise.resolve(demoData()) : api("/actions/workflows?per_page=100").then(function (j) {
      var wfs = (j.workflows || []).filter(function (w) { return /^\.github\/workflows\//.test(w.path); });
      return Promise.all(wfs.map(function (wf) {
        return api("/actions/workflows/" + wf.id + "/runs?per_page=1&exclude_pull_requests=true")
          .then(function (r) { return { wf: wf, run: (r.workflow_runs || [])[0] || null }; })
          .catch(function () { return { wf: wf, run: null }; });
      }));
    });
    return p.then(function (items) {
      items.forEach(function (it) { it.file = it.wf.path.split("/").pop(); });
      items.sort(function (a, b) {
        var ia = ORDER.indexOf(a.file), ib = ORDER.indexOf(b.file);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
      showPanel();
      drawBots(items);
    }).catch(function (e) {
      if (e.status === 401 || e.status === 403 || e.status === 404) {
        lock(e.status === 401 ? "That key was refused or has expired. Make a new one and paste it in."
          : "That key can't see the bots. It needs access to the voice-bot repo with Actions: Read and write.");
      } else {
        $("panelmsg").textContent = "Couldn't reach GitHub: " + e.message + ". Try Refresh.";
      }
    }).then(function () { busy = false; });
  }

  function toggle(wf, input, info) {
    var on = input.checked;
    input.disabled = true;
    $("panelmsg").textContent = (on ? "Turning on " : "Turning off ") + info.name + "…";
    var p = DEMO ? Promise.resolve(demoSet(wf.id, on)) : api("/actions/workflows/" + wf.id + (on ? "/enable" : "/disable"), { method: "PUT" });
    p.then(function () {
      $("panelmsg").textContent = info.name + (on ? " is on." : " is off.");
      return load();
    }).catch(function (e) {
      input.checked = !on;
      $("panelmsg").textContent = "Couldn't switch " + info.name + ": " + e.message;
    }).then(function () { input.disabled = false; });
  }

  function test(wf, info, btn) {
    btn.disabled = true;
    $("panelmsg").textContent = "Starting a test run of " + info.name + " (posts nothing)…";
    var p = DEMO ? Promise.resolve() : api("/actions/workflows/" + wf.id + "/dispatches", { method: "POST", body: { ref: "main", inputs: info.test } });
    p.then(function () {
      $("panelmsg").textContent = "Test started. It shows RUNNING for about a minute, then OPERATIONAL if it worked.";
      setTimeout(load, 4000);
    }).catch(function (e) {
      $("panelmsg").textContent = "Couldn't start the test: " + e.message;
    }).then(function () { btn.disabled = false; });
  }

  var armed = null;
  function allOff() {
    var b = $("allOff");
    if (!armed) {
      b.classList.add("armed");
      b.textContent = "Tap again to turn everything off";
      armed = setTimeout(function () { armed = null; b.classList.remove("armed"); b.textContent = "Turn ALL GitHub bots off"; }, 4000);
      return;
    }
    clearTimeout(armed); armed = null;
    b.classList.remove("armed"); b.textContent = "Turn ALL GitHub bots off";
    b.disabled = true;
    $("panelmsg").textContent = "Turning every GitHub bot off…";
    var p = DEMO ? Promise.resolve(demoState.forEach(function (w) { w.state = "disabled_manually"; }))
      : api("/actions/workflows?per_page=100").then(function (j) {
          return Promise.all((j.workflows || []).filter(function (w) { return w.state === "active"; })
            .map(function (w) { return api("/actions/workflows/" + w.id + "/disable", { method: "PUT" }); }));
        });
    p.then(function () { $("panelmsg").textContent = "Everything is off. Flip each one back on when you're ready."; return load(); })
     .catch(function (e) { $("panelmsg").textContent = "Some didn't switch: " + e.message; load(); })
     .then(function () { b.disabled = false; });
  }

  // ---------- lock / unlock ----------
  function showPanel() {
    $("lock").hidden = true;
    $("panel").hidden = false;
    if (!timer) timer = setInterval(function () { if (!document.hidden) load(); }, REFRESH_MS);
  }

  function lock(msg) {
    try { localStorage.removeItem(STORE); sessionStorage.removeItem(STORE); } catch (e) {}
    key = null;
    if (timer) { clearInterval(timer); timer = null; }
    $("bots").textContent = "";
    $("panel").hidden = true;
    $("lock").hidden = false;
    $("lockmsg").textContent = msg || "";
    $("key").value = "";
  }

  function unlock() {
    var k = $("key").value.trim();
    if (!k) { $("lockmsg").textContent = "Paste the key first."; return; }
    if (/^(ghp_|gho_|ghu_|ghs_)/.test(k)) {
      $("lockmsg").textContent = "That's an all-access (classic) key. Please make a fine-grained key instead, limited to voice-bot and Actions, and delete this one.";
      return;
    }
    key = k;
    try {
      if ($("remember").checked) localStorage.setItem(STORE, k); else sessionStorage.setItem(STORE, k);
    } catch (e) {}
    $("key").value = "";
    $("lockmsg").textContent = "Checking…";
    load();
  }

  // ---------- demo (preview with fake data: add #demo to the address) ----------
  var demoState = null;
  function demoData() {
    if (!demoState) {
      var now = Date.now(), h = 3600000;
      demoState = [
        { id: 1, name: "Post daily digest", path: ".github/workflows/post-digest.yml", state: "active", run: { status: "completed", conclusion: "success", event: "push", created_at: new Date(now - 13 * h).toISOString() } },
        { id: 2, name: "Post voice overview", path: ".github/workflows/post-voice.yml", state: "active", run: { status: "completed", conclusion: "success", event: "push", created_at: new Date(now - 13 * h).toISOString() } },
        { id: 3, name: "Post trades to X", path: ".github/workflows/post-to-x.yml", state: "active", run: { status: "completed", conclusion: "success", event: "push", created_at: new Date(now - 2 * h).toISOString() } },
        { id: 4, name: "Post new YouTube uploads", path: ".github/workflows/youtube-to-discord.yml", state: "active", run: { status: "in_progress", conclusion: null, event: "schedule", created_at: new Date(now - 60000).toISOString() } },
        { id: 5, name: "Post daily quote", path: ".github/workflows/daily-quote.yml", state: "active", run: { status: "completed", conclusion: "failure", event: "schedule", created_at: new Date(now - 5 * h).toISOString() } },
        { id: 6, name: "Post copy-inputs link", path: ".github/workflows/post-link.yml", state: "disabled_manually", run: null },
        { id: 7, name: "Check copy page", path: ".github/workflows/check-copy-page.yml", state: "active", run: { status: "completed", conclusion: "success", event: "workflow_dispatch", created_at: new Date(now - 30 * h).toISOString() } }
      ];
    }
    return demoState.map(function (w) { return { wf: w, run: w.run ? Object.assign({ html_url: "#demo" }, w.run) : null }; });
  }
  function demoSet(id, on) { demoState.forEach(function (w) { if (w.id === id) w.state = on ? "active" : "disabled_manually"; }); }

  // ---------- start ----------
  $("unlock").addEventListener("click", unlock);
  $("key").addEventListener("keydown", function (e) { if (e.key === "Enter") unlock(); });
  $("refresh").addEventListener("click", function () { load(); });
  $("lockBtn").addEventListener("click", function () { lock("Locked. The key was removed from this device."); });
  $("allOff").addEventListener("click", allOff);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && key) load(); });
  drawOthers();

  if (DEMO) { key = "demo"; load(); return; }
  try { key = localStorage.getItem(STORE) || sessionStorage.getItem(STORE); } catch (e) {}
  if (key) load(); else lock();
})();
