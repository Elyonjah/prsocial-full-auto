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
  if (panelText.includes("commentaire sur instagram") || panelText.includes("laisser un commentaire") || panelText.includes("commentaire")) {
    return "comment";
  }
  if (panelText.includes("j'aime") || panelText.includes("aimer la publication") || panelText.includes("like")) {
    return "like";
  }
  return "follow";
}

function extractRequiredCommentFromPage() {
  const rawText = document.body.innerText || "";
  const markers = ["Texte du commentaire :", "Commentaire imposé :", "Commentaire :", "Text :"];
  for (const m of markers) {
    if (rawText.includes(m)) {
      const after = rawText.split(m)[1].trim();
      const firstLine = after.split("\n")[0].trim();
      if (firstLine && firstLine.length > 1 && firstLine.length < 180) {
        return firstLine;
      }
    }
  }
  return "";
}

function extractInstagramLink() {
  // 1. Mitady rohy <a href="*instagram.com*">
  const links = Array.from(document.querySelectorAll("a[href*='instagram.com']"));
  for (const a of links) {
    const href = (a.href || "").trim();
    if (
      href.includes("instagram.com/") &&
      !href.includes("instagram.com/accounts") &&
      !href.includes("instagram.com/explore")
    ) {
      return href;
    }
  }

  // 2. Mitady attribut data-url / data-href / title
  const dataEls = Array.from(document.querySelectorAll("[data-url*='instagram.com'], [data-href*='instagram.com'], [title*='instagram.com']"));
  for (const el of dataEls) {
    const val = el.getAttribute("data-url") || el.getAttribute("data-href") || el.getAttribute("title");
    if (val && val.includes("instagram.com")) return val.trim();
  }

  // 3. Mitady URL mivantana anaty lahatsoratra
  const bodyText = document.body.innerText || "";
  const match = bodyText.match(/https?:\/\/(?:www\.)?instagram\.com\/[^\s"'<>]+/i);
  if (match && match[0]) {
    return match[0].trim();
  }

  return null;
}

async function selectAvailableInstagramTaskIfNeeded() {
  // Raha efa misy Commencer na Vérifier dia tsy mila misafidy
  if (findButtonByText(["commencer", "vérifier mon abonnement", "vérifier", "verify"])) {
    return false;
  }

  // Mitady karatra iraka Instagram ao amin'ny lisitra
  const taskKeywords = ["abonnement sur instagram", "j'aime sur instagram", "like sur instagram", "commentaire sur instagram"];
  const candidates = Array.from(document.querySelectorAll("div, li, article, a, button"));
  for (const el of candidates) {
    if (!isVisible(el)) continue;
    const txt = normalize(el.innerText || "");
    if (txt.length > 5 && txt.length < 220 && taskKeywords.some((k) => txt.includes(k))) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      await sleep(400);
      el.click();
      await sleep(1500);
      return true;
    }
  }
  return false;
}

async function clickCommencerIfNeeded() {
  // Raha efa misy "vérifier mon abonnement" dia efa nanomboka ny tâche
  const verifyBtn = findButtonByText(["vérifier mon abonnement", "vérifier", "verify"]);
  if (verifyBtn) {
    return { status: "already_started" };
  }

  // Safidio aloha ny iraka raha tsy mbola voafidy
  await selectAvailableInstagramTaskIfNeeded();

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

  throw new Error("Tsy hita ny bokotra Commencer (na tsy misy iraka intsony).");
}

async function runSingleTaskFlow(options = {}) {
  const { commentsList = [], serverUrl = "", extensionToken = "", useGroq = false, autoNext = false } = options;

  // 1. Manindry Commencer raha mbola tsy nanomboka
  const startInfo = await clickCommencerIfNeeded();
  if (startInfo.status.startsWith("clicked_commencer")) {
    await sleep(2500);
  }

  // 2. Maka ny rohy Instagram sy ny karazana tâche (follow / like / comment)
  const taskType = detectTaskTypeFromPage();
  const requiredComment = taskType === "comment" ? extractRequiredCommentFromPage() : "";
  const pageContext = (document.body.innerText || "").slice(0, 600);

  let igUrl = extractInstagramLink();
  for (let attempt = 0; attempt < 4 && !igUrl; attempt++) {
    await sleep(1200);
    igUrl = extractInstagramLink();
  }

  if (!igUrl) {
    throw new Error("Tsy hita ny rohy Instagram aorian'ny Commencer.");
  }

  // 3. Mandefa mankany amin'ny background.js mba hanokatra IG, hanao action, hanakatona IG, ary hanamarina
  const bgResp = await chrome.runtime.sendMessage({
    type: "RUN_IG_TASK",
    payload: {
      url: igUrl,
      taskType,
      requiredComment,
      pageContext,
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
    await sleep(2500);
    const nextBtn = findButtonByText(["tâche suivante", "suivante", "next task"]);
    if (nextBtn && isVisible(nextBtn)) {
      nextBtn.click();
      await sleep(1200);
      return { action: "completed_and_next", taskType, igUrl, details: bgResp.result };
    }
  }

  return { action: "completed_single_step", taskType, igUrl, details: bgResp.result };
}

async function verifyCurrentTask() {
  await sleep(1000);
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
