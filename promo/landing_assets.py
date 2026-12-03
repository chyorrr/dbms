# Builds the homepage device images from the captures in promo/shots (run capture.mjs first).
#   python promo/landing_assets.py
# For every screen it writes two files into webapp/public/landing:
#   <name>.jpg        the page, exactly two viewports tall, so the CSS scroll animation ends on its bottom
#   <name>-chrome.png the fixed UI (sidebar, top bar, bottom tabs) from the viewport capture, transparent elsewhere
import json, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, 'shots')
OUT = os.path.join(HERE, '..', 'webapp', 'public', 'landing')
os.makedirs(OUT, exist_ok=True)
meta = json.load(open(os.path.join(SHOTS, 'meta.json'), encoding='utf-8'))

SCREENS = {'analyze-ig': 1200, 'campaign': 1200, 'crew': 1200, 'discover': 1200,
           'm-analyze-yt': 420, 'm-dashboard': 420, 'm-campaign': 420}

for name, width in SCREENS.items():
    m = meta[name]
    full = Image.open(os.path.join(SHOTS, name + '.png')).convert('RGB')
    view = Image.open(os.path.join(SHOTS, name + '-view.png')).convert('RGBA')
    k = full.width / m['width']                    # device pixels per CSS pixel
    vh = round(m['view'] * k)                      # one viewport, in image pixels
    page = Image.new('RGB', (full.width, vh * 2), full.getpixel((full.width - 2, full.height - 2)))
    page.paste(full.crop((0, 0, full.width, min(full.height, vh * 2))), (0, 0))
    page.resize((width, round(width * page.height / page.width)), Image.LANCZOS).save(
        os.path.join(OUT, name + '.jpg'), quality=80, optimize=True, progressive=True)

    chrome = Image.new('RGBA', view.size, (0, 0, 0, 0))
    for p in m['pins']:
        box = tuple(round(v * k) for v in (p['x'], p['y'], p['x'] + p['w'], p['y'] + p['h']))
        chrome.paste(view.crop(box), box[:2])
    chrome.resize((width, round(width * view.height / view.width)), Image.LANCZOS).save(
        os.path.join(OUT, name + '-chrome.png'), optimize=True)
    print(name, page.size, len(m['pins']), 'pinned')
