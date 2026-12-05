"""Darb · server: serves the game + city editor, stores the city settings, facades and cars."""
import os, json, uuid, zipfile, tempfile, shutil, io, threading
from flask import Flask, request, jsonify, send_from_directory, abort
from PIL import Image
import carconv

BASE = os.path.dirname(os.path.abspath(__file__))
STATIC = os.path.join(BASE, 'static')
DATA = os.environ.get('DATA_DIR', os.path.join(BASE, 'data'))
KEY = os.environ.get('EDIT_KEY', '')
for d in ('fac', 'cars'): os.makedirs(os.path.join(DATA, d), exist_ok=True)
CITY = os.path.join(DATA, 'city.json')
LOCK = threading.Lock()
EMPTY = {'roads': {}, 'pois': [], 'signs': [], 'facades': [], 'cars': []}

app = Flask(__name__, static_folder=None)
app.config['MAX_CONTENT_LENGTH'] = 80 * 1024 * 1024

def load():
    try:
        with open(CITY, encoding='utf-8') as f: d = json.load(f)
    except Exception: d = {}
    for k, v in EMPTY.items(): d.setdefault(k, type(v)())
    return d

def save(d):
    tmp = CITY + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f: json.dump(d, f, ensure_ascii=False)
    os.replace(tmp, CITY)

def need_key():
    if KEY and request.headers.get('X-Key', '') != KEY: abort(403)

@app.after_request
def nocache(r):
    if request.path.startswith('/api/'): r.headers['Cache-Control'] = 'no-store'
    return r

@app.get('/')
def game(): return send_from_directory(STATIC, 'index.html')

@app.get('/editor')
def editor(): return send_from_directory(STATIC, 'editor.html')

@app.get('/api/city')
def city_get(): return jsonify(load())

@app.post('/api/city')
def city_post():
    need_key()
    body = request.get_json(force=True, silent=True) or {}
    with LOCK:
        d = load()
        for k in ('roads', 'pois', 'signs'):
            if k in body: d[k] = body[k]
        for k in ('facades', 'cars'):          # names/flags only; files come from the upload routes
            if k in body:
                byid = {x['id']: x for x in body[k] if 'id' in x}
                d[k] = [dict(x, **{kk: vv for kk, vv in byid.get(x['id'], {}).items() if kk in ('n', 'auto', 'cam', 'flip')}) for x in d[k] if x['id'] in byid]
        save(d)
    return jsonify(ok=True)

@app.get('/api/check')
def check():
    return jsonify(ok=(not KEY) or request.headers.get('X-Key', '') == KEY, locked=bool(KEY))

@app.post('/api/facade')
def facade():
    need_key()
    fid = uuid.uuid4().hex[:8]
    for part in ('u', 'g'):
        f = request.files.get(part)
        if not f: abort(400)
        Image.open(f.stream).convert('RGB').resize((512, 256), Image.LANCZOS).save(os.path.join(DATA, 'fac', f'{fid}_{part}.webp'), quality=84)
    with LOCK:
        d = load(); d['facades'].append({'id': fid, 'n': request.form.get('n', 'واجهة')}); save(d)
    return jsonify(id=fid)

@app.post('/api/car')
def car():
    need_key()
    z = request.files.get('zip')
    if not z: abort(400)
    tmp = tempfile.mkdtemp()
    try:
        zipfile.ZipFile(io.BytesIO(z.read())).extractall(tmp)
        obj = tex = None
        for root, _, files in os.walk(tmp):
            for fn in files:
                p = os.path.join(root, fn); lo = fn.lower()
                if lo.endswith('.obj'): obj = p
                elif lo.endswith(('.png', '.jpg', '.jpeg')) and not tex: tex = p
        if not obj or not tex: return jsonify(error='الملف خاصو يكون فيه obj وصباغة png'), 400
        cid = uuid.uuid4().hex[:8]
        length = float(request.form.get('len', '4.6') or 4.6)
        flip = request.form.get('flip') == '1'
        dims, spin = carconv.convert(obj, tex, os.path.join(DATA, 'cars', cid + '.json'), os.path.join(DATA, 'cars', cid + '.jpg'), length, flip)
        meta = {'id': cid, 'n': request.form.get('n', 'طوموبيل'), 'auto': request.form.get('auto') == '1', 'cam': request.form.get('cam') == '1', 'dims': dims, 'spin': spin}
        with LOCK:
            d = load(); d['cars'].append(meta); save(d)
        return jsonify(meta)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

@app.get('/files/<path:p>')
def files(p): return send_from_directory(DATA, p, max_age=3600)

@app.get('/<path:p>')
def static_files(p): return send_from_directory(STATIC, p, max_age=600)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', 8080)))
