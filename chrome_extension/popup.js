const statusEl = document.getElementById("status");
const serverUrlEl = document.getElementById("serverUrl");
const extensionTokenEl = document.getElementById("extensionToken");
const commentsBoxEl = document.getElementById("commentsBox");
const autoNextChkEl = document.getElementById("autoNextChk");
const useGroqChkEl = document.getElementById("useGroqChk");

function setStatus(msg) {
  statusEl.textContent = typeof msg === "string" ? msg : JSON.stringify(msg, null, 2);
}

chrome.storage.local.get(["serverUrl", "extensionToken", "commentsText", "autoNext", "useGroq"], (data) => {
  if (data.serverUrl) serverUrlEl.value = data.serverUrl;
  if (data.extensionToken) extensionTokenEl.value = data.extensionToken;
  if (data.commentsText) commentsBoxEl.value = data.commentsText;
  autoNextChkEl.checked = Boolean(data.autoNext);
  useGroqChkEl.checked = Boolean(data.useGroq);
});

document.getElementById("saveBtn").addEventListener("click", () => {
  chrome.storage.local.set({
    serverUrl: serverUrlEl.value.trim(),
    extensionToken: extensionTokenEl.value.trim(),
    commentsText: commentsBoxEl.value,
    autoNext: autoNextChkEl.checked,
    useGroq: useGroqChkEl.checked
  }, () => {
    setStatus("Voatahiry ny paramètres.");
  });
});

document.getElementById("runOneBtn").addEventListener("click", async () => {
  setStatus("Manatanteraka tâche iray...");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !tab.url || !tab.url.includes("pr.social")) {
    setStatus("Sokafy aloha ny pejy pr.social/tasks eo amin'ny onglet misokatra.");
    return;
  }

  const commentsList = commentsBoxEl.value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  try {
    const resp = await chrome.tabs.sendMessage(tab.id, {
      type: "RUN_SINGLE_TASK",
      options: {
        commentsList,
        serverUrl: serverUrlEl.value.trim(),
        extensionToken: extensionTokenEl.value.trim(),
        useGroq: useGroqChkEl.checked,
        autoNext: autoNextChkEl.checked
      }
    });
    if (resp && resp.ok) {
      setStatus(resp.data);
    } else {
      setStatus("Olana: " + (resp?.error || "Tsy fantatra"));
    }
  } catch (err) {
    setStatus("Olana: Avereno *refresh* (F5) ny pejy pr.social ary andramo indray.");
  }
});
