const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function normalize(str) {
  return (str || "").replace(/\s+/g, " ").trim().toLowerCase();
}

function isVisible(el) {
  if (!el) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function findButtonByText(keywords, root = document) {
  const candidates = Array.from(root.querySelectorAll("button, a, [role='button'], input[type='submit']"));
  for (const el of candidates) {
    if (!isVisible(el)) continue;
    const txt = normalize(el.innerText || el.textContent || el.value || "");
    if (keywords.some((k) => txt.includes(k))) {
      return el;
    }
  }
  return null;
}

function detectTaskTypeFromPage() {
  const panelText = normalize(document.body.innerText || "");
  if (panelText.includes("commentaire sur instagram") || panelText.includes("commentaire")) {
    return "comment";
  }
  if (panelText.includes("j'aime") || panelText.includes("like")) {
    return "like";
  }
  return "follow";
}

function extractInstagramLink() {
  // Mitady rohy instagram.com ao amin'ny faritra misy ny tâche na manerana ny pejy
  const links = Array.from(document.querySelectorAll("a[href*='instagram.com']"));
  for (const a of links) {
    const href = (a.href || "").trim();
    if (
      href.includes("instagram.com/") &&
      !href.includes("instagram.com/accounts") &&
      !href.includes("instagram.com/explore") &&
      !href.includes("instagram.com/reels")
    ) {
      return href;
    }
  }

  // Raha voafintina toy ny "www.instagr..." eo amin'ny texte dia zahao ny attribut data-* na title
  const dataEls = Array.from(document.querySelectorAll("[data-url*='instagram.com'], [data-href*='instagram.com']"));
  for (const el of dataEls) {
    const val = el.getAttribute("data-url") || el.getAttribute("data-href");
    if (val && val.includes("instagram.com")) return val;
  }

  return null;
}

async function clickCommencerIfNeeded() {
  // Raha efa misy "vérifier mon abonnement" dia efa nanomboka ny tâche
  const verifyBtn = findButtonByText(["vérifier mon abonnement", "vérifier", "verify"]);
  if (verifyBtn) {
    return { status: "already_started" };
  }

  // Mitady tâche izay misy sisiny/sata orange raha misy ao amin'ny lisitra
  const allItems = Array.from(document.querySelectorAll("*"));
  for (const el of allItems) {
    if (!isVisible(el)) continue;
    const cs = window.getComputedStyle(el);
    const borderCol = cs.borderColor || "";
    const outlineCol = cs.outlineColor || "";
    const cls = (el.className || "").toString().toLowerCase();
    const isOrange =
      cls.includes("active") ||
      borderCol.includes("255, 102") ||
      borderCol.includes("249, 115") ||
      borderCol.includes("255, 127") ||
      outlineCol.includes("255, 102");

    if (isOrange) {
      const innerBtn = findButtonByText(["commencer"], el);
      if (innerBtn) {
        innerBtn.scrollIntoView({ behavior: "smooth", block: "center" });
        await sleep(400);
        innerBtn.click();
        return { status: "clicked_commencer_active" };
      }
    }
  }

  // Raha tsy hita amin'ny alalan'ny loko orange, tsindrio ny bokotra "Commencer" hita eo amin'ny efijery
  const startBtn = findButtonByText(["commencer"]);
  if (startBtn) {
    startBtn.scrollIntoView({ behavior: "smooth", block: "center" });
    await sleep(400);
    startBtn.click();
    return { status: "clicked_commencer" };
  }

  throw new Error("Tsy hita ny bokotra Commencer.");
}

async function runSingleTaskFlow(options = {}) {
  const { commentsList = [], serverUrl = "", extensionToken = "", useGroq = false, autoNext = false } = options;

  // 1. Manindry Commencer raha mbola tsy nanomboka
  const startInfo = await clickCommencerIfNeeded();
  if (startInfo.status.startsWith("clicked_commencer")) {
    await sleep(2200);
  }

  // 2. Maka ny rohy Instagram sy ny karazana tâche (follow / like / comment)
  const taskType = detectTaskTypeFromPage();
  let igUrl = extractInstagramLink();

  // Raha mbola tsy nipoitra avy hatrany ny rohy dia miandry kely
  if (!igUrl) {
    await sleep(1800);
    igUrl = extractInstagramLink();
  }

  if (!igUrl) {
    throw new Error("Tsy hita ny rohy Instagram aorian'ny Commencer. Jereo raha misokatra tsara ny tâche.");
  }

  // 3. Mandefa mankany amin'ny background.js mba hanokatra IG, hanao action, hanakatona IG, ary hanamarina
  const bgResp = await chrome.runtime.sendMessage({
    type: "RUN_IG_TASK",
    payload: {
      url: igUrl,
      taskType,
      commentsList,
      serverUrl,
      extensionToken,
      useGroq
    }
  });

  if (!bgResp || !bgResp.ok) {
    throw new Error(bgResp?.error || "Nisy olana teo am-panatanterahana ny tâche Instagram.");
  }

  // 4. Raha nampandehanina ny autoNext dia manindry "Tâche suivante" aorian'ny Vérifier
  if (autoNext) {
    await sleep(2000);
    const nextBtn = findButtonByText(["tâche suivante", "suivante", "next task"]);
    if (nextBtn && isVisible(nextBtn)) {
      nextBtn.click();
      return { action: "completed_and_next", taskType, igUrl, details: bgResp.result };
    }
  }

  return { action: "completed_single_step", taskType, igUrl, details: bgResp.result };
}

async function verifyCurrentTask() {
  await sleep(800);
  const verifyBtn = findButtonByText(["vérifier mon abonnement", "vérifier", "confirmer", "verify"]);
  if (verifyBtn) {
    verifyBtn.scrollIntoView({ behavior: "smooth", block: "center" });
    await sleep(300);
    verifyBtn.click();
    return { status: "clicked_verify" };
  }
  return { status: "verify_button_not_found" };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "RUN_SINGLE_TASK") {
    runSingleTaskFlow(message.options || {})
      .then((res) => sendResponse({ ok: true, data: res }))
      .catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
    return true;
  }

  if (message.type === "VERIFY_CURRENT_TASK") {
    verifyCurrentTask()
      .then((res) => sendResponse({ ok: true, data: res }))
      .catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
    return true;
  }
});
