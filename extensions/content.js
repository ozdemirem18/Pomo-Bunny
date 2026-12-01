if (!document.getElementById("pomosync-root")) {
  const host = document.createElement("div");
  host.id = "pomosync-root";
  host.style.position = "fixed";
  host.style.bottom = "24px";
  host.style.right = "24px";
  host.style.zIndex = "2147483647";
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });

  const BUNNY_SVG = `
    <svg width="72" height="60" viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Sol Dış ve Pembe İç Kulak -->
      <path d="M44 44 C38 14, 52 10, 56 42" fill="#FFFDF9" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
      <path d="M46 41 C41 18, 50 14, 53 39" fill="#ffb3c6" />
      <!-- Sağ Dış ve Pembe İç Kulak -->
      <path d="M64 42 C68 10, 82 14, 76 44" fill="#FFFDF9" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
      <path d="M66 39 C69 14, 78 18, 73 41" fill="#ffb3c6" />
      <!-- Kafa -->
      <ellipse cx="60" cy="54" rx="22" ry="18" fill="#FFFDF9" stroke="currentColor" stroke-width="4"/>
      <!-- Gözler -->
      <g id="eyes-awake">
        <path d="M49 50 L54 53" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M71 50 L66 53" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="51" cy="55" r="2" fill="currentColor"/>
        <circle cx="69" cy="55" r="2" fill="currentColor"/>
      </g>
      <g id="eyes-sleep" style="display:none;">
        <path d="M47 54 Q51 57 55 54" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
        <path d="M65 54 Q69 57 73 54" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
        <text x="84" y="34" fill="currentColor" font-size="14" font-weight="800" font-family="sans-serif">zZ</text>
      </g>
      <!-- Burun -->
      <path d="M58 58 Q60 60 62 58" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
      <!-- Laptop ve Pembe Kalp -->
      <rect x="34" y="62" width="52" height="32" rx="6" fill="#FFFDF9" stroke="currentColor" stroke-width="4"/>
      <path d="M60 83 C60 83 51 77 51 72 C51 69 54 67 57 69 C59 70 60 72 60 72 C60 72 61 70 63 69 C66 67 69 69 69 72 C69 77 60 83 60 83 Z" fill="#e85d75" stroke="currentColor" stroke-width="3"/>
    </svg>
  `;

  shadow.innerHTML = `
    <style>
      .wrap {
        --card-bg: rgba(255, 249, 250, 0.90);
        --accent: #d45d79;
        --accent-soft: rgba(251, 207, 232, 0.60);
        --text: #6d433b;
        --btn-text: #ffffff;
        --border: #d98296;
      }
      .wrap.cream {
        --card-bg: rgba(255, 253, 245, 0.92);
        --accent: #b87a56;
        --accent-soft: rgba(253, 230, 138, 0.50);
        --text: #5c3a2e;
        --btn-text: #ffffff;
        --border: #cfa07e;
      }
      .wrap.dark {
        --card-bg: rgba(45, 34, 48, 0.92);
        --accent: #f48fb1;
        --accent-soft: rgba(244, 143, 177, 0.24);
        --text: #fce4ec;
        --btn-text: #2a1f2d;
        --border: #ad6880;
      }

      .card {
        width: 216px;
        background: var(--card-bg);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        border: 2px solid var(--border);
        border-radius: 22px;
        padding: 12px 14px;
        font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
        color: var(--text);
        box-shadow: 0 10px 28px rgba(109, 67, 59, 0.16);
        user-select: none;
        cursor: grab;
        text-align: center;
        transition: background 0.25s, color 0.25s, border-color 0.25s;
      }
      .card:active { cursor: grabbing; }

      .top-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 4px;
      }
      .brand {
        font-size: 13px;
        font-weight: 900;
        letter-spacing: 0.4px;
        color: var(--accent);
      }
      .min-btn {
        background: var(--accent-soft);
        color: var(--text);
        border: 1px solid var(--border);
        border-radius: 8px;
        width: 22px;
        height: 22px;
        font-weight: 800;
        cursor: pointer;
        line-height: 1;
      }

      .mode-tabs {
        display: inline-flex;
        background: var(--accent-soft);
        border-radius: 999px;
        padding: 2px;
        margin-bottom: 4px;
      }
      .mode-tab {
        border: none;
        background: transparent;
        color: var(--text);
        font-size: 11px;
        font-weight: 700;
        padding: 3px 11px;
        border-radius: 999px;
        cursor: pointer;
      }
      .mode-tab.active {
        background: var(--accent);
        color: var(--btn-text);
      }

      .mascot {
        display: flex;
        justify-content: center;
        margin: 2px 0;
        color: var(--text);
      }

      .task-pill {
        background: var(--accent-soft);
        border: 1px dashed var(--border);
        border-radius: 9px;
        padding: 3px 8px;
        font-size: 10.5px;
        font-weight: 700;
        margin: 2px 0 4px 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .timer-row {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        margin: 2px 0;
      }
      .adj-btn {
        background: var(--accent-soft);
        color: var(--text);
        border: 1.5px solid var(--border);
        border-radius: 9px;
        padding: 3px 7px;
        font-size: 11px;
        font-weight: 800;
        cursor: pointer;
      }
      .adj-btn:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }
      .timer {
        font-size: 28px;
        font-weight: 900;
        letter-spacing: 1px;
        font-variant-numeric: tabular-nums;
      }

      .dots {
        display: flex;
        justify-content: center;
        gap: 6px;
        margin: 4px 0 8px 0;
      }
      .dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        border: 1.5px solid var(--accent);
        background: transparent;
      }
      .dot.filled {
        background: var(--accent);
      }

      .controls {
        display: flex;
        gap: 6px;
        justify-content: center;
        margin-bottom: 8px;
      }
      .main-btn {
        background: var(--accent);
        color: var(--btn-text);
        border: none;
        border-radius: 999px;
        padding: 6px 18px;
        font-size: 12px;
        font-weight: 800;
        cursor: pointer;
      }
      .sec-btn {
        background: var(--accent-soft);
        color: var(--text);
        border: 1px solid var(--border);
        border-radius: 999px;
        padding: 6px 10px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }

      .theme-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-top: 1.5px dashed var(--border);
        padding-top: 7px;
        margin-top: 2px;
      }
      .theme-pills {
        display: flex;
        gap: 4px;
      }
      .pill {
        border: 1.5px solid var(--border);
        background: transparent;
        color: var(--text);
        border-radius: 999px;
        padding: 2px 8px;
        font-size: 10px;
        font-weight: 700;
        cursor: pointer;
      }
      .pill.active {
        background: var(--accent);
        color: var(--btn-text);
        border-color: var(--accent);
      }

      /* Mini Kapsül Modu */
      .mini-pill {
        display: none;
        align-items: center;
        gap: 6px;
        background: var(--card-bg);
        backdrop-filter: blur(8px);
        color: var(--text);
        border: 2px solid var(--border);
        border-radius: 999px;
        padding: 6px 13px;
        font-family: 'Segoe UI', system-ui, sans-serif;
        font-size: 13px;
        font-weight: 900;
        box-shadow: 0 6px 18px rgba(109, 67, 59, 0.16);
        cursor: pointer;
        user-select: none;
      }
    </style>

    <div class="wrap sakura" id="wrap">
      <div class="card" id="widget">
        <div class="top-bar">
          <span class="brand">pomo bunny</span>
          <button class="min-btn" id="minBtn" title="Küçült">—</button>
        </div>

        <div class="mode-tabs">
          <button class="mode-tab active" id="focusTab">Odak</button>
          <button class="mode-tab" id="breakTab">Mola</button>
        </div>

        <div class="mascot" id="mascot">${BUNNY_SVG}</div>

        <div class="task-pill" id="activeTaskPill">Genel Çalışma</div>

        <div class="timer-row">
          <button class="adj-btn" id="minusBtn" title="5 Dakika Azalt">-5</button>
          <div class="timer" id="time">25:00</div>
          <button class="adj-btn" id="plusBtn" title="5 Dakika Arttır">+5</button>
        </div>

        <div class="dots" id="dots">
          <span class="dot"></span>
          <span class="dot"></span>
          <span class="dot"></span>
          <span class="dot"></span>
        </div>

        <div class="controls">
          <button class="main-btn" id="toggleBtn">Başlat</button>
          <button class="sec-btn" id="resetBtn" title="Sıfırla">↺</button>
        </div>

        <div class="theme-bar">
          <div class="theme-pills">
            <button class="pill active" id="sakuraBtn">sakura</button>
            <button class="pill" id="creamBtn">cream</button>
          </div>
          <button class="pill" id="darkBtn">☀️</button>
        </div>
      </div>

      <div class="mini-pill" id="miniPill" title="Büyütmek için tıkla">
        <span>🐰</span>
        <span id="miniTime">25:00</span>
      </div>
    </div>
  `;

  const wrap = shadow.getElementById("wrap");
  const widget = shadow.getElementById("widget");
  const miniPill = shadow.getElementById("miniPill");
  const miniTime = shadow.getElementById("miniTime");
  const minBtn = shadow.getElementById("minBtn");
  const focusTab = shadow.getElementById("focusTab");
  const breakTab = shadow.getElementById("breakTab");
  const activeTaskPill = shadow.getElementById("activeTaskPill");
  const minusBtn = shadow.getElementById("minusBtn");
  const plusBtn = shadow.getElementById("plusBtn");
  const timeEl = shadow.getElementById("time");
  const dotsEl = shadow.getElementById("dots");
  const toggleBtn = shadow.getElementById("toggleBtn");
  const resetBtn = shadow.getElementById("resetBtn");
  const sakuraBtn = shadow.getElementById("sakuraBtn");
  const creamBtn = shadow.getElementById("creamBtn");
  const darkBtn = shadow.getElementById("darkBtn");
  const eyesAwake = shadow.getElementById("eyes-awake");
  const eyesSleep = shadow.getElementById("eyes-sleep");

  let isRunning = false;
  let isDragging = false, offsetX = 0, offsetY = 0;

  function startDrag(e) {
    if (e.target.tagName === "BUTTON") return;
    isDragging = true;
    const rect = host.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
  }

  widget.addEventListener("mousedown", startDrag);
  miniPill.addEventListener("mousedown", startDrag);

  window.addEventListener("mousemove", (e) => {
    if (!isDragging) return;
    host.style.left = `${e.clientX - offsetX}px`;
    host.style.top = `${e.clientY - offsetY}px`;
    host.style.right = "auto";
    host.style.bottom = "auto";
  });

  window.addEventListener("mouseup", () => { isDragging = false; });

  async function syncActiveTask() {
    try {
      const res = await fetch("http://127.0.0.1:8000/api/tasks");
      if (!res.ok) return;
      const tasks = await res.json();
      const active = tasks.find((t) => t.is_active && !t.is_completed);
      activeTaskPill.textContent = active ? active.title : "Genel Çalışma";
    } catch (e) {}
  }

  function renderUI() {
    chrome.storage.local.get(
      ["isRunning", "mode", "endTime", "remainingSeconds", "completedCycles", "theme", "darkMode", "minimized"],
      (data) => {
        isRunning = !!data.isRunning;
        const mode = data.mode || "focus";
        let sec = data.remainingSeconds ?? 25 * 60;

        if (isRunning && data.endTime) {
          sec = Math.max(0, Math.round((data.endTime - Date.now()) / 1000));
        }

        const m = String(Math.floor(sec / 60)).padStart(2, "0");
        const s = String(sec % 60).padStart(2, "0");
        const formatted = `${m}:${s}`;

        timeEl.textContent = formatted;
        miniTime.textContent = formatted;
        toggleBtn.textContent = isRunning ? "Duraklat" : "Başlat";

        focusTab.classList.toggle("active", mode === "focus");
        breakTab.classList.toggle("active", mode === "break");
        eyesAwake.style.display = mode === "focus" ? "inline" : "none";
        eyesSleep.style.display = mode === "break" ? "inline" : "none";

        minusBtn.disabled = isRunning;
        plusBtn.disabled = isRunning;

        const cycles = data.completedCycles || 0;
        const dots = dotsEl.querySelectorAll(".dot");
        dots.forEach((dot, idx) => {
          dot.classList.toggle("filled", idx < cycles);
        });

        // Tema (eski cobalt kayıtlıysa otomatik sakura'ya döner)
        const theme = data.theme === "cream" ? "cream" : "sakura";
        const dark = !!data.darkMode;
        wrap.className = `wrap ${theme} ${dark ? "dark" : ""}`;
        sakuraBtn.classList.toggle("active", theme === "sakura");
        creamBtn.classList.toggle("active", theme === "cream");
        darkBtn.textContent = dark ? "🌙" : "☀️";

        const minimized = !!data.minimized;
        widget.style.display = minimized ? "none" : "block";
        miniPill.style.display = minimized ? "inline-flex" : "none";
      }
    );
  }

  toggleBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ action: isRunning ? "PAUSE" : "START" });
  });

  resetBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ action: "RESET" });
  });

  minusBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ action: "ADJUST_TIME", delta: -5 });
  });

  plusBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ action: "ADJUST_TIME", delta: 5 });
  });

  focusTab.addEventListener("click", () => {
    chrome.runtime.sendMessage({ action: "SET_MODE", mode: "focus" });
  });

  breakTab.addEventListener("click", () => {
    chrome.runtime.sendMessage({ action: "SET_MODE", mode: "break" });
  });

  sakuraBtn.addEventListener("click", () => chrome.storage.local.set({ theme: "sakura" }));
  creamBtn.addEventListener("click", () => chrome.storage.local.set({ theme: "cream" }));
  darkBtn.addEventListener("click", () => {
    chrome.storage.local.get(["darkMode"], (d) => chrome.storage.local.set({ darkMode: !d.darkMode }));
  });

  minBtn.addEventListener("click", () => chrome.storage.local.set({ minimized: true }));
  miniPill.addEventListener("click", () => chrome.storage.local.set({ minimized: false }));

  chrome.storage.onChanged.addListener(renderUI);
  setInterval(renderUI, 500);
  setInterval(syncActiveTask, 4000);
  renderUI();
  syncActiveTask();
}