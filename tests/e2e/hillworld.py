# SPDX-License-Identifier: AGPL-3.0-only
# A made-up valley town for the v2.40 hilltop-view tests: a town on a river plain, a ring of hills about 3-5 km out,
# a lake to the south-east and mountains on the horizon. Heights, a picture of it and its places, all from lat/lng,
# so every terrain and imagery tile the app asks for agrees with every other.
import math, json
from urllib.parse import unquote
from mock import _png_px, _terrarium
LAT, LNG = 44.5, 10.0
KLAT = 110.54; KLNG = 111.32*math.cos(math.radians(LAT))
def km(lat, lng): return ((lng-LNG)*KLNG, (lat-LAT)*KLAT)
def ll(x, y): return (LAT+y/KLAT, LNG+x/KLNG)
def ss(a, b, v): t=max(0.0, min(1.0, (v-a)/(b-a))); return t*t*(3-2*t)
LAKE=(3.0, -2.4, 1.1)
def height(lat, lng):
    x, y = km(lat, lng); r=math.hypot(x, y); th=math.atan2(y, x)
    if math.hypot(x-LAKE[0], y-LAKE[1]) < LAKE[2]: return 0.0
    h=120 + 560*ss(1.6, 4.6, r)*(0.72+0.28*math.sin(3*th+0.6)) - 380*ss(5.5, 8, r)*ss(1.6, 4.6, r)
    h+=45*math.sin(x*1.7)*math.cos(y*1.3) + 1500*ss(11, 24, r)*(0.7+0.3*math.sin(5*th))
    return max(2.0, h)
def tile_ll(z, x, y, px, py, size=256):
    n=2**z; lng=(x+px/size)/n*360-180; lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*(y+py/size)/n)))); return lat, lng
_t={}
def terrain_tile(z, x, y):
    k=(z, x, y)
    if k not in _t: _t[k]=_png_px(256, 256, lambda px, py: _terrarium(height(*tile_ll(z, x, y, px+0.5, py+0.5))))
    return _t[k]
def colour(lat, lng):
    h=height(lat, lng); x, y = km(lat, lng); r=math.hypot(x, y)
    if h <= 0.5: return (46, 98, 140, 255)
    if r < 1.3: g=118+int(20*((int(x*20)+int(y*20))%2)); return (g, g-4, g-10, 255)
    if h > 1600: return (236, 238, 240, 255)
    if h > 1150: return (122, 112, 96, 255)
    if h > 330: v=int(10*math.sin(x*9)*math.cos(y*7)); return (48+v, 84+v, 44+v, 255)  # woods on the hills
    f=(int(x*3)+int(y*3))%3
    return [(88, 122, 64, 255), (120, 140, 72, 255), (150, 138, 92, 255)][f]
IMG_PX=16  # the README picture uses 64
def imagery_tile(z, x, y): return _png_px(IMG_PX, IMG_PX, lambda px, py: colour(*tile_ll(z, x, y, px+0.5, py+0.5, IMG_PX)))
PLACES=[('Monte Prova', 'node', {'natural':'peak','ele':'702'}, 0.0, 4.4), ('Old Town', 'node', {'place':'suburb'}, 0.25, 0.2),
        ('Civic Museum', 'way', {'tourism':'museum'}, 0.45, -0.3), ('Lago Chiaro', 'way', {'natural':'water'}, LAKE[0], LAKE[1]),
        ('Parco Grande', 'way', {'leisure':'park'}, -0.9, 0.6), ('Central Station', 'node', {'railway':'station'}, 0.1, -0.8),
        ('Torre Vecchia', 'node', {'historic':'tower','wikipedia':'en:Torre Vecchia','height':'48'}, -0.3, 0.05),
        ('Riverside', 'node', {'place':'neighbourhood'}, 1.2, -0.6), ('Belvedere', 'node', {'tourism':'viewpoint'}, -3.6, -1.5)]
def places_json():
    els=[]
    for i, (name, t, tags, x, y) in enumerate(PLACES):
        la, lo = ll(x, y); e={'type':t, 'id':1000+i, 'tags':{'name':name, **tags}}
        if t=='node': e.update(lat=la, lon=lo)
        else: e['center']={'lat':la, 'lon':lo}
        els.append(e)
    return json.dumps({'elements':els})
def buildings_json():
    els=[]; i=0
    for gx in range(-14, 15):
        for gy in range(-14, 15):
            x=gx*0.075; y=gy*0.075; r=math.hypot(x, y)
            if r > 1.1 or (gx+gy)%4==0: continue
            w=0.022 if r < 0.5 else 0.014; h=max(8, int(150*(1-r/0.55))) if r < 0.55 else 9
            pts=[ll(x-w, y-w), ll(x+w, y-w), ll(x+w, y+w), ll(x-w, y+w), ll(x-w, y-w)]
            tags={'building':'office' if r < 0.55 else 'house', 'height':str(h)}
            if gx==1 and gy==1: tags['name']='Torre Uno'; tags['height']='180'
            els.append({'type':'way', 'id':5000+i, 'tags':tags, 'geometry':[{'lat':a, 'lon':b} for a, b in pts]}); i+=1
    return json.dumps({'elements':els})
def route(handler):
    def r(route):
        u=route.request.url; q=unquote(u)
        if 'elevation-tiles-prod/terrarium/' in u:
            z, x, y = [int(v) for v in u.split('/terrarium/')[1].split('.')[0].split('/')]
            return route.fulfill(status=200, body=terrain_tile(z, x, y), headers={'Content-Type':'image/png', 'Access-Control-Allow-Origin':'*'})
        if 'World_Imagery/MapServer/tile/' in u:
            z, y, x = [int(v) for v in u.split('/tile/')[1].split('?')[0].split('/')]
            return route.fulfill(status=200, body=imagery_tile(z, x, y), headers={'Content-Type':'image/png', 'Access-Control-Allow-Origin':'*'})
        if 'overpass-api.de' in u and 'tourism' in q: return route.fulfill(status=200, body=places_json(), headers={'Content-Type':'application/json', 'Access-Control-Allow-Origin':'*'})
        if 'overpass-api.de' in u and 'building' in q: return route.fulfill(status=200, body=buildings_json(), headers={'Content-Type':'application/json', 'Access-Control-Allow-Origin':'*'})
        return handler(route)
    return r
