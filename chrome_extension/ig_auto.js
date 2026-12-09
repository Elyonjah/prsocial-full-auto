const igSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function igNormalize(str) {
  return (str || "").replace(/\s+/g, " ").trim().toLowerCase();
}

function igIsVisible(el) {
  if (!el) return false;
  const s = window.getComputedStyle(el);
  if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity) === 0) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

async function doFollow() {
  await igSleep(1200);
  const buttons = Array.from(document.querySelectorAll("button, [role='button']"));
  for (const btn of buttons) {
    if (!igIsVisible(btn)) continue;
    const txt = igNormalize(btn.innerText || btn.textContent || "");
    // Fadio ny "following / abonné(e)" raha efa voasoratra
    if (txt === "follow" || txt === "suivre" || txt === "follow back" || txt === "s'abonner") {
      btn.scrollIntoView({ behavior: "smooth", block: "center" });
      await igSleep(400);
      btn.click();
      await igSleep(1200);
      return "followed";
    }
  }
  return "already_followed_or_not_found";
}

async function doLike() {
  await igSleep(1200);
  // Mitady kisary fo (Like) tsy mbola mena/voatsindry
  const svgs = Array.from(document.querySelectorAll("svg"));
  for (const svg of svgs) {
    const aria = igNormalize(svg.getAttribute("aria-label") || "");
    if (aria === "like" || aria === "j'aime") {
      const clickable = svg.closest("button, [role='button']") || svg;
      if (igIsVisible(clickable)) {
        clickable.scrollIntoView({ behavior: "smooth", block: "center" });
        await igSleep(400);
        clickable.click();
        await igSleep(1000);
        return "liked";
      }
    }
  }
  return "like_button_not_found";
}

async function doComment(commentText) {
  await igSleep(1200);
  const textToPost = (commentText || "Top ! 🔥").trim();

  // Tsindrio aloha ny kisary Commentaire raha misy
  const svgs = Array.from(document.querySelectorAll("svg"));
  for (const svg of svgs) {
    const aria = igNormalize(svg.getAttribute("aria-label") || "");
    if (aria === "comment" || aria === "commenter") {
      const btn = svg.closest("button, [role='button']");
      if (btn && igIsVisible(btn)) {
        btn.click();
        await igSleep(800);
        break;
      }
    }
  }

  // Mitady sehatra fanoratana commentaire (textarea na input)
  const inputs = Array.from(document.querySelectorAll("textarea, input[type='text']"));
  const commentBox = inputs.find((el) => {
    if (!igIsVisible(el)) return false;
    const ph = igNormalize(el.getAttribute("placeholder") || "");
    const al = igNormalize(el.getAttribute("aria-label") || "");
    return ph.includes("comment") || ph.includes("commentaire") || al.includes("comment") || al.includes("commentaire");
  }) || inputs.find((el) => igIsVisible(el));

  if (!commentBox) {
    return "comment_box_not_found";
  }

  commentBox.focus();
  commentBox.value = textToPost;
  commentBox.dispatchEvent(new Event("input", { bubbles: true }));
  commentBox.dispatchEvent(new Event("change", { bubbles: true }));
  await igSleep(600);

  // Mitady bokotra Publier / Post
  const btns = Array.from(document.querySelectorAll("button, [role='button']"));
  for (const b of btns) {
    if (!igIsVisible(b)) continue;
    const t = igNormalize(b.innerText || b.textContent || "");
    if (t === "post" || t === "publier") {
      b.click();
      await igSleep(1200);
      return `commented: ${textToPost}`;
    }
  }

  // Raha tsy hita ny bokotra, andramo tsindriana Enter
  commentBox.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
  await igSleep(1000);
  return `comment_submitted_enter: ${textToPost}`;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "EXECUTE_IG_ACTION") {
    (async () => {
      try {
        let status = "noop";
        if (message.taskType === "like") {
          status = await doLike();
        } else if (message.taskType === "comment") {
          status = await doComment(message.commentText);
        } else {
          status = await doFollow();
        }
        sendResponse({ ok: true, actionStatus: status });
      } catch (err) {
        sendResponse({ ok: false, error: err.message || String(err) });
      }
    })();
    return true;
  }
});
