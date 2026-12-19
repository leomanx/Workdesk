import subprocess,tempfile,uuid,shutil
from pathlib import Path
import win32com.client as com
def gen():return '{'+str(uuid.uuid4()).upper()+'}'
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
 root=Path(tmp)
 upgrade=gen()
 def clone(version,source,count):
  msi=root/(version+'.msi')
  shutil.copyfile(source,msi)
  installer=com.Dispatch('WindowsInstaller.Installer')
  db=installer.OpenDatabase(str(msi),1)
  def run(sql):
   v=db.OpenView(sql)
   v.Execute()
   v.Close()
  key=gen()
  for prop,value in [('ProductCode',key),('UpgradeCode',upgrade),('ProductName','Workdesk Isolated Test')]:
   run(f"UPDATE `Property` SET `Value`='{value}' WHERE `Property`='{prop}'")
  for n in ['Links']+['C'+str(j) for j in range(1,count+1)]:
   run(f"UPDATE `Component` SET `ComponentId`='{gen()}' WHERE `Component`='{n}'")
  run(f"UPDATE `Registry` SET `Key`='Software\\WorkdeskTest{upgrade}' WHERE `Registry`='Installed'")
  for old,new in [('DesktopFolder','Desk'),('LocalAppDataFolder','Apps'),('ProgramMenuFolder','Shortcuts')]:
   run(f"INSERT INTO `Directory` (`Directory`,`Directory_Parent`,`DefaultDir`) VALUES ('{new}','TARGETDIR','{new}')")
   run(f"UPDATE `Directory` SET `Directory_Parent`='{new}' WHERE `Directory_Parent`='{old}'")
   run(f"UPDATE `Shortcut` SET `Directory_`='{new}' WHERE `Directory_`='{old}'")
  if version=='0.28':
   run("DELETE FROM `Upgrade`")
   run(f"INSERT INTO `Upgrade` (`UpgradeCode`,`VersionMin`,`VersionMax`,`Language`,`Attributes`,`ActionProperty`) VALUES ('{upgrade}','0.27.0','0.28.0','1033',256,'OLDWORKDESK')")
  si=com.Dispatch(db._oleobj_.Invoke(db._oleobj_.GetIDsOfNames('SummaryInformation'),0,2,True,1))
  si._oleobj_.Invoke(si._oleobj_.GetIDsOfNames('Property'),0,4,True,9,gen())
  si.Persist()
  del si
  db.Commit()
  del db
  return msi,key
 import zipfile
 with zipfile.ZipFile('releases/0.28/Workdesk-0.28-Pilot.zip') as z:count=len(z.namelist())
 msi,key=clone('0.28','releases/0.28/Workdesk-0.28-Setup.msi',count)
 old=Path('releases/archive/0.27/Workdesk-0.27-Setup.msi')
 out=root/'test'
 def execute(args):
  result=subprocess.run(['msiexec.exe',*args,'/qn','/norestart','TARGETDIR='+str(out),'/L*v',str(root/'run.log')],timeout=35)
  print(args[0],result.returncode)
  if result.returncode:
   log=(root/'run.log').read_text('mbcs',errors='ignore')
   print([l[:160] for l in log.splitlines() if 'error ' in l.lower()][-8:])
   raise RuntimeError('Installer failed')
 if old.exists():
  prev,oldkey=clone('0.27',old,31)
  execute(['/i',str(prev)])
  assert not list(out.rglob('theme.css'))
 installer=com.Dispatch('WindowsInstaller.Installer')
 def state(k):return installer._oleobj_.Invoke(installer._oleobj_.GetIDsOfNames('ProductState'),0,2,True,k)
 try:
  execute(['/i',str(msi)])
  installer=com.Dispatch('WindowsInstaller.Installer')
  if old.exists():
   assert state(oldkey)==-1,'old product still registered'
   print('Upgrade PASS')
  with zipfile.ZipFile('releases/0.28/Workdesk-0.28-Pilot.zip') as z:
   folder=next(out.rglob('index.html')).parent
   for f in z.namelist():assert (folder/f.split('/',1)[1]).read_bytes()==z.read(f),f
  links=list(out.rglob('*.lnk'))
  print('Links',len(links))
  shell=com.Dispatch('WScript.Shell')
  for f in links:
   dest=Path(shell.CreateShortcut(str(f)).TargetPath)
   print(f.name,dest.name)
   assert dest.is_file() and dest.is_relative_to(out)
  assert len(links)==4
 finally:
  for code in ([key,oldkey] if old.exists() else [key]):
   if state(code)==5:execute(['/x',code])
 assert not list(out.rglob('*.lnk')) and not list(out.rglob('index.html'))
