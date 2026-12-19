import tempfile,subprocess,uuid,zipfile,os
from pathlib import Path
import win32com.client as com
from playwright.sync_api import sync_playwright
from PIL import Image
home=Path.cwd()
temp=tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
root=Path(temp.name)
with zipfile.ZipFile('releases/0.28/Workdesk-0.28-Pilot.zip') as archive:archive.extractall(root)
source=root/'Workdesk'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True)
 page=b.new_page(viewport={'width':256,'height':256})
 page.set_content((source/'workdesk-logo.svg').read_text('utf-8-sig').replace('width="64" height="64"','width="256" height="256"'))
 page.locator('svg').first.screenshot(path=str(root/'logo.png'),omit_background=True)
 b.close()
Image.open(root/'logo.png').save(root/'logo.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
files=sorted(f for f in source.rglob('*') if f.is_file())
ddf=['.OPTION EXPLICIT','.Set CabinetNameTemplate=work.cab','.Set DiskDirectoryTemplate=.','.Set CompressionType=MSZIP','.Set Cabinet=on','.Set Compress=on','.Set MaxDiskSize=0']
ddf += [f'"{f.relative_to(root)}" F{n}' for n,f in enumerate(files,1)]
(root/'build.ddf').write_text('\n'.join(ddf)+'\n')
subprocess.run(['makecab','/f','build.ddf'],cwd=root,check=True,stdout=subprocess.PIPE)
i=com.Dispatch('WindowsInstaller.Installer')
msi=root/'Workdesk-0.28-Setup.msi'
db=i.OpenDatabase(str(msi),3)
def invoke(o,k,mode,*args):
 return o._oleobj_.Invoke(o._oleobj_.GetIDsOfNames(k),0,mode,True,*args)
def guid(name):return '{'+str(uuid.uuid5(uuid.NAMESPACE_URL,'workdesk/teerapatch/'+name)).upper()+'}'
def sql(q,r=None):
 v=db.OpenView(q)
 if r is None:v.Execute()
 else:v.Execute(r)
 v.Close()
def table(name,fields,rows,keys=1):
 cols=fields.split()
 types={'s':'CHAR(72)','l':'CHAR(255)','t':'CHAR(0)','i':'SHORT','b':'OBJECT','n':'LONG'}
 names=['`'+col.split(':')[0]+'`' for col in cols]
 defs=[a+' '+types[c.split(':')[1][0]]+('' if c.endswith('?') else ' NOT NULL') for a,c in zip(names,cols)]
 sql('CREATE TABLE `'+name+'` ('+', '.join(defs)+' PRIMARY KEY '+','.join(names[:keys])+')')
 for row in rows:
  assert len(row)==len(cols),(name,row)
  r=i.CreateRecord(len(row))
  for n,x in enumerate(row,1):
   if x is None:continue
   if isinstance(x,Path):r.SetStream(n,str(x))
   else:invoke(r,'IntegerData' if isinstance(x,int) else 'StringData',4,n,x)
  sql('INSERT INTO `'+name+'` ('+','.join(names)+') VALUES ('+','.join('?' for x in row)+')',r)
si=com.Dispatch(invoke(db,'SummaryInformation',2,20))
for k,val in {2:'Installation Database',3:'Workdesk 0.28',4:'teerapatch@outlook.com',7:'Intel;1033',9:'{'+str(uuid.uuid4()).upper()+'}',14:200,15:10,18:'Workdesk'}.items():invoke(si,'Property',4,k,val)
si.Persist()
table('Property','Property:s Value:t',list(dict(ProductCode=guid('0.28.0'),ProductName='Workdesk',Manufacturer='teerapatch@outlook.com',ProductVersion='0.28.0',ProductLanguage='1033',UpgradeCode=guid('upgrade'),ARPPRODUCTICON='app.ico',ARPCONTACT='teerapatch@outlook.com',SecureCustomProperties='OLDWORKDESK',INSTALLLEVEL='1').items()))
table('Directory','Directory:s Directory_Parent:s? DefaultDir:l',[('TARGETDIR',None,'SourceDir'),('LocalAppDataFolder','TARGETDIR','.'),('APP','LocalAppDataFolder','Workdesk'),('VENDOR','APP','vendor'),('DIST','VENDOR','dist'),('DesktopFolder','TARGETDIR','.'),('ProgramMenuFolder','TARGETDIR','.'),('MENU','ProgramMenuFolder','Workdesk')])
table('Feature','Feature:s Feature_Parent:s? Title:s? Description:l? Display:i? Level:i Directory_:s? Attributes:i',[('Main',None,'Workdesk',None,1,1,'APP',0)])
def directory(f):return {'.':'APP','vendor':'VENDOR','vendor/dist':'DIST'}[f.parent.relative_to(source).as_posix()]
table('Component','Component:s ComponentId:s? Directory_:s Attributes:i Condition:t? KeyPath:s?', [('C'+str(n),guid(f.relative_to(source).as_posix()),directory(f),0,None,'F'+str(n)) for n,f in enumerate(files,1)]+[('Links',guid('links'),'MENU',4,None,'Installed')])
table('Registry','Registry:s Root:i Key:l Name:l? Value:t? Component_:s',[('Installed',1,'Software\\Workdesk','InstallPath','[APP]','Links')])
table('FeatureComponents','Feature_:s Component_:s',[('Main','C'+str(n)) for n in range(1,len(files)+1)]+[('Main','Links')],2)
table('File','File:s Component_:s FileName:l FileSize:n Version:s? Language:s? Attributes:i? Sequence:i',[('F'+str(n),'C'+str(n),'W'+str(n)+'.dat|'+f.name,f.stat().st_size,None,None,512,n) for n,f in enumerate(files,1)])
table('Media','DiskId:i LastSequence:i DiskPrompt:s? Cabinet:l? VolumeLabel:s? Source:s?',[ (1,len(files),None,'#work.cab',None,None)])
table('Icon','Name:s Data:b',[('app.ico',root/'logo.ico')])
table('Shortcut','Shortcut:s Directory_:s Name:l Component_:s Target:s Arguments:l? Description:l? Hotkey:i? Icon_:s? IconIndex:i? ShowCmd:i? WkDir:s?',[(key,folder,title,'Links','[APP]'+target,None,'Workdesk',None,'app.ico',0,1,'APP') for key,folder,title,target in [('MainLink','MENU','Workdesk','index.html'),('Desktop','DesktopFolder','Workdesk','index.html'),('Demo','MENU','Demo|Workdesk Demo','three-projects.html'),('Help','MENU','Guide|Workdesk Guide','START-HERE.txt')]])
table('RemoveFile','FileKey:s Component_:s FileName:l? DirProperty:s InstallMode:i',[('Menu','Links',None,'MENU',2)])
table('Upgrade','UpgradeCode:s VersionMin:s VersionMax:s Language:s Attributes:i Remove:l? ActionProperty:s',[(guid('upgrade'),'0.27.0','0.28.0','1033',256,None,'OLDWORKDESK')],5)
seq='CostInitialize FileCost CostFinalize InstallValidate InstallInitialize ProcessComponents UnpublishFeatures RemoveShortcuts RemoveRegistryValues RemoveFiles RemoveFolders CreateFolders InstallFiles CreateShortcuts WriteRegistryValues RegisterUser RegisterProduct PublishFeatures PublishProduct InstallFinalize'.split()
for name,actions in [('InstallExecuteSequence',seq),('InstallUISequence',seq[:3]+['ExecuteAction']),('AdminExecuteSequence',seq[:5]+['InstallAdminPackage','InstallFiles','InstallFinalize']),('AdminUISequence',seq[:3]+['ExecuteAction'])]:
 if name.startswith('Install'):
  actions=['FindRelatedProducts']+actions
  if name=='InstallExecuteSequence':actions.insert(actions.index('InstallInitialize')+1,'RemoveExistingProducts')
 table(name,'Action:s Condition:t? Sequence:i?',[(a,'OLDWORKDESK' if a=='RemoveExistingProducts' else None,j*100) for j,a in enumerate(actions,1)])
r=i.CreateRecord(2)
invoke(r,'StringData',4,1,'work.cab')
r.SetStream(2,str(root/'work.cab'))
sql('INSERT INTO `_Streams` (`Name`,`Data`) VALUES (?,?)',r)
db.Commit()
del si,db
import shutil
shutil.copyfile(msi,home/'releases/0.28'/msi.name)
print(msi.name,msi.stat().st_size)
