import hashlib, threading, tempfile
import base64, http.server, json, mimetypes, os, re, sys, urllib.parse
from datetime import datetime, timezone
from pathlib import Path

APP_ROOT = Path(__file__).resolve().parent
CONFIG_FILE = APP_ROOT / 'container-config.json'
DEFAULT_BASE = Path.home() / 'Workdesk_Backups'

MODULE_SLOTS = [
 ('workspace', '01_Workspace'),
 ('work', '02_Work_Management'),
 ('brain', '03_Second_Brain'),
 ('growth', '04_Personal_Development'),
 ('system', '05_System_Snapshots'),
]

def get_base_path() -> Path:
 if CONFIG_FILE.exists():
  try:
   cfg = json.loads(CONFIG_FILE.read_text('utf-8'))
   if cfg.get('basePath'):
    return Path(cfg['basePath'])
  except Exception:
   pass
 return Path(DEFAULT_BASE)

def safe_join(root: Path, rel: str) -> Path:
 target = (root / rel).resolve()
 root_resolved = root.resolve()
 if target != root_resolved and not target.is_relative_to(root_resolved):
  raise ValueError('Invalid relative path')
 return target


sync_lock = threading.RLock()
SNAP = '05_System_Snapshots/restore_snapshot.json'
MANIFEST = '05_System_Snapshots/sync_state.json'

def leaf(name):
 if not isinstance(name,str) or not name or name.endswith((' ','.')) or re.search(r'[\\/:*?"<>|\x00-\x1f]',name) or re.match(r'^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])([.]|$)',name,re.I):
  raise ValueError('Invalid file or folder name')
 return name

def project_dir(base,name):
 path=safe_join(base,leaf(name))
 if path.parent!=base.resolve() or path.name!=name:
  raise ValueError('Invalid project folder')
 return path

def managed_path(root,rel):
 parts=rel.split('/')
 if rel!='_CONTAINER_MAP.txt' and (len(parts)<2 or parts[0] not in dict(MODULE_SLOTS).values()):
  raise ValueError('Unknown module')
 for item in parts: leaf(item)
 path=safe_join(root,rel)
 if path!=root.resolve()/rel: raise ValueError('Linked folder not supported')
 return path

def atomic_write(path,data):
 path.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as tmp:
  tmp.write(data)
 try: os.replace(tmp.name,path)
 finally: Path(tmp.name).unlink(missing_ok=True)

def write_project(base,body):
 with sync_lock:
  if str(base)!=body.get('basePath'): raise ValueError('Base folder changed. Reconnect.')
  root=project_dir(base,body['projectFolder'])
  marker=managed_path(root,MANIFEST)
  state=json.loads(marker.read_text('utf8')) if marker.exists() else {}
  if state.get('token','')!=body.get('expected') or not body.get('token'):
   raise ValueError('Another copy changed this project. Open it as a new copy first.')
  hashes=state.get('hashes',{})
  pending={}
  for item in body['files']:
   rel=item['path']
   path=managed_path(root,rel)
   if path in pending or path==marker: raise ValueError('Duplicate record')
   raw=base64.b64decode(item['base64'],validate=True) if 'base64' in item else (item['text'] if 'text' in item else json.dumps(item['json'],ensure_ascii=False,indent=2)).encode('utf8')
   digest=hashlib.sha256(raw).hexdigest()
   if path.exists():
    actual=hashlib.sha256(path.read_bytes()).hexdigest()
    if actual!=hashes.get(rel) and actual!=digest: raise ValueError('Existing or modified file: '+rel+'. Choose a new folder.')
    if actual==digest:
     hashes[rel]=digest
     continue
   elif rel in hashes: raise ValueError('Missing file: '+rel+'. Check cloud sync.')
   hashes[rel]=digest
   pending[path]=raw
  if not body['files'] or body['files'][-1]['path']!=SNAP: raise ValueError('Missing final snapshot')
  for path,raw in pending.items():
   atomic_write(path,raw)
   if hashlib.sha256(path.read_bytes()).digest()!=hashlib.sha256(raw).digest(): raise ValueError('Write verification failed: '+path.name)
  atomic_write(marker,json.dumps(dict(token=body['token'],hashes=hashes,active=[i['path'] for i in body['files']])).encode())
  return dict(ok=True,inventory=scan_project_inventory(root),projectFolder=root.name,basePath=str(base))

def scan_project_inventory(proj_dir: Path) -> dict:
 inv = {}
 for slot, dname in MODULE_SLOTS:
  sub = proj_dir / dname
  items = []
  if sub.is_dir():
   for f in sorted(sub.rglob('*')):
    if f.is_file():
     st = f.stat()
     items.append({
      'name': f.relative_to(sub).as_posix(),
      'bytes': st.st_size,
      'modified': int(st.st_mtime * 1000),
     })
  inv[slot] = items
 return inv

def reconstruct_project(proj_dir: Path) -> dict | None:
 if (proj_dir/MANIFEST).is_file():
  data=json.loads(managed_path(proj_dir,SNAP).read_text('utf8'))
  data['folderName']=proj_dir.name
  return data
 sys_dir = proj_dir / '05_System_Snapshots'
 meta_path = sys_dir / 'project_meta.json'
 snap_path = sys_dir / 'restore_snapshot.json'
 ws_dir = proj_dir / '01_Workspace'
 work_dir = proj_dir / '02_Work_Management'
 if not meta_path.is_file() or not ws_dir.is_dir() or not work_dir.is_dir():
  if snap_path.is_file():
   return json.loads(snap_path.read_text('utf-8'))
  return None

 meta_file = json.loads(meta_path.read_text('utf-8'))
 inbox_obj = json.loads((ws_dir / 'inbox.json').read_text('utf-8')) if (ws_dir / 'inbox.json').is_file() else {'items': []}
 weeks_obj = json.loads((ws_dir / 'weekly_reviews.json').read_text('utf-8')) if (ws_dir / 'weekly_reviews.json').is_file() else {'weeks': {}}

 # Tasks
 tasks_dir = work_dir / 'tasks'
 att_dir = tasks_dir / 'attachments'
 idx_path = tasks_dir / '_task_index.json'
 task_idx = json.loads(idx_path.read_text('utf-8')) if idx_path.is_file() else {'totalSlots': 0, 'slots': []}
 cards = [None] * int(task_idx.get('totalSlots', 0))
 for slot in task_idx.get('slots', []):
  if not slot:
   continue
  cfile = tasks_dir / leaf(slot['file'])
  if not cfile.is_file():
   continue
  rec = json.loads(cfile.read_text('utf-8'))
  files = []
  for af in rec.get('attachmentFiles', []):
   ap = att_dir / leaf(af['diskName'])
   if ap.is_file():
    raw = ap.read_bytes()
    mime = af.get('mime') or mimetypes.guess_type(af['originalName'])[0] or 'application/octet-stream'
    files.append({
     'name': af['originalName'],
     'size': len(raw),
     'data': f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}",
    })
  for drop_k in ('id', 'index', 'attachmentFiles'):
   rec.pop(drop_k, None)
  rec['files'] = files
  cards[int(slot['index'])] = rec

 # Coordination
 coord_dir = work_dir / 'coordination'
 entries = []
 for sub_name in ('issues', 'meetings', 'rfi_decisions'):
  sdir = coord_dir / sub_name
  if sdir.is_dir():
   for fp in sorted(sdir.glob('*.json')):
    entries.append(json.loads(fp.read_text('utf-8')))
 entries.sort(key=lambda r: r.get('id', ''))
 docs_obj = json.loads((coord_dir / 'source_register.json').read_text('utf-8')) if (coord_dir / 'source_register.json').is_file() else {'docs': []}
 snap_docs = []
 if snap_path.is_file():
  try:
   snap_docs = json.loads(snap_path.read_text('utf-8')).get('details', {}).get('coordination', {}).get('docs', [])
  except Exception:
   pass
 docs = []
 for k, d in enumerate(docs_obj.get('docs', [])):
  if k < len(snap_docs) and snap_docs[k].get('file'):
   d['file'] = snap_docs[k]['file']
  else:
   d.pop('file', None)
  docs.append(d)
 check_obj = json.loads((coord_dir / 'checklists.json').read_text('utf-8')) if (coord_dir / 'checklists.json').is_file() else {'panels': {}}

 # Second Brain
 brain_dir = proj_dir / '03_Second_Brain'
 notes_dir = brain_dir / 'notes'
 n_att_dir = notes_dir / 'attachments'
 notebook = []
 if notes_dir.is_dir():
  for fp in sorted(notes_dir.glob('*.json')):
   n = json.loads(fp.read_text('utf-8'))
   nfiles = []
   for af in n.get('attachmentFiles', []):
    ap = n_att_dir / leaf(af['diskName'])
    if ap.is_file():
     raw = ap.read_bytes()
     mime = af.get('mime') or mimetypes.guess_type(af['originalName'])[0] or 'application/octet-stream'
     nfiles.append({
      'name': af['originalName'],
      'size': len(raw),
      'data': f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}",
     })
   n.pop('attachmentFiles', None)
   n['files'] = nfiles
   notebook.append(n)
 notebook.sort(key=lambda r: r.get('id', ''))
 brain_panels = json.loads((brain_dir / 'lessons_library.json').read_text('utf-8')).get('panels', {}) if (brain_dir / 'lessons_library.json').is_file() else {}

 # Personal Development
 growth_dir = proj_dir / '04_Personal_Development'
 growth_obj = json.loads((growth_dir / 'goals_habits.json').read_text('utf-8')) if (growth_dir / 'goals_habits.json').is_file() else {'items': [], 'panels': {}}
 contacts_obj = json.loads((growth_dir / 'contacts.json').read_text('utf-8')) if (growth_dir / 'contacts.json').is_file() else {'contacts': [], 'crm': None}

 details = {
  **check_obj.get('panels', {}),
  **brain_panels,
  **growth_obj.get('panels', {}),
  'inboxMeta': inbox_obj.get('metadata',[]),
  'weeks': weeks_obj.get('weeks', {}),
  'notebook': notebook,
  'growth': growth_obj.get('items', []),
  'contacts': contacts_obj.get('contacts', []),
  'coordination': {'entries': entries, 'docs': docs},
  'drive': meta_file.get('drive', {}),
 }
 if contacts_obj.get('crm'):
  details['CRM'] = contacts_obj['crm']

 return {
  'folderName': proj_dir.name,
  'format': 'architect-os',
  'version': 1,
  'project': meta_file['project'],
  'inbox': inbox_obj.get('items', []),
  'cards': cards,
  'details': details,
 }

class WorkdeskHandler(http.server.SimpleHTTPRequestHandler):
 def __init__(self, *args, **kwargs):
  super().__init__(*args, directory=str(APP_ROOT), **kwargs)

 def send_json(self, payload: dict, status: int = 200):
  raw = json.dumps(payload, ensure_ascii=False).encode('utf-8')
  self.send_response(status)
  self.send_header('Content-Type', 'application/json; charset=utf-8')
  self.send_header('Cache-Control', 'no-store')
  self.send_header('Content-Length', str(len(raw)))
  self.end_headers()
  self.wfile.write(raw)

 def check_same_origin(self) -> bool:
  origin = self.headers.get('Origin', '')
  host=self.headers.get('Host','')
  if host not in (f'localhost:{self.server.server_port}',f'127.0.0.1:{self.server.server_port}') or (self.command=='POST' and (origin!='http://'+host or self.headers.get_content_type()!='application/json')) or (origin and origin!='http://'+host):
   self.send_json({'ok': False, 'error': 'Forbidden origin'}, 403)
   return False
  return True

 def do_GET(self):
  if not self.check_same_origin():return
  parsed = urllib.parse.urlparse(self.path)
  if parsed.path == '/api/container/status':
   base = get_base_path()
   qs = urllib.parse.parse_qs(parsed.query)
   proj_name = (qs.get('project') or [''])[0]
   projects = []
   inv = {}
   exists = base.is_dir()
   if exists:
    projects = sorted([d.name for d in base.iterdir() if d.is_dir() and not d.name.startswith('.')])
    if proj_name:
     try:
      pdir = project_dir(base, proj_name)
      if pdir.is_dir():
       inv = scan_project_inventory(pdir)
     except Exception:
      pass
   return self.send_json({'ok': True, 'bridgeVersion': 2, 'exists': exists, 'basePath': str(base), 'projects': projects, 'inventory': inv})

  if parsed.path == '/api/container/load-all':
   base = get_base_path()
   items = []
   if base.is_dir():
    for d in sorted(base.iterdir()):
     if d.is_dir() and not d.name.startswith('.'):
      try:
       loaded = reconstruct_project(project_dir(base,d.name))
       if loaded:
        items.append(loaded)
      except Exception as e:
       pass
   return self.send_json({'ok': True, 'basePath': str(base), 'items': items})

  if parsed.path == '/api/container/verify':
   try:
    root=project_dir(get_base_path(),urllib.parse.parse_qs(parsed.query)['project'][0])
    with sync_lock:
     state=json.loads(managed_path(root,MANIFEST).read_text('utf8'))
     result={}
     for rel in state.get('active',state['hashes']):
      f=managed_path(root,rel)
      result[rel]=hashlib.sha256(f.read_bytes()).hexdigest() if f.is_file() else None
     return self.send_json(dict(ok=True,token=state['token'],hashes=state['hashes'],actual=result))
   except Exception as e:
    return self.send_json({'ok':False,'error':str(e)},400)

  if parsed.path == '/api/container/load':
   base = get_base_path()
   qs = urllib.parse.parse_qs(parsed.query)
   proj_name = (qs.get('project') or [''])[0]
   try:
    pdir = project_dir(base, proj_name)
    loaded = reconstruct_project(pdir)
    if not loaded:
     return self.send_json({'ok': False, 'error': 'Not a valid container project'}, 404)
    return self.send_json({'ok': True, 'data': loaded})
   except Exception as e:
    return self.send_json({'ok': False, 'error': str(e)}, 400)

  if parsed.path not in ('/','/vendor/dist/exceljs.min.js') and not re.fullmatch(r'/(?:index[.]html|app/[\w-]+[.](?:js|css|svg)|examples/[\w-]+[.]html)',parsed.path):
   return self.send_error(404)
  return super().do_GET()

 def do_POST(self):
  if not self.check_same_origin():
   return
  parsed = urllib.parse.urlparse(self.path)
  length = int(self.headers.get('Content-Length') or 0)
  try:
   body = json.loads(self.rfile.read(length).decode('utf-8')) if length else {}
   if not isinstance(body,dict): raise ValueError()
  except ValueError:
   return self.send_json({'ok':False,'error':'Invalid request'},400)

  if parsed.path == '/api/container/config':
   new_path = Path(str(body.get('basePath', '')).strip())
   if not new_path.is_absolute():
    return self.send_json({'ok': False, 'error': 'Enter an absolute folder path.'}, 400)
   try:
    new_path.mkdir(parents=True, exist_ok=True)
    atomic_write(CONFIG_FILE,json.dumps({'basePath': str(new_path)}, indent=2).encode('utf-8'))
   except OSError as e:
    return self.send_json({'ok':False,'error':str(e)},400)
   return self.send_json({'ok': True, 'basePath': str(new_path)})

  if parsed.path == '/api/container/sync':
   try: return self.send_json(write_project(get_base_path(),body))
   except Exception as exc: return self.send_json({'ok':False,'error':str(exc)},409)

  self.send_json({'ok': False, 'error': 'Not found'}, 404)

 def log_message(self, *args):
  pass

if __name__ == '__main__':
 port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
 srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), WorkdeskHandler)
 print(f'Workdesk server listening on http://127.0.0.1:{port} -> Base Container: {get_base_path()}', flush=True)
 srv.serve_forever()
