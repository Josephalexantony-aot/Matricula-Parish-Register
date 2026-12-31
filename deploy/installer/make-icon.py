"""
Makes every icon from the CDMS logo (deploy/installer/cdms-logo.png, transparent background) and writes:
  deploy/installer/CDMS.ico        - installer, shortcuts, Apps list and the program file (16-256 px)
  deploy/installer/wizard-small.bmp, wizard-large.bmp - the logo on the installer's pages
  web/public/favicon.ico            - browser tab
  web/public/icon-192.png           - larger browser/app icon
  web/public/cdms-logo.png          - the logo shown on the dashboard, sign-in screen and sidebar
Needs Pillow (pip install pillow).  Run:  python -I deploy/installer/make-icon.py
"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
PUBLIC = os.path.join(ROOT, 'web', 'public')

logo = Image.open(os.path.join(HERE, 'cdms-logo.png')).convert('RGBA')
w, h = logo.size
s = max(w, h)
square = Image.new('RGBA', (s, s), (0, 0, 0, 0))
square.paste(logo, ((s - w) // 2, (s - h) // 2), logo)
icon = square.resize((256, 256), Image.LANCZOS)

icon.save(os.path.join(HERE, 'CDMS.ico'), sizes=[(n, n) for n in (16, 24, 32, 48, 64, 128, 256)])
icon.save(os.path.join(PUBLIC, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)])
square.resize((192, 192), Image.LANCZOS).save(os.path.join(PUBLIC, 'icon-192.png'), optimize=True)
web = logo.copy()
web.thumbnail((420, 420), Image.LANCZOS)
web.save(os.path.join(PUBLIC, 'cdms-logo.png'), optimize=True)
print('Icons written.')

# Installer pages (Inno Setup, modern style): a small logo in the top corner of every page (55x55 at 100 %, plus larger
# copies for high-DPI screens), and a tall panel with the logo on the welcome / finish pages (164x314 at 100 %).
def on_background(img, size, bg):
    canvas = Image.new('RGB', size, bg)
    canvas.paste(img, ((size[0] - img.width) // 2, (size[1] - img.height) // 2), img)
    return canvas

for scale, suffix in ((1, ''), (2, '-2x')):
    n = 55 * scale
    small = square.resize((n - 4 * scale, n - 4 * scale), Image.LANCZOS)
    on_background(small, (n, n), (255, 255, 255)).save(os.path.join(HERE, f'wizard-small{suffix}.bmp'))

    w, h = 164 * scale, 314 * scale
    panel = Image.new('RGB', (w, h))
    top, bottom = (255, 255, 255), (219, 232, 250)          # white to a soft blue, like the app's sky theme
    for y in range(h):
        t = y / (h - 1)
        panel.paste(tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)), (0, y, w, y + 1))
    big = square.resize((int(w * 0.82), int(w * 0.82)), Image.LANCZOS)
    panel.paste(big, ((w - big.width) // 2, int(h * 0.30) - big.height // 2), big)
    panel.save(os.path.join(HERE, f'wizard-large{suffix}.bmp'))
print('Installer images written.')
