"""Renders svg/*.svg to ../img/*.png at 2x with headless Edge."""
import glob, os, re, subprocess

here = os.path.dirname(os.path.abspath(__file__))
img = os.path.join(here, '..', 'img')
os.makedirs(img, exist_ok=True)
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
for f in sorted(glob.glob(os.path.join(here, 'svg', '*.svg'))):
    w, h = re.search(r'width="(\d+)" height="(\d+)"', open(f, encoding='utf-8').read(400)).groups()
    out = os.path.abspath(os.path.join(img, os.path.basename(f)[:-4] + '.png'))
    url = 'file:///' + f.replace(os.sep, '/')
    subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2',
                    f'--window-size={w},{h}', f'--screenshot={out}', url], capture_output=True, timeout=60)
    print(os.path.basename(out), w, h, os.path.getsize(out))
