const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let autoLoopRunning = false;
let autoLoopStats = { completed: 0, errors: 0, state: "Mijanona" };

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "RUN_IG_TASK") {
    handleInstagramTask(message.payload, sender.tab?.id)
      .then((res) => sendResponse({ ok: true, result: res }))
      .catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
    return true;
  }

  if (message.type === "START_AUTO_LOOP") {
    if (autoLoopRunning) {
      sendResponse({ ok: false, error: "Efa mandeha ny Auto-Loop." });
      return true;
    }
    autoLoopRunning = true;
    autoLoopStats = { completed: 0, errors: 0, state: "Mandeha..." };
    runAutoLoop(message.tabId, message.options || {});
    sendResponse({ ok: true, message: "Natomboka ny Auto-Loop!" });
    return true;
  }

  if (message.type === "STOP_AUTO_LOOP") {
    autoLoopRunning = false;
    autoLoopStats.state = "Najanona";
    sendResponse({ ok: true, message: "Najanona ny Auto-Loop." });
    return true;
  }

  if (message.type === "GET_LOOP_STATUS") {
    sendResponse({ running: autoLoopRunning, stats: autoLoopStats });
    return true;
  }
});

async function runAutoLoop(prTabId, options) {
  const delaySec = Math.max(5, Number(options.loopDelaySec) || 12);

  while (autoLoopRunning) {
    try {
      autoLoopStats.state = "Manatanteraka tâche...";
      const res = await chrome.tabs.sendMessage(prTabId, {
        type: "RUN_SINGLE_TASK",
        options: { ...options, autoNext: true }
      });

      if (!autoLoopRunning) break;

      if (res && res.ok) {
        autoLoopStats.completed += 1;
        autoLoopStats.state = `Vita (${autoLoopStats.completed}) - Miandry ${delaySec}s...`;
      } else {
        autoLoopStats.errors += 1;
        autoLoopStats.state = `Olana: ${res?.error || "Tsy fantatra"} - Miandry ${delaySec}s...`;
      }
    } catch (err) {
      if (!autoLoopRunning) break;
      autoLoopStats.errors += 1;
      autoLoopStats.state = `Nijanona kely (${err.message || err}) - Miandry ${delaySec}s...`;
    }

    // Miandry delaySec alohan'ny iraka manaraka (tsirairay segondra mba ho mora ajanona)
    for (let i = 0; i < delaySec; i++) {
      if (!autoLoopRunning) break;
      await sleep(1000);
    }
  }
  autoLoopStats.state = "Mijanona";
}

async function handleInstagramTask(payload, prTabId) {
  const { url, taskType, requiredComment, pageContext, commentsList, serverUrl, extensionToken, useGroq } = payload;
  if (!url || !url.includes("instagram.com")) {
    throw new Error("Tsy hita ny rohy Instagram marina.");
  }

  // 1. Manokatra onglet Instagram vaovao
  const igTab = await chrome.tabs.create({ url, active: true });
  await waitForTabComplete(igTab.id, 25000);
  await sleep(3000);

  // 2. Maka commentaire raha Commentaire no tâche
  let commentText = "";
  if (taskType === "comment") {
    if (requiredComment) {
      commentText = requiredComment;
    } else {
      commentText = await getCommentText({ commentsList, serverUrl, extensionToken, useGroq, url, context: pageContext });
    }
  }

  // 3. Mandefa baiko mankany amin'ny ig_auto.js ao amin'ilay onglet Instagram
  const igResult = await sendMessageToTabWithRetry(igTab.id, {
    type: "EXECUTE_IG_ACTION",
    taskType,
    commentText
  }, 8, 1200);

  // Fiatoana kely mba ho azo antoka fa voaray ny action ao amin'ny Instagram
  await sleep(2800);

  // 4. Manakatona ny onglet Instagram
  try {
    await chrome.tabs.remove(igTab.id);
  } catch (_) {}

  // 5. Miverina eo amin'ny onglet PR.SOCIAL ary manindry Vérifier
  if (prTabId) {
    await chrome.tabs.update(prTabId, { active: true });
    await sleep(1500);
    const verifyRes = await chrome.tabs.sendMessage(prTabId, { type: "VERIFY_CURRENT_TASK" });
    return { igResult, verifyRes };
  }

  return { igResult };
}

async function getCommentText({ commentsList, serverUrl, extensionToken, useGroq, url, context }) {
  const fallbackList = (commentsList && commentsList.length > 0)
    ? commentsList
    : ["Très inspirant, merci pour le partage ✨", "Top ! 🔥", "Magnifique ! 😍", "Super contenu 👏"];
  const fallback = fallbackList[Math.floor(Math.random() * fallbackList.length)];

  if (useGroq && serverUrl) {
    try {
      const cleanUrl = serverUrl.replace(/\/+$/, "");
      const resp = await fetch(`${cleanUrl}/api/generate-comment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(extensionToken ? { "Authorization": `Bearer ${extensionToken}`, "X-Extension-Token": extensionToken } : {})
        },
        body: JSON.stringify({ url, context, platform: "instagram" })
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.comment) return String(data.comment).trim();
      }
    } catch (_) {}
  }
  return fallback;
}

function waitForTabComplete(tabId, timeoutMs = 25000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      chrome.tabs.get(tabId, (tab) => {
        if (chrome.runtime.lastError || !tab) {
          return reject(new Error("Nikatona na tsy hita ny onglet Instagram."));
        }
        if (tab.status === "complete") return resolve(tab);
        if (Date.now() - start > timeoutMs) return resolve(tab);
        setTimeout(check, 500);
      });
    };
    check();
  });
}

async function sendMessageToTabWithRetry(tabId, msg, retries = 6, delayMs = 1000) {
  let lastErr = null;
  for (let i = 0; i < retries; i++) {
    try {
      return await chrome.tabs.sendMessage(tabId, msg);
    } catch (e) {
      lastErr = e;
      await sleep(delayMs);
    }
  }
  throw lastErr || new Error("Tsy namaly ny script ao amin'ny Instagram.");
}
