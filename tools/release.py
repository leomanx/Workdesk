"""Package only explicitly reviewed repository files."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
dest = root / 'releases/0.28'
base = 'Workdesk-0.28-'
pilot, setup, source = [dest / (base + suffix) for suffix in ('Pilot.zip', 'Setup.msi', 'Source.zip')]
files = (root / 'tools/source-files.txt').read_text('utf-8-sig').splitlines()
for name in files:
    path = (root / name).resolve(strict=True)
    if path.relative_to(root).as_posix() != name or path.name == 'container-config.json' or name.startswith(('local/', 'releases/', '.git/')):
        raise ValueError(name)
with ZipFile(source, 'w', ZIP_DEFLATED) as z:
    for name in files:
        z.write(root / name, 'Workdesk/' + name)
with ZipFile(source) as z:
    assert not z.testzip() and len(z.namelist()) == len(set(files))
sums = [sha256(p.read_bytes()).hexdigest() + '  ' + p.name for p in (pilot, setup, source)]
(dest / 'SHA256SUMS.txt').write_text('\n'.join(sums) + '\n', 'ascii')
print(len(files), 'source files verified')
