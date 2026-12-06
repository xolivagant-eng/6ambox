#!/usr/bin/env python3
"""Checks the food asset manifest: files exist, cut-outs are transparent, licences are reusable,
CC BY/BY-SA assets carry attribution, and every foodId / recipeId exists in the catalogue."""
import json, os, re, sys
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
m = json.load(open(os.path.join(ROOT, 'src/data/food-assets.json')))
foods = set(re.findall(r"\{ id: '([a-z0-9-]+)'", open(os.path.join(ROOT, 'src/data/foods.ts')).read()))
recipes = set(re.findall(r"R\('(r-[a-z0-9-]+)'", open(os.path.join(ROOT, 'src/data/recipes.ts')).read()))
errors = []
for a in m['assets']:
    p = os.path.join(ROOT, 'public', a['path'].lstrip('/'))
    if not os.path.exists(p):
        errors.append(f"{a['id']}: missing file {a['path']}"); continue
    im = Image.open(p)
    if (im.width, im.height) != (a['width'], a['height']):
        errors.append(f"{a['id']}: size mismatch")
    if a['transparent']:
        al = np.asarray(im.convert('RGBA'))[..., 3]
        border = np.concatenate([al[0], al[-1], al[:, 0], al[:, -1]])
        if al.min() > 10:
            errors.append(f"{a['id']}: no transparent pixels")
        # a proper cut-out has mostly transparent edges (food touching the edge is fine)
        if (border > 200).mean() > 0.6:
            errors.append(f"{a['id']}: edges mostly opaque ({(border > 200).mean():.0%})")
    lic = a['source']['license']
    if not re.match(r'^(CC0|Public domain|PD|CC BY(-SA)? [0-9.]+)', lic):
        errors.append(f"{a['id']}: licence not allowed: {lic}")
    if lic.startswith('CC BY') and not a['source']['attribution']:
        errors.append(f"{a['id']}: missing attribution")
    for f in a['foodIds']:
        if f not in foods: errors.append(f"{a['id']}: unknown foodId {f}")
    for r in a.get('recipeIds', []):
        if r not in recipes: errors.append(f"{a['id']}: unknown recipeId {r}")
print(f"{len(m['assets'])} assets checked · {sum(a['type']=='cooked' for a in m['assets'])} cooked · {sum(a['type']=='raw' for a in m['assets'])} raw · {sum(a['type']=='meal' for a in m['assets'])} meal")
print('\n'.join(errors) if errors else 'all good')
sys.exit(1 if errors else 0)
