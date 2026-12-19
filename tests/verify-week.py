import http.server,threading,tempfile,subprocess,re,time,sys
from pathlib import Path
class Handler(http.server.BaseHTTPRequestHandler):
 def do_GET(self):
  n=self.path[1:].split('?')[0]
  if n=='wait':
   time.sleep(1.25);self.send_response(204);self.end_headers();return
  if n=='test':data=Path('index.html').read_text('utf-8-sig').replace('</html>','<script src="tests/week-test.js"></script><img src="/wait"></html>').encode();mime='text/html'
  elif n in [p.as_posix() for p in Path('app').glob('*')]+['vendor/dist/exceljs.min.js','tests/week-test.js']:
   data=Path(n).read_bytes();mime='text/css' if n.endswith('css') else 'text/javascript'
  else:self.send_error(404);return
  if n=='test':data=data.replace(b'<meta charset="utf-8">',b'''<meta charset="utf-8"><script>
const Clock=Date, mockTime=Clock.parse("2026-12-"+new URLSearchParams(location.search).get("test")+"T12:00:00+07:00")
window.Date=class extends Clock{constructor(...args){super(...(args.length?args:[mockTime]))}static now(){return mockTime}}
</script>''',1)
  self.send_response(200);self.send_header('Content-Type',mime+'; charset=utf-8');self.end_headers();self.wfile.write(data)
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
temp=tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
profile=temp.name
failed=False
days=[]
for n in range(14,21):
 args=['--screenshot='+str(Path('docs/screenshots').resolve()/(n+'.png'))] if n in ('overview','analytics') else []
 url=f'http://127.0.0.1:{srv.server_port}/test?test={n}'+('&demo=overview' if args else '')
 data=subprocess.run([r'C:\Program Files\Google\Chrome\Application\chrome.exe','--headless','--no-first-run','--disable-gpu','--user-data-dir='+profile,'--window-size=1440,1100',*args,'--dump-dom',url],capture_output=True,timeout=20)
 html=data.stdout.decode('utf8')
 failed |= '<title>PASS</title>' not in html
 print(n,re.findall('<title>(.*?)</title>',html,re.S)[:1],flush=True)
 if failed:break
 days.append(re.search(r'<script id="snapshot" type="application/json">(.*?)</script>',html,re.S)[1])
 print(re.search(r'<pre id="metrics">(.*?)</pre>',html,re.S)[1])
srv.shutdown()
if not failed:
 Path('examples/week/week-sample-v2.json').write_text(days[-1],'utf8')
 Path('examples/week/week-review-v2.html').write_text(Path('tests/fixtures/week-template-v2.html').read_text('utf-8-sig').replace('/*DATA*/','['+','.join(days)+']'),'utf8')
sys.exit(int(failed))


