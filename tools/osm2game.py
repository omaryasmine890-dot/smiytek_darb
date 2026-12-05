import xml.etree.ElementTree as ET, json, math, random, sys
src, out = sys.argv[1], sys.argv[2]
r = ET.parse(src).getroot()
N = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in r.iter('node')}
# origin = town place node
lat0, lon0 = 33.3433, -3.7018
for n in r.iter('node'):
    t = {x.get('k'): x.get('v') for x in n.findall('tag')}
    if t.get('place') == 'town': lat0, lon0 = float(n.get('lat')), float(n.get('lon'))
KX = math.cos(math.radians(lat0)) * 111320; KZ = 110540
P = lambda nid: (round((N[nid][1]-lon0)*KX, 2), round(-(N[nid][0]-lat0)*KZ, 2))
bd = r.find('bounds').attrib
BX0 = (float(bd['minlon'])-lon0)*KX-250; BX1 = (float(bd['maxlon'])-lon0)*KX+250
BZ0 = -(float(bd['maxlat'])-lat0)*KZ-250; BZ1 = -(float(bd['minlat'])-lat0)*KZ+250
inb = lambda q: BX0 < q[0] < BX1 and BZ0 < q[1] < BZ1
def clip(pts):
    out, cur = [], []
    for q in pts:
        if inb(q): cur.append(q)
        else:
            if len(cur) > 1: out.append(cur)
            cur = []
    if len(cur) > 1: out.append(cur)
    return out
W = {'primary': 9, 'primary_link': 7, 'tertiary': 8, 'unclassified': 6.5, 'residential': 6, 'service': 4.5, 'track': 4, 'construction': 6}
roads, areas, rivers, pois, blds0 = [], [], [], [], []
for w in r.iter('way'):
    t = {x.get('k'): x.get('v') for x in w.findall('tag')}
    pts = [P(nd.get('ref')) for nd in w.findall('nd') if nd.get('ref') in N]
    if len(pts) < 2: continue
    h = t.get('highway')
    if h in W:
        dirt = h in ('track', 'construction') or t.get('surface') in ('unpaved', 'gravel', 'dirt', 'ground')
        for cp in clip(pts): roads.append({'t': h, 'w': W[h], 'd': 1 if dirt else 0, 'n': t.get('name:ar') or t.get('name') or t.get('ref') or '', 'p': cp})
    elif 'building' in t:
        blds0.append({'t': t.get('building'), 'p': pts})
        if t.get('amenity'): areas.append({'t': t['amenity'], 'n': t.get('name') or '', 'p': pts})
    elif t.get('landuse') in ('residential', 'farmland', 'orchard', 'construction') or t.get('natural') == 'water' or t.get('leisure') in ('pitch', 'stadium') or t.get('amenity') in ('school', 'place_of_worship'):
        k = t.get('landuse') or t.get('natural') or t.get('leisure') or t.get('amenity')
        if any(inb(q) for q in pts): areas.append({'t': k, 'n': t.get('name') or '', 'p': pts})
    elif t.get('waterway') == 'river':
        rivers.extend(clip(pts))
for n in r.iter('node'):
    t = {x.get('k'): x.get('v') for x in n.findall('tag')}
    k = t.get('amenity') or t.get('shop') or t.get('tourism')
    if k and k != 'yes':
        x, z = P(n.get('id')); pois.append({'t': k, 'n': t.get('name') or '', 'x': x, 'z': z})
    if t.get('highway') in ('stop', 'mini_roundabout'):
        x, z = P(n.get('id')); pois.append({'t': t['highway'], 'n': '', 'x': x, 'z': z})
for a in areas:
    if a['t'] in ('school', 'place_of_worship'):
        xs = [p[0] for p in a['p']]; zs = [p[1] for p in a['p']]
        pois.append({'t': a['t'], 'n': a['n'], 'x': sum(xs)/len(xs), 'z': sum(zs)/len(zs), 'area': 1})
# ---------- procedural houses ----------
random.seed(42)
segs = []
for rd in roads:
    if rd['t'] == 'track': continue
    for a, b in zip(rd['p'], rd['p'][1:]): segs.append((a, b, rd['w']/2))
G = 40; grid = {}
for i, (a, b, hw) in enumerate(segs):
    for gx in range(int(min(a[0], b[0])//G)-1, int(max(a[0], b[0])//G)+2):
        for gz in range(int(min(a[1], b[1])//G)-1, int(max(a[1], b[1])//G)+2):
            grid.setdefault((gx, gz), []).append(i)
def dseg(px, pz, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]; L = dx*dx+dz*dz or 1
    u = max(0, min(1, ((px-a[0])*dx+(pz-a[1])*dz)/L)); return math.hypot(px-a[0]-u*dx, pz-a[1]-u*dz)
def road_clear(px, pz, m):
    for i in grid.get((int(px//G), int(pz//G)), []):
        a, b, hw = segs[i]
        if dseg(px, pz, a, b) < hw+m: return False
    return True
def inpoly(x, z, poly):
    c = False; j = len(poly)-1
    for i in range(len(poly)):
        xi, zi = poly[i]; xj, zj = poly[j]
        if (zi > z) != (zj > z) and x < (xj-xi)*(z-zi)/(zj-zi+1e-9)+xi: c = not c
        j = i
    return c
res = [a['p'] for a in areas if a['t'] == 'residential']
def urban(x, z): return any(inpoly(x, z, p) for p in res) or math.hypot(x, z) < 450
occ = set()
def cells(cx, cz, ux, uz, w, d):
    vx, vz = -uz, ux; out = []
    for i in range(-int(w/2)-1, int(w/2)+2):
        for j in range(-int(d/2)-1, int(d/2)+2):
            if abs(i) <= w/2-.7 and abs(j) <= d/2-.7:
                out.append((int((cx+ux*i+vx*j)//2), int((cz+uz*i+vz*j)//2)))
    return out
houses = []
reserve = [(p['x'], p['z']) for p in pois if p['t'] in ('fuel', 'place_of_worship', 'school')]
for ri, rd in enumerate(roads):
    if rd['t'] in ('track', 'construction', 'service'): continue
    for a, b in zip(rd['p'], rd['p'][1:]):
        L = math.hypot(b[0]-a[0], b[1]-a[1])
        if L < 6: continue
        ux, uz = (b[0]-a[0])/L, (b[1]-a[1])/L; px, pz = -uz, ux
        for s in (-1, 1):
            t = random.uniform(0, 3)
            while t < L-5:
                w = random.uniform(7, 11); d = random.uniform(10, 16)
                if t+w > L: break
                off = rd['w']/2 + random.uniform(3.0, 3.6) + d/2
                cx = a[0]+ux*(t+w/2)+px*s*off; cz = a[1]+uz*(t+w/2)+pz*s*off
                ok = urban(cx, cz) and all(math.hypot(cx-x, cz-z) > 22 for x, z in reserve)
                if ok:
                    cs = [(cx+ux*i*w/2+px*j*d/2, cz+uz*i*w/2+pz*j*d/2) for i in (-1, 0, 1) for j in (-1, 0, 1)]
                    ok = all(road_clear(x, z, .6) for x, z in cs)
                if ok:
                    cc = cells(cx, cz, ux, uz, w, d)
                    if any(c in occ for c in cc): ok = False
                    else: occ.update(cc)
                if ok:
                    fl = random.choices([1, 2, 3], [35, 45, 20])[0]
                    shop = 1 if rd['t'] in ('primary', 'tertiary') and random.random() < .55 else 0
                    houses.append([round(cx, 2), round(cz, 2), round(w, 2), round(d, 2), fl, round(math.atan2(ux, uz), 4), random.randrange(6), shop, s, ri])
                t += w + (random.uniform(3, 9) if random.random() < .12 else random.uniform(0, .3))
# ---------- sidewalks + curbs ----------
SW = 2.6
segs2 = []
for ri, rd in enumerate(roads):
    for a, b in zip(rd['p'], rd['p'][1:]): segs2.append((a, b, rd['w']/2, ri))
grid2 = {}
for i, (a, b, hw, ri) in enumerate(segs2):
    for gx in range(int(min(a[0], b[0])//G)-1, int(max(a[0], b[0])//G)+2):
        for gz in range(int(min(a[1], b[1])//G)-1, int(max(a[1], b[1])//G)+2):
            grid2.setdefault((gx, gz), []).append(i)
def blocked(px, pz, ri, m):
    for i in grid2.get((int(px//G), int(pz//G)), []):
        a, b, hw, rj = segs2[i]
        if rj != ri and dseg(px, pz, a, b) < hw + m: return True
    return False
walks, curbs = [], []
for ri, rd in enumerate(roads):
    if rd['d'] or rd['t'] in ('service', 'track', 'construction'): continue
    dense = []
    for a, b in zip(rd['p'], rd['p'][1:]):
        L = math.hypot(b[0]-a[0], b[1]-a[1]); n = max(1, int(L/2))
        for k in range(n): dense.append((a[0]+(b[0]-a[0])*k/n, a[1]+(b[1]-a[1])*k/n))
    dense.append(rd['p'][-1])
    if len(dense) < 2: continue
    hw = rd['w']/2
    for sgn in (-1, 1):
        cw, cc = [], []
        def flush():
            if len(cw) > 2: walks.append({'r': ri, 'p': [[round(x, 1), round(z, 1)] for x, z in cw]}); curbs.append({'r': ri, 'p': [[round(x, 1), round(z, 1)] for x, z in cc]})
        for i, q in enumerate(dense):
            a = dense[max(0, i-1)]; b = dense[min(len(dense)-1, i+1)]
            tx, tz = b[0]-a[0], b[1]-a[1]; l = math.hypot(tx, tz) or 1; tx /= l; tz /= l
            nx, nz = -tz*sgn, tx*sgn
            wp = (q[0]+nx*(hw+SW/2), q[1]+nz*(hw+SW/2)); cp = (q[0]+nx*(hw+.15), q[1]+nz*(hw+.15))
            ok = urban(*wp) and not blocked(wp[0], wp[1], ri, SW/2+.3) and not blocked(cp[0], cp[1], ri, .4)
            if ok: cw.append(wp); cc.append(cp)
            else: flush(); cw, cc = [], []
        flush()
data = {'walks': walks, 'curbs': curbs, 'name': 'أوطاط الحاج', 'origin': [lat0, lon0], 'roads': roads, 'areas': areas, 'rivers': rivers, 'pois': pois, 'houses': houses, 'blds': blds0}
json.dump(data, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
xs = [p[0] for rd in roads for p in rd['p']]; zs = [p[1] for rd in roads for p in rd['p']]
data['box']=[round(BX0),round(BX1),round(BZ0),round(BZ1)];json.dump(data, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print('roads', len(roads), 'houses', len(houses), 'pois', len(pois), 'extent', min(xs), max(xs), min(zs), max(zs))
