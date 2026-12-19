from pathlib import Path
import re,zipfile,tempfile,subprocess
target=Path('releases/0.28/Workdesk-0.28-Pilot.zip')
target.parent.mkdir(parents=True,exist_ok=True)
files=['index.html','examples/three-projects.html','START-HERE.txt','vendor/LICENSE']
files+=re.findall(r'(?:href|src)="([\w./-]+\.(?:svg|js|css))"',Path('index.html').read_text('utf8'))
with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as z:
 for f in dict.fromkeys(files):
  assert not Path(f).is_absolute() and '..' not in Path(f).parts and 'test' not in f
  data=Path(f).read_bytes()
  if f=='index.html':data=data.replace(b'href="app/',b'href="').replace(b'src="app/',b'src="')
  if f.startswith('examples/'):data=data.replace(b'../index.html',b'index.html')
  z.writestr('Workdesk/'+f.removeprefix('app/').removeprefix('examples/'),data)
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
 with zipfile.ZipFile(target) as z:
  assert not z.testzip()
  print(len(z.namelist()),target.stat().st_size)
  z.extractall(tmp)
 root=Path(tmp)/'Workdesk'
 from playwright.sync_api import sync_playwright
 with sync_playwright() as engine:
  browser=engine.chromium.launch(channel="chrome",headless=True)
  page=browser.new_page()
  errors=[]
  page.on('pageerror',lambda err:errors.append(str(err)))
  page.on('requestfailed',lambda r:errors.append(r.url))
  page.set_default_timeout(5000)
  page.goto((root/'index.html').as_uri())
  page.locator('#view .hero').wait_for()
  assert 'MY-01' in page.locator('#view').inner_text()
  assert page.locator('#nav > footer:last-child a').inner_text()=='teerapatch@outlook.com'
  page.locator('nav button, #nav button').filter(has_text='Inbox').first.click()
  page.locator('[name=note]').fill('QA private')
  page.get_by_text('Add to Inbox',exact=True).click()
  print(page.locator('#storage').inner_text(), page.locator('#view').inner_text()[:150],errors,flush=True)
  page.locator('#storage').filter(has_text='Saved locally').wait_for()
  page.reload()
  page.locator('#view .hero').wait_for()
  page.locator('#nav button').filter(has_text='Inbox').first.click()
  page.get_by_text('QA private',exact=False).first.wait_for()
  print('local inbox reload PASS')
  page.goto((root/'three-projects.html').as_uri())
  page.wait_for_url('**/index.html?demo=portfolio')
  page.locator('#view .hero').wait_for()
  assert 'DC-001' in page.locator('#view').inner_text()
  page.locator('#nav button').filter(has_text='Inbox').first.click()
  assert 'QA private' not in page.locator('#view').inner_text()
  print('demo isolation PASS',errors)
  assert not errors
  browser.close()
