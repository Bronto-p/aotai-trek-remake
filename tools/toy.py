"""Build and verify the allowlisted contents of a static Bilibili Toy archive."""
import json
import re
from html.parser import HTMLParser
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
destination = root / 'release' / 'aotai-trek-remake-toy.zip'
extensions = set('html css js json wasm png jpg jpeg svg webp avif ico woff woff2 ttf otf mp3 wav m4a ogg mp4 webm glb hdr bin'.split())
files = sorted(p for p in dist.rglob('*') if p.is_file())
if not files or not (dist/'index.html').is_file():
    raise SystemExit('Missing dist/index.html')
if len(files) > 2000:
    raise SystemExit('Too many files for release')
for p in files:
    if p.is_symlink() or p.suffix.lower()[1:] not in extensions or any(i.startswith('.') for i in p.relative_to(dist).parts):
        raise SystemExit('Unsupported or hidden asset: ' + str(p))
    if p.suffix in {'.js','.html','.css'}:
        body=p.read_text()
        if re.search(r'localhost|127\.0\.0\.1|\bws://|\.ktx2\b|sourceMappingURL',body,re.I):
            raise SystemExit('Development reference inside '+p.name)
index=(dist/'index.html').read_text()
sdk='//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js'
if index.count(sdk) != 1 or f'<script src="{sdk}" async></script>' not in index:
    raise SystemExit('Toy SDK must be included exactly once and asynchronously')
class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.initial=set()
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        path=attrs.get('src') or attrs.get('href')
        if not path or (tag=='script' and path==sdk):
            return
        if tag=='img' and path.startswith('data:image/webp;base64,'):
            self.initial.add(attrs['data-initial'])
            return
        if not path.startswith('./') or not (dist/path).is_file():
            raise SystemExit('Non-relative or missing resource: '+path[:100])
page=Assets()
page.feed(index)
if page.initial!={'title','alpine','branches','textures','sky'}:
    raise SystemExit('Incomplete first-frame bundle')
for name in page.initial-{'title'}:
    if not (dist/'world'/(name+'.webp')).is_file():
        raise SystemExit('Missing full-resolution texture: '+name)
destination.parent.mkdir(exist_ok=True)
temporary=destination.with_suffix('.part')
with ZipFile(temporary,'w') as archive:
    for p in files:
        info=ZipInfo(p.relative_to(dist).as_posix(),(2026,1,1,0,0,0))
        info.external_attr=0o100644<<16
        archive.writestr(info,p.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=9)
with ZipFile(temporary) as archive:
    if archive.testzip() or 'index.html' not in archive.namelist():
        raise SystemExit('Could not verify the archive')
    for name in archive.namelist():
        if archive.read(name)!=(dist/name).read_bytes():
            raise SystemExit('Read back mismatch: '+name)
size=temporary.stat().st_size
raw=sum(p.stat().st_size for p in files)
if max(size,raw)>=50_000_000:
    raise SystemExit('Package exceeds the 50 MB budget')
temporary.replace(destination)
summary=dict(archive=destination.name,sha256=sha256(destination.read_bytes()).hexdigest(),bytes=size,unpacked=raw,files=len(files))
print(json.dumps(summary,indent=2))
