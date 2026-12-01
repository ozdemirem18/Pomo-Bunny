const API_URL = "http://127.0.0.1:8000/api/sessions";

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    isRunning: false,
    mode: "focus",
    focusMinutes: 25,
    breakMinutes: 5,
    remainingSeconds: 25 * 60,
    endTime: null,
    completedCycles: 0,
    theme: "sakura",
    darkMode: false,
    minimized: false
  });
});

async function completeSession() {
  const data = await chrome.storage.local.get([
    "isRunning",
    "mode",
    "focusMinutes",
    "breakMinutes",
    "completedCycles"
  ]);
  if (!data.isRunning) return;

  const mode = data.mode || "focus";
  const focusMin = data.focusMinutes || 25;
  const breakMin = data.breakMinutes || 5;

  if (mode === "focus") {
    const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    let hostname = "unknown";
    try {
      if (activeTab && activeTab.url) {
        hostname = new URL(activeTab.url).hostname;
      }
    } catch (e) {}

    try {
      await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_name: null,
          duration_minutes: focusMin,
          site_url: hostname
        })
      });
    } catch (err) {
      console.error("Backend'e bağlanılamadı:", err);
    }

    const nextCycles = ((data.completedCycles || 0) % 4) + 1;
    chrome.alarms.clear("pomodoroEnd");
    chrome.storage.local.set({
      isRunning: false,
      endTime: null,
      mode: "break",
      remainingSeconds: breakMin * 60,
      completedCycles: nextCycles
    });
  } else {
    chrome.alarms.clear("pomodoroEnd");
    chrome.storage.local.set({
      isRunning: false,
      endTime: null,
      mode: "focus",
      remainingSeconds: focusMin * 60
    });
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === "START") {
    chrome.storage.local.get(["remainingSeconds", "mode", "focusMinutes", "breakMinutes"], (data) => {
      const fallback = (data.mode === "break" ? (data.breakMinutes || 5) : (data.focusMinutes || 25)) * 60;
      const rem = data.remainingSeconds > 0 ? data.remainingSeconds : fallback;
      const endTime = Date.now() + rem * 1000;
      chrome.storage.local.set({ isRunning: true, endTime });
      chrome.alarms.create("pomodoroEnd", { when: endTime });
    });
  } else if (msg.action === "PAUSE") {
    chrome.storage.local.get(["endTime"], (data) => {
      const remainingSeconds = Math.max(0, Math.round((data.endTime - Date.now()) / 1000));
      chrome.storage.local.set({ isRunning: false, endTime: null, remainingSeconds });
      chrome.alarms.clear("pomodoroEnd");
    });
  } else if (msg.action === "RESET") {
    chrome.alarms.clear("pomodoroEnd");
    chrome.storage.local.get(["mode", "focusMinutes", "breakMinutes"], (data) => {
      const mins = data.mode === "break" ? (data.breakMinutes || 5) : (data.focusMinutes || 25);
      chrome.storage.local.set({
        isRunning: false,
        endTime: null,
        remainingSeconds: mins * 60
      });
    });
  } else if (msg.action === "ADJUST_TIME") {
    chrome.storage.local.get(["isRunning", "mode", "focusMinutes", "breakMinutes"], (data) => {
      if (data.isRunning) return;
      const mode = data.mode || "focus";
      if (mode === "focus") {
        const nextFocus = Math.min(120, Math.max(1, (data.focusMinutes || 25) + msg.delta));
        chrome.storage.local.set({ focusMinutes: nextFocus, remainingSeconds: nextFocus * 60 });
      } else {
        const nextBreak = Math.min(60, Math.max(1, (data.breakMinutes || 5) + msg.delta));
        chrome.storage.local.set({ breakMinutes: nextBreak, remainingSeconds: nextBreak * 60 });
      }
    });
  } else if (msg.action === "SET_MODE") {
    chrome.alarms.clear("pomodoroEnd");
    chrome.storage.local.get(["focusMinutes", "breakMinutes"], (data) => {
      const mins = msg.mode === "break" ? (data.breakMinutes || 5) : (data.focusMinutes || 25);
      chrome.storage.local.set({
        isRunning: false,
        endTime: null,
        mode: msg.mode,
        remainingSeconds: mins * 60
      });
    });
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "pomodoroEnd") {
    completeSession();
  }
});