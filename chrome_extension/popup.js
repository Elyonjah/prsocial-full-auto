const statusEl = document.getElementById("status");
const serverUrlEl = document.getElementById("serverUrl");
const extensionTokenEl = document.getElementById("extensionToken");
const commentsBoxEl = document.getElementById("commentsBox");
const autoNextChkEl = document.getElementById("autoNextChk");
const useGroqChkEl = document.getElementById("useGroqChk");
const loopDelaySecEl = document.getElementById("loopDelaySec");

function setStatus(msg) {
  statusEl.textContent = typeof msg === "string" ? msg : JSON.stringify(msg, null, 2);
}

chrome.storage.local.get(["serverUrl", "extensionToken", "commentsText", "autoNext", "useGroq", "loopDelaySec"], (data) => {
  if (data.serverUrl) serverUrlEl.value = data.serverUrl;
  if (data.extensionToken) extensionTokenEl.value = data.extensionToken;
  if (data.commentsText) commentsBoxEl.value = data.commentsText;
  if (data.autoNext !== undefined) autoNextChkEl.checked = Boolean(data.autoNext);
  useGroqChkEl.checked = Boolean(data.useGroq);
  if (data.loopDelaySec) loopDelaySecEl.value = data.loopDelaySec;
});

function getOptions() {
  const commentsList = commentsBoxEl.value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    commentsList,
    serverUrl: serverUrlEl.value.trim(),
    extensionToken: extensionTokenEl.value.trim(),
    useGroq: useGroqChkEl.checked,
    autoNext: autoNextChkEl.checked,
    loopDelaySec: Number(loopDelaySecEl.value) || 12
  };
}

document.getElementById("saveBtn").addEventListener("click", () => {
  const opts = getOptions();
  chrome.storage.local.set({
    serverUrl: opts.serverUrl,
    extensionToken: opts.extensionToken,
    commentsText: commentsBoxEl.value,
    autoNext: opts.autoNext,
    useGroq: opts.useGroq,
    loopDelaySec: opts.loopDelaySec
  }, () => {
    setStatus("Voatahiry ny paramètres.");
  });
});

// Auto-Loop mitohy
document.getElementById("startLoopBtn").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !tab.url || !tab.url.includes("pr.social")) {
    setStatus("Sokafy aloha ny pejy pr.social/tasks eo amin'ny onglet misokatra.");
    return;
  }
  const resp = await chrome.runtime.sendMessage({
    type: "START_AUTO_LOOP",
    tabId: tab.id,
    options: getOptions()
  });
  setStatus(resp?.message || resp?.error || "Natomboka ny Auto-Loop...");
});

document.getElementById("stopLoopBtn").addEventListener("click", async () => {
  const resp = await chrome.runtime.sendMessage({ type: "STOP_AUTO_LOOP" });
  setStatus(resp?.message || "Najanona.");
});

// Havaozy ny toe-javatra Auto-Loop isaky ny 2 segondra rehefa misokatra ny popup
setInterval(async () => {
  try {
    const st = await chrome.runtime.sendMessage({ type: "GET_LOOP_STATUS" });
    if (st && st.running) {
      setStatus(`Auto-Loop: ${st.stats.state}\nVita: ${st.stats.completed} | Olana: ${st.stats.errors}`);
    }
  } catch (_) {}
}, 2000);

// 1 tâche ihany
document.getElementById("runOneBtn").addEventListener("click", async () => {
  setStatus("Manatanteraka tâche iray...");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !tab.url || !tab.url.includes("pr.social")) {
    setStatus("Sokafy aloha ny pejy pr.social/tasks eo amin'ny onglet misokatra.");
    return;
  }

  try {
    const resp = await chrome.tabs.sendMessage(tab.id, {
      type: "RUN_SINGLE_TASK",
      options: getOptions()
    });
    if (resp && resp.ok) {
      setStatus(resp.data);
    } else {
      setStatus("Olana: " + (resp?.error || "Tsy fantatra"));
    }
  } catch (err) {
    setStatus("Olana: Avereno refresh (F5) ny pejy pr.social ary andramo indray.");
  }
});
