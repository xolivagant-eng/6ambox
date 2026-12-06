#!/usr/bin/env python3
"""
6AMBOX food asset pipeline.

Reads `sources.json` (the curated list of source images), and for each entry:
  1. fetches the file's licence metadata from the Wikimedia Commons API,
  2. downloads the image (a 1280 px rendition, cached in .cache/),
  3. optionally crops it (fractions of the image),
  4. for cut-outs, removes the background with rembg (isnet-general-use),
     cleans the alpha edge (no white halo) and trims to the food's silhouette,
  5. resizes without changing proportions and saves WebP (alpha kept),
  6. writes src/data/food-assets.json — the one manifest the whole app uses.

Only licences that allow reuse are accepted: CC0, public domain, CC BY, CC BY-SA.
Usage:  python3 scripts/food-assets/build.py [asset-id ...]
Needs:  pip install "rembg[cpu]" pillow numpy
"""
import json, os, re, sys, time, urllib.parse, urllib.request, zlib
from io import BytesIO

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, '.cache')
OUT_JSON = os.path.join(ROOT, 'src', 'data', 'food-assets.json')
PUBLIC = os.path.join(ROOT, 'public')
UA = {'User-Agent': 'FoodAssetFetcher/0.1 (low-volume personal project)'}
API = 'https://commons.wikimedia.org/w/api.php'
OK_LICENSE = re.compile(r'^(CC0|Public domain|PD|CC BY(-SA)? [0-9.]+)', re.I)
MAX_SIDE = {'cooked': 720, 'raw': 640, 'meal': 1200}


def get(url):
    for _ in range(60):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                body = r.read()
            if 'api.php' in url and not body.lstrip().startswith(b'{'):
                time.sleep(20)
                continue
            return body
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(int(e.headers.get('Retry-After') or 15) + 1)
    raise RuntimeError('rate limited: ' + url)


def strip(html):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', html or '')).strip()


def commons_info(title):
    os.makedirs(CACHE, exist_ok=True)
    cache = os.path.join(CACHE, re.sub(r'[^\w.-]', '_', title) + '.json')
    if os.path.exists(cache):
        return json.load(open(cache))
    q = dict(action='query', titles=title, prop='imageinfo', iiprop='url|extmetadata|size|mime', iiurlwidth=1280, format='json')
    d = json.loads(get(API + '?' + urllib.parse.urlencode(q)))
    page = next(iter(d['query']['pages'].values()))
    ii = page['imageinfo'][0]
    m = ii.get('extmetadata', {})
    info = dict(
        title=title,
        page=ii['descriptionurl'],
        url=(ii.get('thumburl') or ii['url']).split('?')[0],
        license=strip(m.get('LicenseShortName', {}).get('value')),
        licenseUrl=strip(m.get('LicenseUrl', {}).get('value')),
        author=strip(m.get('Artist', {}).get('value')) or 'Unknown',
        attributionRequired=strip(m.get('AttributionRequired', {}).get('value')) == 'true',
    )
    json.dump(info, open(cache, 'w'), indent=1)
    return info


def image_bytes(info):
    cache = os.path.join(CACHE, re.sub(r'[^\w.-]', '_', info['title']) + '.img')
    if not os.path.exists(cache):
        open(cache, 'wb').write(get(info['url']))
    return open(cache, 'rb').read()


_session = None


def cutout(img):
    global _session
    from rembg import new_session, remove
    if _session is None:
        _session = new_session('isnet-general-use')
    out = remove(img, session=_session, post_process_mask=True)
    a = np.asarray(out).astype(np.float32)
    alpha = a[..., 3] / 255.0
    # Defringe: shrink the matte by ~1px and pull edge colours away from the white background.
    al = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    alpha2 = np.asarray(al).astype(np.float32) / 255.0
    edge = (alpha2 > 0.02) & (alpha2 < 0.98)
    rgb = a[..., :3]
    bg = 248.0
    for c in range(3):
        ch = rgb[..., c]
        fixed = (ch - bg * (1 - alpha2)) / np.maximum(alpha2, 0.25)
        ch[edge] = np.clip(fixed[edge], 0, 255)
    a[..., 3] = alpha2 * 255
    res = Image.fromarray(a.astype(np.uint8), 'RGBA')
    bbox = res.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return res.crop(bbox) if bbox else res


def blob_mask(img, seed):
    """Irregular, feathered mound-shaped alpha for food-texture crops (rice, noodles, leaves…)."""
    rnd = np.random.default_rng(seed)
    w, h = img.size
    yy, xx = np.mgrid[0:h, 0:w]
    ang = np.arctan2((yy - h / 2) / (h / 2), (xx - w / 2) / (w / 2))
    rad = np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2))
    edge = 0.86 * np.ones_like(ang)
    for k in range(2, 7):  # wobbly outline
        edge += rnd.uniform(0.015, 0.045) / (k / 2) * np.sin(k * ang + rnd.uniform(0, 6.28))
    alpha = np.clip((edge - rad) / 0.07, 0, 1)
    m = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(max(w, h) / 220))
    out = img.convert('RGBA')
    out.putalpha(m)
    return out


def attribution(info):
    if re.match(r'^(CC0|Public domain|PD)', info['license'], re.I):
        return ''
    return f"“{info['title'].removeprefix('File:').rsplit('.', 1)[0]}” by {info['author']}, {info['license']}, via Wikimedia Commons"


def build(entry):
    info = commons_info(entry['commons'])
    if not OK_LICENSE.match(info['license']):
        raise SystemExit(f"{entry['id']}: licence not allowed: {info['license']}")
    img = Image.open(BytesIO(image_bytes(info))).convert('RGB')
    mods = []
    if entry.get('crop'):
        x, y, w, h = entry['crop']
        W, H = img.size
        img = img.crop((int(x * W), int(y * H), int((x + w) * W), int((y + h) * H)))
        mods.append('cropped')
    if entry.get('levels'):
        from PIL import ImageOps
        img = ImageOps.autocontrast(img, cutoff=1, preserve_tone=True)
        mods.append('levels adjusted')
    transparent = entry['type'] != 'meal' and entry.get('cutout', True) and not entry.get('texture')
    if entry.get('texture'):
        from PIL import ImageOps
        a = np.asarray(img).astype(np.float32)
        if entry.get('whiteBalance'):
            # Neutralise colour casts: map the brightest fifth of pixels to a warm cooked-rice white.
            lum = a.mean(axis=2)
            hi = a[lum >= np.percentile(lum, 80)].mean(axis=0)
            a = np.clip(a * (np.array([246, 241, 230]) / hi), 0, 255)
            mods.append('white-balanced')
        if entry.get('seamless'):
            # Seamless tile without mirror symmetry: a half-offset copy shows only in a narrow border band.
            h, w = a.shape[:2]
            rolled = np.roll(np.roll(a, h // 2, axis=0), w // 2, axis=1)
            yy = np.minimum(np.arange(h), np.arange(h)[::-1]) / (h / 2)
            xx = np.minimum(np.arange(w), np.arange(w)[::-1]) / (w / 2)
            m = np.clip(np.minimum.outer(yy, xx) / 0.3, 0, 1)[..., None]
            m = m * m * (3 - 2 * m)
            a = a * m + rolled * (1 - m)
            mods.append('made into a seamless tile')
        img = ImageOps.autocontrast(Image.fromarray(a.astype(np.uint8)), cutoff=0.3, preserve_tone=True)
        mods.append('cropped to the food surface, levels adjusted')
    elif transparent and entry.get('mask') == 'blob':
        img = blob_mask(img, zlib.crc32(entry['id'].encode()))
        mods.append('food texture masked to a natural edge')
    elif transparent:
        img = cutout(img)
        mods.append('background removed')
    side = entry.get('maxSide', MAX_SIDE[entry['type']])
    if max(img.size) > side:
        f = side / max(img.size)
        img = img.resize((round(img.width * f), round(img.height * f)), Image.LANCZOS)
        mods.append('resized')
    # Average colour of the opaque food pixels — used as a soft underlay for beds (rice, noodles).
    px = np.asarray(img.convert('RGBA')).reshape(-1, 4)
    px = px[px[:, 3] > 200][:, :3] if transparent else px[:, :3]
    tone = '#%02x%02x%02x' % tuple(int(v) for v in (np.median(px, axis=0) if len(px) else (200, 190, 170)))
    folder = {'raw': 'raw', 'cooked': 'cooked', 'meal': 'meals'}[entry['type']]
    rel = f"assets/food/{folder}/{entry['category']}/{entry['id']}.webp"
    path = os.path.join(PUBLIC, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, 'WEBP', quality=84, method=6, lossless=False)
    return {
        'id': entry['id'],
        'name': entry['name'],
        'type': entry['type'],
        'category': entry['category'],
        'foodIds': entry.get('foodIds', []),
        **({'recipeIds': entry['recipeIds']} if entry.get('recipeIds') else {}),
        'path': '/' + rel,
        'width': img.width,
        'height': img.height,
        'format': 'webp',
        'transparent': transparent,
        'tone': tone,
        'status': 'final',
        **({'arrange': entry['arrange']} if entry.get('arrange') else {}),
        'source': {
            'site': 'Wikimedia Commons',
            'title': info['title'],
            'url': info['page'],
            'author': info['author'],
            'license': info['license'],
            'licenseUrl': info['licenseUrl'],
            'attribution': attribution(info),
            'modifications': ', '.join(mods) + ' for 6AMBOX' if mods else '',
        },
    }


def main():
    sources = json.load(open(os.path.join(HERE, 'sources.json')))
    only = set(sys.argv[1:])
    existing = {a['id']: a for a in json.load(open(OUT_JSON))['assets']} if os.path.exists(OUT_JSON) else {}
    assets = []
    for entry in sources['assets']:
        if only and entry['id'] not in only and entry['id'] in existing:
            assets.append(existing[entry['id']])
            continue
        print('→', entry['id'], flush=True)
        try:
            assets.append(build(entry))
        except Exception as e:  # keep going; report at the end
            print('  ! failed:', e, flush=True)
            if entry['id'] in existing:
                assets.append(existing[entry['id']])
    json.dump({'version': 1, 'generated': time.strftime('%Y-%m-%d'), 'assets': assets}, open(OUT_JSON, 'w'), indent=1, ensure_ascii=False)
    print(f'{len(assets)} assets → {os.path.relpath(OUT_JSON, ROOT)}')


if __name__ == '__main__':
    main()
