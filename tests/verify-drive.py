import sys
sys.path.insert(0,'.')
import server,sys,tempfile,threading,subprocess,time,re,json
from pathlib import Path
real='--check-existing' in sys.argv
files='--files' in sys.argv
class Test(server.WorkdeskHandler):
 def do_POST(self):
  if real or self.path!='/api/container/sync':return self.send_error(403)
  super().do_POST()
 def do_GET(self):
  if self.path.startswith('/test?'):
   data=Path('index.html').read_text('utf8').replace('</html>','<script src="pilot-test.js"></script><img src="/wait"></html>').encode()
   self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(data);return
  if self.path=='/pilot-test.js':
   self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers();self.wfile.write(Path('tests/pilot-test.js').read_bytes());return
  if self.path=='/wait':
   time.sleep(3);self.send_response(204);self.end_headers();return
  super().do_GET()
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
 base=Path(temp)/'root'
 if not real:server.get_base_path=lambda:base
 srv=server.http.server.ThreadingHTTPServer(('127.0.0.1',0),Test)
 threading.Thread(target=srv.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{srv.server_port}/test?test='+('onedrive' if real else 'bridgeFiles' if files else 'bridge')
 chrome=r'C:\Program Files\Google\Chrome\Application\chrome.exe'
 result=subprocess.run([chrome,'--headless','--disable-gpu','--disable-background-networking','--no-first-run','--user-data-dir='+temp+'/profile','--dump-dom',url],capture_output=True,timeout=30)
 srv.shutdown()
 title=re.search('data-result="(.*?)"',result.stdout.decode('utf8'),re.S)[1]
 print(title[:150])
 assert title=='PASS'
 if files and not real:
  task=json.loads((base/'FILE-01_File_test/02_Work_Management/tasks/T-01.json').read_text('utf8'))
  assert task['steps'][0]['done'] and len(task['steps'])==2 and len(task['attachmentFiles'])==5
 elif not real:
  root=base/'QA-01_Test'
  token=json.loads((root/server.MANIFEST).read_text())['token']
  manual=root/'01_Workspace/manual.txt'
  manual.write_text('user file')
  inbox=root/'01_Workspace/inbox.json'
  inbox.write_text('external edit')
  for expected in ('stale',token):
   try:server.write_project(base,dict(expected=expected,basePath=str(base),token='x',projectFolder=root.name,files=[dict(path='01_Workspace/inbox.json',text='overwrite'),dict(path=server.SNAP,json={})]))
   except ValueError:pass
   else:raise AssertionError('expected conflict')
  assert manual.read_text()=='user file' and inbox.read_text()=='external edit'
  print('Conflict checks passed')
