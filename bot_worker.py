import os
import time
import random
import threading
from datetime import datetime
import requests
from playwright.sync_api import sync_playwright

DEFAULT_COMMENTS = [
    "Superbe publication ! 🔥",
    "J'adore le contenu, continue comme ça ! 👏",
    "Très inspirant, merci pour le partage ✨",
    "Top ! 💯",
    "Magnifique ! 😍",
    "Excellent travail 👌"
]

class BotManager:
    def __init__(self):
        self.running = False
        self.thread = None
        self.logs = []
        self.stats = {
            "follow": 0,
            "like": 0,
            "comment": 0,
            "errors": 0,
            "status": "Mijanona (Stopped)"
        }
        self.config = {
            "pr_email": os.environ.get("PR_EMAIL", ""),
            "pr_password": os.environ.get("PR_PASSWORD", ""),
            "ig_username": os.environ.get("IG_USERNAME", ""),
            "ig_password": os.environ.get("IG_PASSWORD", ""),
            "do_follow": True,
            "do_like": True,
            "do_comment": True,
            "use_groq_comment": True,
            "comments_list": DEFAULT_COMMENTS
        }

    def log(self, message):
        timestamp = datetime.now().strftime("%H:%M:%S")
        entry = f"[{timestamp}] {message}"
        print(entry, flush=True)
        self.logs.append(entry)
        if len(self.logs) > 150:
            self.logs.pop(0)

    def start(self, pr_email, pr_password, ig_username, ig_password, do_follow, do_like, do_comment, use_groq_comment, custom_comments):
        if self.running:
            return False, "Efa mandeha ny bot."
        
        self.config["pr_email"] = pr_email or self.config["pr_email"]
        self.config["pr_password"] = pr_password or self.config["pr_password"]
        self.config["ig_username"] = ig_username or self.config["ig_username"]
        self.config["ig_password"] = ig_password or self.config["ig_password"]
        self.config["do_follow"] = bool(do_follow)
        self.config["do_like"] = bool(do_like)
        self.config["do_comment"] = bool(do_comment)
        self.config["use_groq_comment"] = bool(use_groq_comment)

        if custom_comments and custom_comments.strip():
            lines = [line.strip() for line in custom_comments.strip().splitlines() if line.strip()]
            if lines:
                self.config["comments_list"] = lines

        self.running = True
        self.stats["status"] = "Mandeha (Running)"
        self.thread = threading.Thread(target=self._run_loop, daemon=True)
        self.thread.start()
        return True, "Natomboka ny bot automatique (Follow / Like / Comment)!"

    def stop(self):
        self.running = False
        self.stats["status"] = "Mijanona (Stopped)"
        self.log("Najanona ny bot araka ny fangatahana.")
        return True, "Najanona ny bot."

    def _generate_groq_comment(self, mission_context=""):
        api_key = os.environ.get("GROQ_API_KEY", "")
        if not api_key or not self.config["use_groq_comment"]:
            return random.choice(self.config["comments_list"])
        try:
            prompt = (
                "Mamorona commentaire fohy, voajanahary, tsara fanahy (1 fehezanteny fohy na emoji 1-2, amin'ny teny frantsay na anglisy) "
                "ho an'ny publication Instagram araka izao toromarika izao (aza asiana guillemets): "
                f"{mission_context[:400]}"
            )
            resp = requests.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.7,
                    "max_tokens": 60
                },
                timeout=15
            )
            resp.raise_for_status()
            txt = resp.json()["choices"][0]["message"]["content"].strip().strip('"').strip("'")
            if txt:
                return txt
        except Exception as e:
            self.log(f"Groq comment fallback: {str(e)[:60]}")
        return random.choice(self.config["comments_list"])

    def _login_instagram(self, context):
        if not self.config["ig_username"] or not self.config["ig_password"]:
            self.log("Tsy misy kaonty Instagram nampidirina. Mandingana ny login IG.")
            return
        
        page = context.new_page()
        try:
            self.log("Miditra ao amin'ny Instagram...")
            page.goto("https://www.instagram.com/accounts/login/", timeout=30000)
            time.sleep(random.uniform(3, 5))
            
            cookie_btn = page.locator("button:has-text('Autoriser'), button:has-text('Allow')").first
            if cookie_btn.is_visible():
                cookie_btn.click()
                time.sleep(1)

            if page.locator("input[name='username']").is_visible():
                page.fill("input[name='username']", self.config["ig_username"])
                time.sleep(1)
                page.fill("input[name='password']", self.config["ig_password"])
                time.sleep(1)
                page.click("button[type='submit']")
                time.sleep(6)
                self.log("Vita ny fidirana ao amin'ny Instagram.")
            else:
                self.log("Efa tafiditra ao amin'ny Instagram teo aloha.")
        except Exception as e:
            self.log(f"Olana tamin'ny login Instagram: {e}")
        finally:
            page.close()

    def _login_pr_social(self, page):
        self.log("Manokatra ny pr.social/tasks...")
        page.goto("https://pr.social/tasks", timeout=30000)
        time.sleep(3)

        if "login" in page.url or page.locator("input[type='password']").is_visible():
            if not self.config["pr_email"] or not self.config["pr_password"]:
                self.log("Mila Email sy Password pr.social mba hidirana!")
                return False
            self.log("Miditra ao amin'ny kaonty pr.social...")
            page.fill("input[type='email'], input[name='email']", self.config["pr_email"])
            time.sleep(1)
            page.fill("input[type='password']", self.config["pr_password"])
            time.sleep(1)
            page.click("button[type='submit']")
            time.sleep(5)
            page.goto("https://pr.social/tasks", timeout=30000)
            time.sleep(3)
        
        self.log("Tafiditra soa aman-tsara ao amin'ny pejy Tâches.")
        return True

    def _handle_follow(self, ig_page):
        btn_follow = ig_page.locator("button:has-text('Suivre'), button:has-text('Follow')").first
        if btn_follow.is_visible():
            btn_follow.click()
            self.log("-> Voatsindry ny 'Suivre / Follow'!")
            time.sleep(random.uniform(2.5, 4.0))
            return True
        self.log("-> Efa narahina na tsy hita ny bokotra Follow.")
        return True

    def _handle_like(self, ig_page):
        like_btn = ig_page.locator("svg[aria-label='J’aime'], svg[aria-label='Like']").first
        if like_btn.is_visible():
            like_btn.click()
            self.log("-> Voatsindry ny 'J'aime / Like'!")
            time.sleep(random.uniform(2.0, 3.5))
            return True
        unlike_btn = ig_page.locator("svg[aria-label='Je n’aime plus'], svg[aria-label='Unlike']").first
        if unlike_btn.is_visible():
            self.log("-> Efa voatsindry Like teo aloha.")
            return True
        self.log("-> Tsy hita ny bokotra Like.")
        return False

    def _handle_comment(self, ig_page, comment_text):
        textarea = ig_page.locator("textarea[aria-label*='commentaire'], textarea[aria-label*='comment'], textarea[placeholder*='commentaire'], textarea[placeholder*='comment']").first
        if not textarea.is_visible():
            comment_icon = ig_page.locator("svg[aria-label='Commenter'], svg[aria-label='Comment']").first
            if comment_icon.is_visible():
                comment_icon.click()
                time.sleep(1.5)

        textarea = ig_page.locator("textarea").first
        if textarea.is_visible():
            textarea.click()
            time.sleep(0.5)
            textarea.fill(comment_text)
            time.sleep(random.uniform(1.0, 2.0))
            
            post_btn = ig_page.locator("div[role='button']:has-text('Publier'), button:has-text('Publier'), div[role='button']:has-text('Post'), button:has-text('Post')").first
            if post_btn.is_visible():
                post_btn.click()
            else:
                textarea.press("Enter")
            
            self.log(f"-> Nalefa ny commentaire: '{comment_text}'")
            time.sleep(random.uniform(3.5, 5.5))
            return True
        
        self.log("-> Tsy hita ny toerana fanoratana commentaire.")
        return False

    def _find_next_task(self, page):
        task_types = []
        if self.config["do_follow"]:
            task_types.append(("follow", "Abonnement sur Instagram"))
        if self.config["do_like"]:
            task_types.append(("like", "J'aime sur Instagram"))
            task_types.append(("like", "Like sur Instagram"))
        if self.config["do_comment"]:
            task_types.append(("comment", "Commentaire sur Instagram"))

        for action_type, label in task_types:
            locator = page.locator(f"text={label}").first
            if locator.is_visible():
                return action_type, label, locator
        return None, None, None

    def _extract_required_comment(self, page):
        try:
            body_text = page.locator("body").inner_text()
            for marker in ["Texte du commentaire :", "Commentaire :", "Text :"]:
                if marker in body_text:
                    after = body_text.split(marker, 1)[1].strip()
                    first_line = after.splitlines()[0].strip()
                    if first_line and len(first_line) < 150:
                        return first_line
            return self._generate_groq_comment(body_text)
        except:
            return random.choice(self.config["comments_list"])

    def _run_loop(self):
        self.log("Manomana ny navigateur Chromium (Headless)...")
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch_persistent_context(
                    user_data_dir="/tmp/bot_profile",
                    headless=True,
                    args=[
                        "--no-sandbox",
                        "--disable-dev-shm-usage",
                        "--disable-blink-features=AutomationControlled"
                    ],
                    viewport={"width": 1280, "height": 800},
                    user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
                )

                self._login_instagram(browser)
                page = browser.pages[0] if browser.pages else browser.new_page()

                if not self._login_pr_social(page):
                    self.running = False
                    self.stats["status"] = "Nijanona (Tsy tafiditra)"
                    browser.close()
                    return

                while self.running:
                    try:
                        ig_filter = page.locator("text=Instagram").first
                        if ig_filter.is_visible():
                            ig_filter.click()
                            time.sleep(1.5)

                        action_type, label, task_loc = self._find_next_task(page)
                        if not task_loc:
                            self.log("Tsy misy iraka (Follow/Like/Comment) hita. Miandry 15s...")
                            time.sleep(15)
                            page.reload()
                            time.sleep(3)
                            continue

                        self.log(f"Nahita iraka: {label}")
                        task_loc.click()
                        time.sleep(random.uniform(1.5, 2.5))

                        comment_to_post = ""
                        if action_type == "comment":
                            comment_to_post = self._extract_required_comment(page)

                        btn_commencer = page.locator("button:has-text('Commencer')").first
                        if btn_commencer.is_visible():
                            btn_commencer.click()
                            self.log("Voatsindry ny 'Commencer'.")
                            time.sleep(random.uniform(1.5, 2.5))

                        with browser.expect_page(timeout=15000) as new_page_info:
                            link_btn = page.locator("text=Ouvrez le profil, text=Ouvrez le lien, text=Ouvrez la publication, a[target='_blank']").first
                            link_btn.click()

                        ig_page = new_page_info.value
                        ig_page.wait_for_load_state("domcontentloaded")
                        time.sleep(random.uniform(3.5, 5.5))

                        success = False
                        if action_type == "follow":
                            success = self._handle_follow(ig_page)
                        elif action_type == "like":
                            success = self._handle_like(ig_page)
                        elif action_type == "comment":
                            success = self._handle_comment(ig_page, comment_to_post)

                        ig_page.close()
                        time.sleep(random.uniform(1.5, 2.5))

                        btn_verifier = page.locator("button:has-text('Vérifier'), button:has-text('Confirmer')").first
                        if btn_verifier.is_visible() and success:
                            btn_verifier.click()
                            self.stats[action_type] += 1
                            self.log(f"Voamarina ny mission ({action_type.upper()})! Vita: F={self.stats['follow']} | L={self.stats['like']} | C={self.stats['comment']}")
                            time.sleep(random.uniform(3.0, 5.5))
                        else:
                            self.log("Tsy voamarina ny iraka (mety tsy tontosa ny hetsika).")
                            time.sleep(2)

                    except Exception as loop_err:
                        self.stats["errors"] += 1
                        self.log(f"Fahadisoana kely: {str(loop_err)[:100]}")
                        time.sleep(5)
                        try:
                            page.reload()
                        except:
                            pass

                browser.close()
        except Exception as fatal_err:
            self.log(f"Nijanona ny navigateur: {fatal_err}")
            self.running = False
            self.stats["status"] = "Nijanona (Olana teknika)"
