import os, sqlite3, secrets
from datetime import datetime
from functools import wraps
from flask import Flask, request, jsonify, render_template_string, Response
import requests
from flask_cors import CORS
from bot_worker import BotManager, DEFAULT_COMMENTS

app = Flask(__name__)
CORS(app, resources={r'/api/*': {'origins': '*'}})
app.secret_key = os.environ.get('FLASK_SECRET', secrets.token_hex(32))
APP_PASSWORD = os.environ.get('APP_PASSWORD', '')
EXTENSION_TOKEN = os.environ.get('EXTENSION_TOKEN', '')
GROQ_API_KEY = os.environ.get('GROQ_API_KEY', '')
DB = os.environ.get('DATABASE_PATH', 'missions.db')

bot = BotManager()

PAGE = r'''<!doctype html><html lang="mg"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PR.SOCIAL Full Auto Assistant</title><style>
*{box-sizing:border-box}body{margin:0;background:#0b1220;color:#e5edf8;font:15px system-ui}.wrap{max-width:1050px;margin:24px auto;padding:0 16px}.card{background:#121e31;border:1px solid #263852;border-radius:16px;padding:20px;margin:14px 0}.muted{color:#9aabc2;font-size:13px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}input[type="text"],input[type="email"],input[type="password"],textarea{font:inherit;border-radius:9px;padding:10px;border:1px solid #344963;background:#0b1628;color:#fff;width:100%}textarea{min-height:90px}button{font:inherit;border-radius:9px;padding:11px;background:#1677d2;color:#fff;border:0;font-weight:700;cursor:pointer;margin-top:8px;width:100%}.btn-green{background:#16a34a}.btn-red{background:#dc2626}.secondary{background:#344963}.item{border-top:1px solid #2a3b54;padding:12px 0}.pill{display:inline-block;background:#203d5d;padding:4px 9px;border-radius:20px;font-size:12px}pre{white-space:pre-wrap;background:#091321;padding:12px;border-radius:10px;min-height:70px;font-size:13px;border:1px solid #263852}h1{margin:0 0 6px;color:#7dc4ff}h3{margin-top:0;color:#93c5fd}.stats{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;background:#091321;padding:12px;border-radius:10px;margin-bottom:14px;border:1px solid #263852;text-align:center}.stat-val{font-size:1.25rem;font-weight:bold;color:#38bdf8}.checks{display:flex;flex-wrap:wrap;gap:16px;background:#0b1628;padding:10px 14px;border-radius:9px;border:1px solid #344963;margin:10px 0}.check-item{display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:600}.logs{background:#050b14;color:#4ade80;font-family:monospace;font-size:12.5px;height:220px;overflow-y:auto;padding:12px;border-radius:10px;border:1px solid #263852;white-space:pre-wrap}</style></head><body><div class="wrap">
<h1>PR.SOCIAL Full Auto Assistant</h1>
<div class="muted">Bot Automatique (Follow / Like / Comment + Validation) | Chrome Extension | Groq AI</div>
<div class="card">
<h3>1. Bot Automatique (Follow / Like / Comment + Validation)</h3>
<div class="stats">
  <div><div class="muted">Toe-javatra</div><div class="stat-val" id="b_status" style="font-size:0.95rem;">Mijanona</div></div>
  <div><div class="muted">Follow</div><div class="stat-val" id="b_follow">0</div></div>
  <div><div class="muted">Like</div><div class="stat-val" id="b_like">0</div></div>
  <div><div class="muted">Comment</div><div class="stat-val" id="b_comment">0</div></div>
  <div><div class="muted">Olana</div><div class="stat-val" id="b_errors" style="color:#f87171;">0</div></div>
</div>
<div class="grid">
  <input id="pr_email" type="email" placeholder="Email PR.SOCIAL">
  <input id="pr_password" type="password" placeholder="Tenimiafina PR.SOCIAL">
  <input id="ig_username" type="text" placeholder="Solonanarana Instagram">
  <input id="ig_password" type="password" placeholder="Tenimiafina Instagram">
</div>
<div class="checks">
  <label class="check-item"><input type="checkbox" id="do_follow" checked> Follow (Abonnement)</label>
  <label class="check-item"><input type="checkbox" id="do_like" checked> Like (J'aime)</label>
  <label class="check-item"><input type="checkbox" id="do_comment" checked> Comment (Commentaire)</label>
  <label class="check-item"><input type="checkbox" id="use_groq_comment" checked> Groq AI Comment</label>
</div>
<textarea id="custom_comments" placeholder="Lisitry ny commentaires (tsirairay isaky ny andalana)">{{ default_comments }}</textarea>
<div class="grid">
  <button class="btn-green" onclick="startBot()">Alefa ny Bot Automatique</button>
  <button class="btn-red" onclick="stopBot()">Ajanona ny Bot</button>
</div>
<div style="margin-top:12px;">
  <div class="muted" style="margin-bottom:4px;">Tatitra mivantana (Bot Logs):</div>
  <div class="logs" id="b_logs">Vonona...</div>
</div>
</div>
<div class="card">
<h3>2. Fampifandraisana Chrome Extension</h3>
<p class="muted">Ampidiro ao amin'ny extension ny URL an'ity serveur ity sy ny EXTENSION_TOKEN.</p>
<div class="grid"><input id="token" type="password" placeholder="EXTENSION_TOKEN"><button onclick="saveToken()">Tehirizo ny token</button></div>
<p id="conn" class="muted"></p>
</div>
<div class="card">
<h3>3. Mission nalaina tao amin'ny PR.SOCIAL & Groq AI</h3>
<div class="grid"><input id="title" placeholder="Lohatenin'ny mission"><input id="network" placeholder="Réseau social (Instagram...)"/><input id="reward" placeholder="Récompense"/><input id="url" placeholder="Lien de la mission / publication"/></div>
<textarea id="details" placeholder="Toromarika sy lahatsoratra hita ao amin'ny mission"></textarea>
<div class="grid">
  <button onclick="saveMission()">Tehirizo ny mission</button>
  <button class="secondary" onclick="analyze()">Analyser avec Groq AI</button>
</div>
<pre id="analysis">Miandry mission...</pre>
</div>
<div class="card">
<h3>4. Historique des missions</h3>
<button class="secondary" onclick="loadMissions()">Havaozy ny lisitra</button>
<div id="missions"></div>
</div>
</div>
<script>
const $=id=>document.getElementById(id);let current=null;
async function startBot(){
  let payload={
    pr_email:$('pr_email').value,
    pr_password:$('pr_password').value,
    ig_username:$('ig_username').value,
    ig_password:$('ig_password').value,
    do_follow:$('do_follow').checked,
    do_like:$('do_like').checked,
    do_comment:$('do_comment').checked,
    use_groq_comment:$('use_groq_comment').checked,
    custom_comments:$('custom_comments').value
  };
  let r=await fetch('/api/bot/start',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  let j=await r.json();alert(j.message);updateBotStatus();
}
async function stopBot(){
  let r=await fetch('/api/bot/stop',{method:'POST'});
  let j=await r.json();alert(j.message);updateBotStatus();
}
async function updateBotStatus(){
  try{
    let r=await fetch('/api/bot/status');
    let j=await r.json();
    $('b_status').textContent=j.stats.status;
    $('b_follow').textContent=j.stats.follow;
    $('b_like').textContent=j.stats.like;
    $('b_comment').textContent=j.stats.comment;
    $('b_errors').textContent=j.stats.errors;
    let l=$('b_logs');l.textContent=j.logs.join('\n')||'Tsy mbola misy tatitra...';l.scrollTop=l.scrollHeight;
  }catch(e){}
}
setInterval(updateBotStatus,3000);updateBotStatus();
function saveToken(){localStorage.setItem('exttoken',$('token').value);$('conn').textContent='Token voatahiry amin’ity navigateur ity.'}
async function saveMission(){let d={title:$('title').value,network:$('network').value,reward:$('reward').value,url:$('url').value,details:$('details').value};let r=await fetch('/api/missions',{method:'POST',headers:{'Content-Type':'application/json','X-Extension-Token':localStorage.getItem('exttoken')||''},body:JSON.stringify(d)});let j=await r.json();if(!r.ok){alert(j.error||'Erreur');return}current=j.id;alert('Voatahiry');loadMissions()}
async function analyze(){if(!current){alert('Tehirizo aloha ny mission');return} $('analysis').textContent='Mandefa any amin’ny Groq...';let r=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json','X-Extension-Token':localStorage.getItem('exttoken')||''},body:JSON.stringify({id:current})});let j=await r.json();$('analysis').textContent=j.analysis||j.error||'Tsy nahomby';}
async function loadMissions(){try{let r=await fetch('/api/missions',{headers:{'X-Extension-Token':localStorage.getItem('exttoken')||''}});if(!r.ok)return;let j=await r.json();$('missions').innerHTML=(j.items||[]).map(x=>`<div class="item"><b>${esc(x.title||'Mission')}</b> <span class="pill">${esc(x.network||'')}</span><div class="muted">${esc(x.created_at||'')}</div><button class="secondary" onclick="selectMission(${x.id})">Hijery / Analyser</button></div>`).join('')||'Tsy mbola misy mission';}catch(e){}}
async function selectMission(id){let r=await fetch('/api/missions/'+id,{headers:{'X-Extension-Token':localStorage.getItem('exttoken')||''}});let j=await r.json();let x=j.item;current=id;$('title').value=x.title||'';$('network').value=x.network||'';$('reward').value=x.reward||'';$('url').value=x.url||'';$('details').value=x.details||'';$('analysis').textContent=x.analysis||'Mbola tsy nisy analyse.'}
function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
$('token').value=localStorage.getItem('exttoken')||'';loadMissions();
</script></body></html>'''

@app.before_request
def dashboard_auth():
    if request.path == '/' and APP_PASSWORD:
        auth = request.authorization
        if not auth or not secrets.compare_digest(auth.password or '', APP_PASSWORD):
            return Response('Authentication required', 401, {'WWW-Authenticate': 'Basic realm=PR.SOCIAL Assistant'})

def db():
    c = sqlite3.connect(DB)
    c.row_factory = sqlite3.Row
    c.execute('CREATE TABLE IF NOT EXISTS missions(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT,network TEXT,reward TEXT,url TEXT,details TEXT,analysis TEXT,created_at TEXT)')
    c.commit()
    return c

def authorized():
    if not EXTENSION_TOKEN:
        return True
    token = request.headers.get('X-Extension-Token', '')
    return secrets.compare_digest(token, EXTENSION_TOKEN)

def require_token(fn):
    @wraps(fn)
    def wrapper(*a, **kw):
        if not authorized():
            return jsonify(error='Token tsy mety. Jereo EXTENSION_TOKEN.'), 401
        return fn(*a, **kw)
    return wrapper

@app.get('/')
def home():
    return render_template_string(PAGE, default_comments='\n'.join(DEFAULT_COMMENTS))

@app.get('/health')
def health():
    return jsonify(ok=True, groq_configured=bool(GROQ_API_KEY), bot_running=bot.running)

@app.post('/api/bot/start')
def api_bot_start():
    d = request.get_json(silent=True) or {}
    ok, msg = bot.start(
        d.get('pr_email', ''),
        d.get('pr_password', ''),
        d.get('ig_username', ''),
        d.get('ig_password', ''),
        d.get('do_follow', True),
        d.get('do_like', True),
        d.get('do_comment', True),
        d.get('use_groq_comment', True),
        d.get('custom_comments', '')
    )
    return jsonify(ok=ok, message=msg)

@app.post('/api/bot/stop')
def api_bot_stop():
    ok, msg = bot.stop()
    return jsonify(ok=ok, message=msg)

@app.get('/api/bot/status')
def api_bot_status():
    return jsonify(stats=bot.stats, logs=bot.logs)

@app.post('/api/missions')
@require_token
def create_mission():
    d = request.get_json(silent=True) or {}
    c = db()
    cur = c.execute('INSERT INTO missions(title,network,reward,url,details,created_at) VALUES(?,?,?,?,?,?)', (
        d.get('title', '')[:250], d.get('network', '')[:100], d.get('reward', '')[:60],
        d.get('url', '')[:2000], d.get('details', '')[:12000], datetime.utcnow().isoformat(timespec='seconds') + 'Z'
    ))
    c.commit()
    i = cur.lastrowid
    c.close()
    return jsonify(ok=True, id=i)

@app.get('/api/missions')
@require_token
def list_missions():
    c = db()
    rows = c.execute('SELECT id,title,network,reward,url,created_at FROM missions ORDER BY id DESC LIMIT 100').fetchall()
    c.close()
    return jsonify(items=[dict(x) for x in rows])

@app.get('/api/missions/<int:i>')
@require_token
def get_mission(i):
    c = db()
    row = c.execute('SELECT * FROM missions WHERE id=?', (i,)).fetchone()
    c.close()
    return (jsonify(item=dict(row)), 200) if row else (jsonify(error='Tsy hita'), 404)

@app.post('/api/analyze')
@require_token
def analyze():
    if not GROQ_API_KEY:
        return jsonify(error='Tsy voapetraka ny GROQ_API_KEY ao amin’ny serveur.'), 503
    i = (request.get_json(silent=True) or {}).get('id')
    c = db()
    row = c.execute('SELECT * FROM missions WHERE id=?', (i,)).fetchone()
    if not row:
        c.close()
        return jsonify(error='Mission tsy hita'), 404
    prompt = f"Diniho ity mission ity. Valio amin'ny teny Malagasy: (1) famintinana, (2) checklist dingana tokony hatao, (3) zavatra tsy mazava na risika, (4) inona ny preuve angatahina raha hita.\nLohateny: {row['title']}\nRéseau: {row['network']}\nValisoa: {row['reward']}\nURL: {row['url']}\nToromarika: {row['details']}"
    try:
        resp = requests.post('https://api.groq.com/openai/v1/chat/completions', headers={'Authorization': f'Bearer {GROQ_API_KEY}', 'Content-Type': 'application/json'}, json={'model': os.getenv('GROQ_MODEL', 'llama-3.3-70b-versatile'), 'messages': [{'role': 'user', 'content': prompt}], 'temperature': 0.2}, timeout=45)
        resp.raise_for_status()
        answer = resp.json()['choices'][0]['message']['content']
        c.execute('UPDATE missions SET analysis=? WHERE id=?', (answer, i))
        c.commit()
        c.close()
        return jsonify(analysis=answer)
    except Exception as e:
        c.close()
        return jsonify(error=f'Groq API error: {str(e)[:300]}'), 502


@app.post('/api/generate-comment')
def api_generate_comment():
    # Check either X-Extension-Token or Authorization: Bearer <token>
    if EXTENSION_TOKEN:
        x_tok = request.headers.get('X-Extension-Token', '')
        auth_hdr = request.headers.get('Authorization', '')
        bearer_tok = auth_hdr.replace('Bearer ', '').strip() if auth_hdr.startswith('Bearer ') else ''
        if not (secrets.compare_digest(x_tok, EXTENSION_TOKEN) or secrets.compare_digest(bearer_tok, EXTENSION_TOKEN)):
            return jsonify(error='Token tsy mety.'), 401

    d = request.get_json(silent=True) or {}
    context = d.get('context', '') or d.get('url', '')
    if not GROQ_API_KEY:
        import random
        return jsonify(comment=random.choice(DEFAULT_COMMENTS), source='fallback')

    prompt = (
        "Mamorona commentaire fohy, voajanahary, tsara fanahy (1 fehezanteny fohy na emoji 1-2, amin'ny teny frantsay) "
        "ho an'ny publication Instagram araka izao toromarika izao (aza asiana guillemets): "
        f"{str(context)[:400]}"
    )
    try:
        resp = requests.post(
            'https://api.groq.com/openai/v1/chat/completions',
            headers={'Authorization': f'Bearer {GROQ_API_KEY}', 'Content-Type': 'application/json'},
            json={
                'model': os.getenv('GROQ_MODEL', 'llama-3.3-70b-versatile'),
                'messages': [{'role': 'user', 'content': prompt}],
                'temperature': 0.7,
                'max_tokens': 60
            },
            timeout=15
        )
        resp.raise_for_status()
        txt = resp.json()['choices'][0]['message']['content'].strip().strip('"').strip("'")
        if txt:
            return jsonify(comment=txt, source='groq')
    except Exception as e:
        pass
    import random
    return jsonify(comment=random.choice(DEFAULT_COMMENTS), source='fallback')

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=int(os.getenv('PORT', '7860')))