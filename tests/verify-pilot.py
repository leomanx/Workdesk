import http.server,threading,tempfile,subprocess,re,time,sys
from pathlib import Path
finished=threading.Event()
class Handler(http.server.BaseHTTPRequestHandler):
 def do_GET(self):
  n=self.path[1:].split('?')[0]
  if n=='finished':finished.set();self.send_response(204);self.end_headers();return
  if n=='wait':
   finished.wait(35);self.send_response(204);self.end_headers();return
  if n=='test':data=Path('index.html').read_text('utf-8-sig').replace('</html>','<script src="tests/pilot-test.js"></script><img src="/wait"></html>').encode();mime='text/html'
  elif n in [p.as_posix() for p in Path('app').glob('*')]+['vendor/dist/exceljs.min.js','tests/pilot-test.js']:
   data=Path(n).read_bytes();mime='image/svg+xml' if n.endswith('svg') else 'text/css' if n.endswith('css') else 'text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mime+'; charset=utf-8');self.end_headers();self.wfile.write(data)
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
temp=tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
profile=temp.name
failed=False
for n in sys.argv[1:]:
 finished.clear()
 scenario=n
 if n not in ("reload","preferences","heavyReload"):profile=temp.name+"/"+n
 args=['--screenshot='+str(Path('docs/screenshots').resolve()/(n+'.png'))] if n in ('overview','analytics','appearance','portfolio','day3','review3','board3','list3','gantt3','month3','week3','single3') else []
 url=f'http://127.0.0.1:{srv.server_port}/test?test={n}'+('&demo=overview' if n in ('overview','analytics') else '&demo=portfolio' if n in ('portfolio','day3','review3','board3','list3','gantt3','month3','week3','single3') else '')
 data=subprocess.run([r'C:\Program Files\Google\Chrome\Application\chrome.exe','--headless','--no-first-run','--disable-gpu','--user-data-dir='+profile,'--window-size=1440,1100',*args,'--dump-dom',url],capture_output=True,timeout=45)
 html=data.stdout.decode('utf8')
 if 'data-metrics=' in html:print(re.findall('data-metrics="(.*?)"',html)[:1])
 failed |= 'data-result="PASS"' not in html
 print(n,re.findall('data-result="(.*?)"',html,re.S)[:1],flush=True)
srv.shutdown()
sys.exit(int(failed))
