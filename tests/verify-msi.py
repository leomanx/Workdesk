from pathlib import Path
import tempfile,subprocess,zipfile
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
 root=Path(d)
 r=subprocess.run(['msiexec.exe','/a',str(Path('releases/0.28/Workdesk-0.28-Setup.msi').resolve()),'/qn','TARGETDIR='+str(root/'out'),'/L*v',str(root/'msi.log')],timeout=45)
 print('result',r.returncode)
 print([str(f.relative_to(root)) for f in root.rglob('index.html')])
 if r.returncode:
  s=(root/'msi.log').read_text('mbcs',errors='ignore')
  print([l[:160] for l in s.splitlines() if 'error ' in l.lower()][-8:])
  raise RuntimeError("MSI extraction failed")
 else:
  with zipfile.ZipFile('releases/0.28/Workdesk-0.28-Pilot.zip') as z:
   for name in z.namelist():assert (root/'out'/name).read_bytes()==z.read(name),name
  print(len(z.namelist()),'files verified')
