---
title: PR.SOCIAL Full Auto Assistant
emoji: "🤖"
colorFrom: blue
colorTo: green
sdk: docker
app_port: 7860
pinned: false
---

# PR.SOCIAL Full Auto Assistant (Cloud Bot + Extension + Groq AI)

Ity tetikasa ity dia nanambatra ny zava-drehetra tao amin'ny rakitrao teo aloha (`app.py`, `chrome_extension`, `Groq AI`, `SQLite`) ary nampifandray azy mivantana tamin'ny **`bot_worker.py`** mba hanao **Follow, Like, Comment** sy **Vérifier/Confirmer mission automatique**.

## Inona avy no vitany?
1. **Bot Automatique 100% ao amin'ny Cloud (`bot_worker.py` + `app.py`) :**
   - Miditra ho azy ao amin'ny PR.SOCIAL sy Instagram (Headless Chromium).
   - Manatanteraka **Follow**, **Like**, ary **Comment** (afaka mampiasa **Groq AI** hamoronana commentaire voajanahary ho azy na mampiasa ny soratra takian'ny mission).
   - Manindry **Vérifier / Confirmer** ho azy rehefa vita ny iraka.
2. **Chrome Extension (`chrome_extension/`) :**
   - Mamaky ny pejy PR.SOCIAL sy mandefa azy any amin'ny Dashboard.
   - Misy bokotra haingana koa (`IG Follow`, `IG Like`, `IG Com.`, `PR.SOCIAL: Commencer / Vérifier`) raha te hiasa mivantana amin'ny navigateur-nao ianao.
3. **Groq AI & Mission History (`app.py`) :**
   - Mitahiry ny tantaran'ny iraka ao amin'ny SQLite ary mamakafaka toromarika amin'ny teny Malagasy.
