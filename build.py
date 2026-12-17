"""Builds the Champion Roll Off and Disposal static site.
   python3 build.py prod     -> dist/      (upload to Netlify; clean URLs)
   python3 build.py preview  -> preview/   (relative links, for previewing)"""
import json, shutil, sys, pathlib, html
ROOT = pathlib.Path(__file__).parent
MODE = sys.argv[1] if len(sys.argv) > 1 else "prod"
OUT = ROOT / ("dist" if MODE == "prod" else "preview")
E = html.escape

# ---------------------------------------------------------------- SETTINGS
# All editable content lives in data/settings.json (edited through Pages CMS).
import re
CFG = json.loads((ROOT / "data/settings.json").read_text())
B = CFG["business"]
SITE = dict(name=B["name"], short=B.get("short_name") or B["name"], domain=(B.get("website") or "https://championrolloff.com").rstrip("/"),
            phone=B["phone"], tel="+1" + re.sub(r"\D", "", B["phone"])[-10:], email=B.get("email") or "",
            hours=[tuple(x.split(":", 1)) if ":" in x else (x, "") for x in (B.get("hours") or "").splitlines() if x.strip()],
            region=B.get("region") or "Los Angeles County")
SAMPLE_PRICES = bool(CFG.get("show_sample_price_notice"))
SIZES = [
  dict(y=3, short="Closets, small garage or yard jobs", tag="Small cleanouts", dims="6' × 4' × 4'", holds="About 20–30 trash bags", wt="Up to about 1,000 lbs", fit="Fits a driveway", w=58, h=26),
  dict(y=6, short="One room, small remodel, moving", tag="Room cleanouts", dims="6' × 5'8\" × 4'3\" (6' at back)", holds="About 40–60 trash bags", wt="Up to about 2,000 lbs", fit="Fits a driveway", w=70, h=34),
  dict(y=10, short="Low-boy: dirt, concrete, asphalt only", tag="Heavy materials", dims="16' × 8' × 2'", holds="Short walls for heavy loads", wt="Up to 10 tons (clean inert)", fit="Full-size driveway", w=150, h=14),
  dict(y=25, short="Garage cleanouts, remodels, yard waste", tag="Most versatile", dims="18' × 8' × 4'", holds="Whole-garage or remodel volume", wt="Up to 3 tons included", fit="About 3–4 car lengths", w=164, h=30),
  dict(y=40, short="Heavy remodeling and demolition", tag="Big projects", dims="20' × 8' × 6'", holds="Our largest container", wt="Up to 4 tons included", fit="About 3–4 car lengths", w=180, h=42),
]
slugify = lambda t: re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", t.lower().replace("&", " "))).strip("-")
R = CFG["rental"]
def tons_text(t):
    t = float(t)
    if t < 1: return f"Up to {int(round(t*2000)):,} lbs included"
    t = int(t) if t == int(t) else t
    return f"Up to {t} ton{'s' if t != 1 else ''} included"
for s in SIZES:
    s["tons"] = float(R["tons_included"][f"{s['y']}_yard"])
    s["wt"] = tons_text(s["tons"]) + (" (clean inert)" if s["y"] == 10 else "")
PER_TON = sorted({int(a["overweight_price_per_ton"]) for a in CFG["areas"]})
def per_ton_text():
    return f"${PER_TON[0]:,} per ton" if len(PER_TON) == 1 else f"${PER_TON[0]:,}–${PER_TON[-1]:,} per ton, depending on your area"
PRICING = dict(incDays=R["included_days"], extraWeek=R["extra_week_price"],
  outMsg=CFG["out_of_area_message"],
  zones=[dict(slug=slugify(a["name"]), name=a["name"], places=a["towns"],
              zips=re.findall(r"\b\d{5}\b", a["zip_codes"]),
              p=[int(a["price_%d_yard" % s["y"]]) for s in SIZES], perTon=int(a["overweight_price_per_ton"]), photo=a.get("photo") or "area.jpg",
              intro=[x for x in (a.get("intro_paragraph_1"), a.get("intro_paragraph_2")) if x])
         for a in CFG["areas"]])
PRICING.update(phone=SITE["phone"], tel=SITE["tel"], sizes=[dict(y=s["y"], short=s["short"]) for s in SIZES])
FROM = [min(z["p"][i] for z in PRICING["zones"]) for i in range(len(SIZES))]
money = lambda n: f"${int(n):,}"

# ---------------------------------------------------------------- helpers
def L(path, depth):
    """link to a site path like 'faq/' or '' (home)"""
    if MODE == "prod":
        return "/" + path
    up = "../" * depth
    return up + (path + "index.html" if path.endswith("/") or path == "" else path)

def can(w, h):
    x0 = (200 - w) / 2; y0 = 58 - h
    return (f'<svg viewBox="0 0 200 70" aria-hidden="true"><polygon points="{x0},{y0} {x0+w},{y0} {x0+w},58 {x0+10},58" fill="#5b6573"/>'
            f'<rect x="{x0-2}" y="{y0-3}" width="{w+4}" height="4" fill="#454e5a"/>'
            f'<rect x="{x0+4}" y="58" width="{w-8}" height="4" fill="#2b3138"/>'
            f'<circle cx="{x0+14}" cy="64" r="5" fill="#111418"/><circle cx="{x0+w-14}" cy="64" r="5" fill="#111418"/></svg>')

LOGO = '''<svg viewBox="0 0 300 64" role="img" aria-label="Champion Roll Off and Disposal">
<path d="M6 6h44v30c0 12-10 20-22 24C16 56 6 48 6 36z" fill="#5b6573"/>
<path d="M15 20l13 10 13-10v8L28 38 15 28z" fill="#fff"/><circle cx="28" cy="15" r="3" fill="#fff"/>
<text x="62" y="36" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="36" fill="#111418" letter-spacing=".5">CHAMPION</text>
<text x="63" y="56" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="15.5" fill="#5b6573" letter-spacing="1.6">ROLL OFF &amp; DISPOSAL</text></svg>'''

TRUCK = '''<svg class="truck" viewBox="0 0 600 330" role="img" aria-label="Champion roll-off truck carrying a red dumpster">
<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d8794"/><stop offset="1" stop-color="#555e6a"/></linearGradient>
<linearGradient id="cab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd5db"/></linearGradient></defs>
<rect x="0" y="292" width="600" height="38" fill="#1b2026"/><g fill="#3a424b"><rect x="20" y="309" width="60" height="5"/><rect x="140" y="309" width="60" height="5"/><rect x="260" y="309" width="60" height="5"/><rect x="380" y="309" width="60" height="5"/><rect x="500" y="309" width="60" height="5"/></g>
<ellipse cx="300" cy="294" rx="280" ry="9" fill="#000" opacity=".45"/>
<rect x="34" y="236" width="490" height="16" rx="3" fill="#2b3138"/>
<polygon points="26,108 412,108 412,234 66,234" fill="url(#cg)"/>
<rect x="20" y="100" width="398" height="12" rx="2" fill="#3d4550"/><rect x="26" y="112" width="386" height="4" fill="#a7b0bb" opacity=".55"/>
<g fill="#000" opacity=".14"><rect x="96" y="116" width="7" height="118"/><rect x="166" y="116" width="7" height="118"/><rect x="266" y="116" width="7" height="118"/><rect x="336" y="116" width="7" height="118"/></g>
<image href="__LOGOWHITE__" x="99" y="128" width="240" height="95" preserveAspectRatio="xMidYMid meet"/>
<rect x="414" y="96" width="9" height="84" rx="3" fill="#9aa3ab"/>
<path d="M430 246V156q0-10 10-10h62q10 0 16 9l20 36h22q14 0 14 14v41z" fill="url(#cab)"/>
<path d="M444 160h52q6 0 9 5l16 28h-77z" fill="#4d6577"/><path d="M448 164h22v25h-26z" fill="#6c8597" opacity=".6"/>
<rect x="503" y="204" width="14" height="4" rx="2" fill="#8d969e"/><rect x="430" y="214" width="144" height="5" fill="#5b6573"/>
<rect x="566" y="230" width="22" height="16" rx="3" fill="#8d969e"/><circle cx="572" cy="214" r="5" fill="#ffd970"/>
<g><circle cx="112" cy="262" r="30" fill="#0b0d10"/><circle cx="112" cy="262" r="12" fill="#9aa3ab"/><circle cx="182" cy="262" r="30" fill="#0b0d10"/><circle cx="182" cy="262" r="12" fill="#9aa3ab"/><circle cx="386" cy="262" r="30" fill="#0b0d10"/><circle cx="386" cy="262" r="12" fill="#9aa3ab"/><circle cx="526" cy="262" r="30" fill="#0b0d10"/><circle cx="526" cy="262" r="12" fill="#9aa3ab"/></g>
</svg>'''

NAV = [("Sizes & Prices", "dumpster-sizes-prices/"), ("Service Areas", "service-areas/"), ("FAQ", "faq/"), ("Contact", "contact/"), ("Order Online", "order/")]

def schema_business():
    d = {"@context": "https://schema.org", "@type": "LocalBusiness", "name": SITE["name"], "url": SITE["domain"] + "/",
         "telephone": SITE["tel"], "logo": SITE["domain"] + "/assets/img/logo-navy.png",
         "areaServed": [{"@type": "Place", "name": z["name"]} for z in PRICING["zones"]] + [{"@type": "AdministrativeArea", "name": SITE["region"]}],
         "description": f"Roll-off dumpster rental in {SITE['region']}: 3, 6, 10, 25 and 40 yard dumpsters."}
    if SITE["email"]: d["email"] = SITE["email"]
    return d


ZONE_COLORS = ["#ff3048", "#3d8bff", "#ffb020", "#1fd1b5", "#b57bff", "#7bd23f", "#ff6fb5", "#ff8a3d", "#ffe14d", "#4dd7ff", "#c56bff", "#e8ecf2", "#ffa6c9", "#a0e7ff"]
CITIES = [("Lancaster", 34.698, -118.137), ("Palmdale", 34.579, -118.116), ("Santa Clarita", 34.392, -118.543),
          ("Malibu", 34.036, -118.780), ("Long Beach", 33.770, -118.194), ("Pomona", 34.055, -117.750), ("Torrance", 33.836, -118.341),
          ("Downtown LA", 34.050, -118.250), ("Pasadena", 34.148, -118.144)]
REGIONS = [("SAN GABRIEL MOUNTAINS", 34.32, -117.98, "mtn"), ("SANTA MONICA MOUNTAINS", 34.115, -118.66, "mtn"), ("ANTELOPE VALLEY", 34.74, -118.42, "mtn"),
           ("PACIFIC OCEAN", 33.80, -118.62, "sea"), ("ORANGE CO.", 33.73, -117.86, "co")]
SHIELDS = {"5": "i", "10": "i", "405": "i", "110": "i", "210": "i", "605": "i", "710": "i", "105": "i", "101": "us", "14": "ca", "118": "ca", "134": "ca", "2": "ca", "60": "ca", "91": "ca"}
def service_map(depth):
    M = json.loads((ROOT / "data/la-county-map.json").read_text())
    minx, maxy, k, sc = M["proj"]
    pr = lambda lat, lon: ((lon - minx) * k * sc, (maxy - lat) * sc)
    groups, legend, zinfo, zipidx, served = [], [], [], {}, set()
    for i, z in enumerate(PRICING["zones"]):
        c = ZONE_COLORS[i % len(ZONE_COLORS)]
        href = L("service-areas/" + z["slug"] + "/", depth)
        paths = "".join(f'<path data-zip="{c5}" d="{M["zips"][c5]}"><title>{c5} · {E(z["name"])}</title></path>' for c5 in z["zips"] if c5 in M["zips"])
        for c5 in z["zips"]:
            zipidx.setdefault(c5, {"z": i}); served.add(c5)
        zinfo.append({"name": z["name"], "color": c, "href": href, "from": money(min(z["p"]))})
        groups.append(f'<a href="{href}" class="zone" data-z="{i}" aria-label="{E(z["name"])}"><g fill="{c}">{paths}</g></a>')
        legend.append(f'<a class="lg" href="{href}" data-z="{i}"><i style="background:{c};box-shadow:0 0 12px {c}"></i><span><b>{E(z["name"])}</b><small>From {money(min(z["p"]))} · {len(z["zips"])} ZIP{"s" if len(z["zips"])!=1 else ""}</small></span></a>')
    (OUT / "assets/la-zips.json").write_text(json.dumps({c5: d for c5, d in M["zips"].items() if c5 not in served}, separators=(",", ":")))
    data = {"zips": zipidx, "zones": zinfo, "centers": {c5: M["centers"][c5] for c5 in served if c5 in M["centers"]},
            "allUrl": L("assets/la-zips.json", depth), "order": L("order/", depth), "phone": SITE["phone"], "tel": SITE["tel"]}
    lbl = lambda x, y, inner, cls: f'<g class="lbl {cls}" data-x="{x:.1f}" data-y="{y:.1f}" transform="translate({x:.1f} {y:.1f})">{inner}</g>'
    def city(n, x, y):
        end = n == "Pomona"
        return lbl(x, y, f'<circle r="3.2"/><text x="{-7 if end else 7}" y="4.5"' + (' text-anchor="end"' if end else '') + f'>{n}</text>', "city")
    cities = "".join(city(n, *pr(la_, lo)) for n, la_, lo in CITIES)
    regions = "".join(lbl(*pr(la_, lo), f'<text text-anchor="middle">{n}</text>', cls) for n, la_, lo, cls in REGIONS)
    neighbors = "".join(f'<path d="{n["d"]}"/>' for n in M["neighbors"])
    roads = "".join(f'<path class="{"maj" if r["major"] else "min"}" d="{r["d"]}"/>' for r in M["roads"])
    seen, shields = set(), []
    for r in sorted(M["roads"], key=lambda r: -len(r["d"])):
        ref = str(r["ref"]); x, y = r["mid"]
        if ref in SHIELDS and ref not in seen and 20 < x < M["w"] - 20 and 20 < y < M["h"] - 20:
            seen.add(ref); kind = SHIELDS[ref]
            shape = '<path d="M-11,-10H11V0Q11,8 0,12Q-11,8 -11,0Z"/>' if kind == "i" else '<rect x="-11" y="-9" width="22" height="18" rx="4"/>'
            shields.append(lbl(x, y, f'{shape}<text y="4" text-anchor="middle">{ref}</text>', "shield " + kind))
    hl = "".join(f'.mapwrap[data-hl="{i}"] .zone:not([data-z="{i}"]) g,.mapwrap[data-hl="{i}"] .lg:not([data-z="{i}"]){{opacity:.25}}' for i in range(len(PRICING["zones"])))
    w, h = M["w"], M["h"]
    return (f'<div class="mapwrap"><div class="mapside">'
        f'<form class="zipfind" id="zipfind"><label for="areazip">Enter your ZIP code to see if we service you</label>'
        f'<div class="zf"><input id="areazip" inputmode="numeric" maxlength="5" placeholder="e.g. 91401" autocomplete="postal-code"><button class="btn" type="submit">Find my area</button></div></form>'
        f'<div id="zipresult" aria-live="polite"></div><div class="legend">{"".join(legend)}</div></div>'
        f'<figure class="lamap"><svg viewBox="0 0 {w} {h}" role="img" aria-label="Map of Los Angeles County with Champion service areas color coded">'
        '<defs><pattern id="waves" width="46" height="18" patternUnits="userSpaceOnUse"><path d="M0 9q11.5-7 23 0t23 0" fill="none" stroke="#173a6b" stroke-width="1.2"/></pattern>'
        '<filter id="terrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="4" seed="7"/>'
        '<feColorMatrix values="0 0 0 0 .55  0 0 0 0 .6  0 0 0 0 .66  0 0 0 1.1 -.5"/><feComposite in2="SourceGraphic" operator="in"/></filter>'
        '<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur id="glowblur" stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
        '<radialGradient id="vig" cx="50%" cy="55%" r="70%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".45"/></radialGradient></defs>'
        '<rect class="sea" width="100%" height="100%"/><rect width="100%" height="100%" fill="url(#waves)" opacity=".7"/>'
        f'<g class="nb">{neighbors}</g><path class="county" d="{M["county"]}"/><path class="county tx" d="{M["county"]}" filter="url(#terrain)"/>'
        f'<g id="others"></g><g class="zones" filter="url(#glow)">{"".join(groups)}</g>'
        f'<g class="roads">{roads}</g><path class="county edge" d="{M["county"]}"/>'
        f'<g class="labels">{regions}{"".join(shields)}{cities}</g><g id="fx"></g><rect width="100%" height="100%" fill="url(#vig)" pointer-events="none"/></svg>'
        '<figcaption>ZIP boundaries: U.S. Census Bureau · Freeways: Natural Earth</figcaption></figure></div>'
        f'<script type="application/json" id="mapdata">{json.dumps(data, separators=(",", ":"))}</script>'
        f'<script src="{L("assets/areamap.js", depth)}"></script><style>{hl}</style>')

def mini_map(depth):
    M = json.loads((ROOT / "data/la-county-map.json").read_text())
    minx, maxy, k, sc = M["proj"]
    zones = "".join(f'<a href="{L("service-areas/"+z["slug"]+"/", depth)}"><g fill="{ZONE_COLORS[i % len(ZONE_COLORS)]}"><title>{E(z["name"])}</title>' + "".join(f'<path d="{M["zips"][c]}"/>' for c in z["zips"] if c in M["zips"]) + '</g></a>' for i, z in enumerate(PRICING["zones"]))
    xs = [M["centers"][c][0] for z in PRICING["zones"] for c in z["zips"] if c in M["centers"]]
    ys = [M["centers"][c][1] for z in PRICING["zones"] for c in z["zips"] if c in M["centers"]]
    pad = 70; x0, x1, y0, y1 = min(xs) - pad, max(xs) + pad, min(ys) - pad, max(ys) + pad
    w = x1 - x0; h = max(y1 - y0, w * 0.72); y0 = (y0 + y1) / 2 - h / 2
    return (f'<figure class="minimap"><svg viewBox="{x0:.0f} {y0:.0f} {w:.0f} {h:.0f}" role="img" aria-label="Map of Champion service areas in Los Angeles County">'
            f'<rect x="{x0-500:.0f}" y="{y0-500:.0f}" width="{w+1000:.0f}" height="{h+1000:.0f}" fill="#0a2346"/>'
            f'<g class="nb">{"".join(f"<path d=\"{n["d"]}\"/>" for n in M["neighbors"])}</g><path class="cty" d="{M["county"]}"/>'
            f'<g class="zz">{zones}</g><g class="rd">{"".join(f"<path d=\"{r["d"]}\"/>" for r in M["roads"] if r["major"])}</g></svg></figure>')

def page(path, title, desc, body, depth, extra_head="", schema=None, active=None, noindex=False):
    canon = SITE["domain"] + "/" + path
    nav = "".join(f'<a href="{L(p, depth)}"{" aria-current=page" if p == active else ""}>{E(t)}</a>' for t, p in NAV)
    sch = "".join(f'<script type="application/ld+json">{json.dumps(s)}</script>' for s in (schema or []))
    hours = "".join(f"{E(a)}: {E(b)}<br>" for a, b in SITE["hours"]) or "Call or text anytime — we'll get right back to you."
    email = f'<a href="mailto:{E(SITE["email"])}">{E(SITE["email"])}</a>' if SITE["email"] else ""
    areas = "".join(f'<a href="{L("service-areas/"+z["slug"]+"/", depth)}">{E(z["name"])}</a>' for z in PRICING["zones"])
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(title)}</title><meta name="description" content="{E(desc)}">
<link rel="canonical" href="{canon}">{'<meta name="robots" content="noindex">' if noindex else ''}
<meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{canon}"><meta property="og:type" content="website"><meta property="og:site_name" content="{E(SITE['name'])}">
<link rel="icon" href="{L('favicon.png', depth)}" type="image/png"><link rel="apple-touch-icon" href="{L('apple-touch-icon.png', depth)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{L('assets/site.css', depth)}">{extra_head}{sch}
</head><body>
<a class="skip" href="#main">Skip to content</a>
<header class="hdr"><div class="wrap"><a class="brand" href="{L('', depth)}"><img src="{L('assets/img/logo-navy.png', depth)}" alt="{E(SITE['name'])}" width="131" height="52"></a>
<nav class="nav" aria-label="Main">{nav}</nav><a class="btn sm call" href="tel:{SITE['tel']}">Call / Text {SITE['phone']}</a></div></header>
<main id="main">{body}</main>
<footer class="ftr"><div class="wrap">
<div><a href="{L('', depth)}" class="flogo"><img src="{L('assets/img/logo-white.png', depth)}" alt="{E(SITE['name'])}" width="176" height="70"></a>
<p>Roll-off dumpster rental for homeowners, contractors, events and productions across {SITE['region']}.</p></div>
<div><h4>Contact</h4><a href="tel:{SITE['tel']}">Call / text {SITE['phone']}</a>{email}<p style="margin-top:8px">{hours}</p></div>
<div><h4>Service areas</h4>{areas}<a href="{L('service-areas/', depth)}">All areas</a></div>
<div><h4>Dumpsters</h4><a href="{L('dumpster-sizes-prices/', depth)}">Sizes &amp; prices</a><a href="{L('order/', depth)}">Order online</a><a href="{L('faq/', depth)}">FAQ</a><a href="{L('rental-terms/', depth)}">Rental terms</a><a href="{L('contact/', depth)}">Contact</a></div>
<div class="legal">© 2026 {E(SITE['name'])}. All rights reserved.</div></div></footer>
</body></html>'''

def size_cards(depth, link=True, prices=None, folder="sizes", alt="dumpster from"):
    out = []
    for i, s in enumerate(SIZES):
        price = f'<div class="from">From <b>{money(prices[i] if prices else FROM[i])}</b></div>'
        ph = ROOT / f"src/img/{folder}/{s['y']}-yard.jpg"
        pic = (f'<img class="sizephoto" src="{L(f"assets/img/{folder}/{s[chr(121)]}-yard.jpg", depth)}" alt="{s["y"]} yard {alt} {E(SITE["name"])}" width="1000" height="625" loading="lazy">'
               if ph.exists() else can(s["w"], s["h"]))
        inner = (f'<div class="yd">{s["y"]}<small> yard</small></div>{pic}<span class="tag">{E(s["tag"])}</span>'
                 f'<ul><li><b>Best for:</b> {E(s["short"])}</li><li>{E(s["dims"])}</li><li>{E(s["wt"])}</li><li>{E(s["fit"])}</li></ul>{price}')
        out.append(f'<a class="size" href="{L("dumpster-sizes-prices/", depth)}#size-{s["y"]}">{inner}</a>' if link else f'<div class="size" id="size-{s["y"]}">{inner}</div>')
    note = '<p class="sample">Sample prices shown for preview — replace before launch.</p>' if SAMPLE_PRICES else ""
    return f'<div class="sizes">{"".join(out)}</div>{note}'

def cta(depth):
    return f'''<section class="cta band"><div class="wrap"><h2>Ready when you are</h2><p>Talk to a real person — we answer our own calls and texts.</p>
<div class="ctas"><a class="btn white" href="tel:{SITE['tel']}">Call / Text {SITE['phone']}</a><a class="btn ghost" href="{L('order/', depth)}">Order online</a></div></div></section>'''

def zipbox(depth):
    return f'''<form class="zipbox" id="zipgo" action="{L('order/', depth)}"><label for="zipq">Enter your ZIP code to see your price</label>
<input id="zipq" inputmode="numeric" maxlength="5" placeholder="e.g. 91401" autocomplete="postal-code"><button class="btn" type="submit">See my price</button></form>
<script>document.getElementById("zipgo").addEventListener("submit",e=>{{e.preventDefault();const z=document.getElementById("zipq").value.replace(/\\D/g,"");location.href=e.target.getAttribute("action")+(z.length===5?"#zip-"+z:"")}})</script>'''

def crumb(items, depth):
    parts = [f'<a href="{L("", depth)}">Home</a>'] + [f'<a href="{L(p, depth)}">{E(t)}</a>' if p else E(t) for t, p in items]
    return f'<div class="wrap crumb">{" › ".join(parts)}</div>'

def write(path, content):
    f = OUT / (path + "index.html" if path.endswith("/") or path == "" else path)
    f.parent.mkdir(parents=True, exist_ok=True); f.write_text(content)

LOADSIM = '''<section class="loadsim" id="how-to-load" data-wt="__WT__"><div class="wrap"><div class="lshead"><div><h2>How to load your dumpster</h2><p class="lead">Pick a size and press play to see the right way to load it — then flip to “Wrong way” to see the mistakes that cost extra.</p></div>
<div class="ls-mode" role="group" aria-label="Show"><button type="button" data-mode="right" aria-pressed="true">Right way</button><button type="button" data-mode="wrong" aria-pressed="false">Wrong way</button></div></div>
<div id="loadsim" class="lsbox"><div class="ls-tabs" role="tablist" aria-label="Dumpster size">''' + "".join(f'<button type="button" class="ls-tab" role="tab" data-size="{y}" aria-selected="false">{y}<small> yd</small></button>' for y in (3, 6, 10, 25, 40)) + '''</div>
<div class="ls-stage"><div class="ls3d"><img class="ls3d-poster" src="__POSTER__" alt="Champion roll-off dumpster" loading="lazy"><div class="ls3d-labels"></div><div class="ls3d-hint">Drag to rotate</div><div class="ls3d-load">Loading 3D model…</div></div>
<div class="ls-view" role="group" aria-label="Camera view"><button type="button" data-view="three" aria-pressed="true">3/4 view</button><button type="button" data-view="side" aria-pressed="false">Side</button><button type="button" data-view="top" aria-pressed="false">Top</button><button type="button" class="ls-cut" aria-pressed="true" title="See through the near wall">Cutaway</button><span class="ls-sep" aria-hidden="true"></span><span class="ls-lbl">Scene</span><button type="button" data-scene="home" aria-pressed="false">Driveway</button><button type="button" data-scene="site" aria-pressed="false">Job site</button><button type="button" data-scene="biz" aria-pressed="false">Business</button></div></div>
<p class="ls-wt"></p>
<p class="ls-cap" aria-live="polite"></p>
<div class="ls-ctrl"><button type="button" class="ls-prev" aria-label="Previous step">&#8249;</button><button type="button" class="ls-play">Play</button><button type="button" class="ls-next" aria-label="Next step">&#8250;</button><div class="ls-dots"></div></div>
<noscript><ol><li>Heavy, flat items first, spread across the floor.</li><li>Bulky items next, broken down, weight even front to back.</li><li>Fill gaps with bags and loose debris.</li><li>Keep it level and below the top rim; lids on 3 and 6-yard dumpsters must close. Dirt and concrete go in the 10-yard low-boy only.</li></ol></noscript>
</div></div></section>'''
POL = CFG["policies"]
AGR = json.loads((ROOT / "data/rental-agreement.json").read_text())
CARD_AUTH = "I authorize Champion Roll Off & Disposal to charge the card I enter for this rental and for any additional charges under the rental agreement, including overweight, extra time, trip or dry run fees and prohibited-item fees."
FAQ_GROUPS = [
 ("Pricing & ordering", [
  ("How much does a dumpster rental cost?", f"Prices depend on the size and where you are in {SITE['region']}. Every price includes delivery, pickup, {PRICING['incDays']} rental days and disposal up to the weight limit. Enter your ZIP on our order page to see your exact price."),
  ("What size dumpster do I need?", "A 3 or 6-yard handles a single room or small garage cleanout. A 25-yard fits most remodels and whole-garage jobs, and a 40-yard is for demolition and major renovations. Dirt, concrete and asphalt go in our 10-yard low-boy — never in a 3 or 6-yard. Not sure? Text us a photo and we'll recommend one."),
  ("How do I order?", f"Order online in about a minute, or call or text {SITE['phone']}. Either way, a real person confirms your delivery before we head out."),
  ("Do I sign a rental agreement?", "Yes. Every rental is covered by our dumpster rental agreement, which includes a credit card authorization for the rental and any extra charges. The answers on this page summarize it in plain English; the signed agreement is what applies."),
  ("Do you work with contractors, events and film productions?", f"Yes. We schedule drop-offs, swaps and pickups around your job, your call times and your location's rules anywhere in {SITE['region']}."),
 ]),
 ("Your rental", [
  ("How long can I keep the dumpster?", f"A standard rental is {PRICING['incDays']} consecutive days (one week), unless we agree otherwise in writing. Need longer? Each extra week is {money(PRICING['extraWeek'])} — just text us."),
  ("Can you pick it up early?", "Yes. If you know you'll finish early, give us a pickup date when you order. If you ask for an early pickup after delivery, we'll schedule it for our next available pickup date. Same-day pickups and specific pickup times aren't guaranteed."),
  ("Do I need a permit?", "Not if the dumpster sits on your driveway or private property. A dumpster on a public street usually needs a city permit. Getting any permit is the customer's responsibility, but we're happy to tell you whether your spot is likely to need one."),
  ("What do I need to have ready for delivery?", f"Clear access and enough room for our truck and the dumpster — the 25 and 40-yard need about 3–4 car lengths. If we can't deliver because there isn't enough space, the delivery is refused or cancelled on site, or no one can accept it when we arrive, a fee of {POL['failed_delivery_fee_percent']}% of the rental cost applies."),
  ("Who is responsible for the dumpster while it's at my place?", "You are, from the moment it's delivered until we pick it up — including everything inside it. That covers loss, theft, fire, vandalism and misuse (normal wear and tear excepted). Please keep it secured so others can't use it, and don't move it without our OK."),
  ("Will the dumpster damage my driveway?", "We place every dumpster carefully, but we aren't responsible for damage to driveways or other surfaces unless it's caused by our gross negligence. Let us know about anything delicate when you order and we'll talk through placement."),
 ]),
 ("Loading the dumpster", [
  ("What can't go in the dumpster?", "Hazardous waste, liquids, paint, oil, solvents, asbestos, batteries, tires, appliances, mattresses, electronics (e-waste), medical waste, radioactive materials, and anything else banned by California law, CalRecycle rules or the landfill. If prohibited items end up in the dumpster, the customer pays any resulting fines and disposal costs."),
  ("Can I put dirt or concrete in any dumpster?", "Heavy materials like dirt, concrete, asphalt and rock go in the 10-yard low-boy — never in a 3 or 6-yard. The low-boy's short walls make loading easy, and keeping the load clean keeps your disposal cost down."),
  ("How full can I fill it?", "Nothing can stick up above the top rim, and the lids on the 3 and 6-yard dumpsters must close all the way. Load evenly and safely. If a dumpster is overloaded, our driver may unload the extra material so it can be hauled safely."),
  ("What happens if I go over the weight limit?", "Each size includes a set weight: " + "; ".join(f"{s['y']}-yard {tons_text(s['tons']).replace('Up to ', 'up to ').replace(' included', '')}" for s in SIZES) + f". Every load is weighed at the landfill or transfer station, and weight over the limit is billed per ton ({per_ton_text()}). The scale ticket is final, and extra weight from rain, mud or moisture — or from things other people put in the dumpster — counts too. No adjustments or credits are given once you're invoiced."),
 ]),
 ("Cancellations & extra fees", [
  ("What's your cancellation policy?", f"Cancel at least {POL['cancel_notice_hours']} hours before your scheduled delivery. A delivery that fails or is refused — for example, not enough space for the truck or dumpster, a cancellation on site, or no one able to accept it when we arrive — is charged {POL['failed_delivery_fee_percent']}% of the rental cost."),
  ("What's a dry run fee?", f"If we come for pickup and can't take the dumpster — because access is blocked, it's overfilled, conditions are unsafe, or we're held up on the customer's side — a dry run fee applies: ${POL['dry_run_fee_minimum']} or {POL['dry_run_fee_percent']}% of the rental cost, whichever is greater."),
  ("What if extra charges aren't paid?", "We won't pick up or dispose of a dumpster until everything is paid in full — the rental, disposal, overweight, trip charges and any other fees. If overages or prohibited-item fees go unpaid, the dumpster and its contents may be returned to your location. You stay responsible for the dumpster and everything in it during any delay."),
 ]),
]
FAQS = [qa for _, g in FAQ_GROUPS for qa in g]
YES = ["Furniture and household junk", "Drywall, wood, cabinets and flooring", "Roofing shingles", "Yard waste, branches and brush", "Construction and demolition debris", "Dirt, concrete and asphalt (10-yard low-boy only)"]
NO = ["Paint, solvents, oil, liquids and chemicals", "Batteries and electronics (e-waste)", "Tires and mattresses", "Appliances (fridges, washers, A/C units)", "Asbestos and other hazardous waste", "Medical or radioactive waste"]

# ---------------------------------------------------------------- build
def build():
    if OUT.exists(): shutil.rmtree(OUT)
    (OUT / "assets").mkdir(parents=True)
    shutil.copy(ROOT / "src/site.css", OUT / "assets/site.css")
    shutil.copy(ROOT / "src/order.js", OUT / "assets/order.js")
    shutil.copy(ROOT / "src/areamap.js", OUT / "assets/areamap.js")
    shutil.copy(ROOT / "src/loadsim3d.js", OUT / "assets/loadsim3d.js")
    shutil.copytree(ROOT / "src/vendor", OUT / "assets/vendor")
    shutil.copytree(ROOT / "src/img", OUT / "assets/img")
    (OUT / "assets/pricing.js").write_text("/* Prices and zones — generated by build.py */\nwindow.PRICING=" + json.dumps(PRICING, indent=1) + ";\n")
    shutil.copy(ROOT / "src/img/favicon.png", OUT / "favicon.png"); shutil.copy(ROOT / "src/img/apple-touch-icon.png", OUT / "apple-touch-icon.png")

    # HOME -------------------------------------------------------------
    d = 0
    areas = "".join(f'<a class="area" href="{L("service-areas/"+z["slug"]+"/", d)}"><h3>{E(z["name"])}</h3><p>{E(z["places"])}</p></a>' for z in PRICING["zones"])
    body = f'''<section class="photohero"><div class="ph" style="background-image:url('{L('assets/img/hero-truck-wide.jpg', d)}')" role="img" aria-label="Champion roll-off truck delivering a dumpster in Los Angeles"><div class="phin">
<div class="kicker">Roll-off dumpsters · {SITE['region']}</div>
<h1>Dumpster rental in {SITE['region']}</h1>
<p class="lead">3 to 40 yard roll-off dumpsters delivered to your home, job site, event or production. Upfront prices by ZIP code, on-time drop-offs, and a real person on the phone every time.</p>
<div class="ctas"><a class="btn" href="{L('order/', d)}">Order online</a><a class="btn ghost" href="tel:{SITE['tel']}">Call / Text {SITE['phone']}</a></div>
{zipbox(d)}</div></div></section>
<div class="stripe"><div class="wrap"><div><b>5 sizes</b><span>3 to 40 yards</span></div><div><b>Price by ZIP</b><span>See it before you book</span></div><div><b>Local crew</b><span>{SITE['region']}</span></div><div><b>Real people</b><span>Call or text anytime</span></div></div></div>
<section class="band"><div class="wrap"><h2>Pick your dumpster size</h2><p class="lead">Not sure which one? Text us a photo of the project and we'll tell you — no paying for space you don't need.</p>{size_cards(d)}</div></section>
<section class="band steel"><div class="wrap"><h2>How it works</h2><p class="lead">From quote to haul-away in four steps.</p><div class="flow">
<div class="fstep"><div class="fart withticket" style="background-image:url('{L('assets/img/home/step-price.jpg', d)}')" role="img" aria-label="Two Champion roll-off trucks with loaded containers at the yard"><div class="ticket-mini"><span>ZIP</span><b>91401</b><span>25 yard</span><b class="price">{money(PRICING['zones'][0]['p'][3])}</b></div></div><div class="ftxt"><span class="fnum">1</span><h3>Get your price</h3><p>Enter your ZIP online or call. Pick a size and tell us what's going in it.</p></div></div>
<div class="fstep"><div class="fart withchat" style="background-image:url('{L('assets/img/home/step-confirm.jpg', d)}')" role="img" aria-label="Champion truck with a front-load bin strapped on, heading to a customer"><div class="bubble in">Is Tuesday morning OK for the drop?</div><div class="bubble out">Perfect, see you then!</div></div><div class="ftxt"><span class="fnum">2</span><h3>We confirm</h3><p>A real person calls or texts to confirm the details and delivery window.</p></div></div>
<div class="fstep"><div class="fart" style="background-image:url('{L('assets/img/home/step-deliver.jpg', d)}')" role="img" aria-label="Champion truck rolling a dumpster off at a home in Los Angeles"></div><div class="ftxt"><span class="fnum">3</span><h3>We deliver</h3><p>Your dumpster lands where you need it — driveway, job site or street.</p></div></div>
<div class="fstep"><div class="fart" style="background-image:url('{L('assets/img/home/step-haul.jpg', d)}')" role="img" aria-label="Champion truck hauling away a loaded roll-off dumpster"></div><div class="ftxt"><span class="fnum">4</span><h3>We haul it away</h3><p>Text us when you're done. We pick it up and handle disposal.</p></div></div>
</div></div></section>
<section class="band"><div class="wrap"><h2>Who we work with</h2><p class="lead">One local company for every kind of cleanup.</p><div class="tiles">
<a class="tile" href="{L('order/', d)}"><div class="timg" style="background-image:url(\'{L('assets/img/who/homeowners.jpg', d)}\')"></div><div class="tin"><span class="tk">Homeowners</span><h3>Cleanouts, remodels &amp; moves</h3><p>Garage and estate cleanouts, roofing and yard projects — with driveway-friendly sizes.</p></div></a>
<a class="tile" href="{L('order/', d)}"><div class="timg" style="background-image:url(\'{L('assets/img/who/contractors.jpg', d)}\')"></div><div class="tin"><span class="tk">Contractors</span><h3>Job sites that keep moving</h3><p>Construction and demo debris, low-boys for dirt and concrete, quick swap-outs on long jobs.</p></div></a>
<a class="tile" href="{L('order/', d)}"><div class="timg" role="img" aria-label="Champion roll-off dumpsters staged in a lot with the downtown LA skyline behind them" style="background-image:url(\'{L('assets/img/who/events.jpg', d)}\')"></div><div class="tin"><span class="tk">Events &amp; productions</span><h3>On time, on location</h3><p>Drop-offs and pickups around your call times, permits and tight LA locations.</p></div></a>
</div></div></section>
<section class="band navyband"><div class="wrap areawrap"><div><h2>Where we deliver</h2><p class="lead">Local pricing for every part of {SITE['region']} we serve. Tap an area to see its prices, or find your ZIP on the full map.</p>
<div class="arealist">{"".join(f'<a href="{L("service-areas/"+z["slug"]+"/", d)}"><i style="background:{ZONE_COLORS[i % len(ZONE_COLORS)]}"></i><span><b>{E(z["name"])}</b><small>From {money(min(z["p"]))}</small></span></a>' for i, z in enumerate(PRICING["zones"]))}</div>
<a class="btn" href="{L('service-areas/', d)}">Find my ZIP on the map</a></div>{mini_map(d)}</div></section>
<section class="band"><div class="wrap split"><div class="splitimg" style="background-image:url('{L('assets/img/home/loaded.jpg', d)}')" role="img" aria-label="Champion front-load truck on a hillside road"></div><div><h2>What can go in a dumpster?</h2><p class="lead">Most household, remodel and yard debris is fine. Hazardous materials are not.</p>
<div class="yesno"><div class="yes"><h3>Yes</h3><ul>{"".join(f"<li>{E(x)}</li>" for x in YES[:4])}</ul></div><div class="no"><h3>No</h3><ul>{"".join(f"<li>{E(x)}</li>" for x in NO[:4])}</ul></div></div>
<a class="btn line" href="{L('faq/', d)}#how-to-load" style="margin-top:18px">See how to load it</a> <a class="btn line" href="{L('faq/', d)}" style="margin-top:18px">Read the full FAQ</a></div></div></section>
<section class="ctaphoto" style="background-image:url('{L('assets/img/home/cta.jpg', d)}')"><div class="wrap"><h2>Ready when you are</h2><p>Talk to a real person — we answer our own calls and texts.</p>
<div class="ctas"><a class="btn white" href="tel:{SITE['tel']}">Call / Text {SITE['phone']}</a><a class="btn ghost" href="{L('order/', d)}">Order online</a></div></div></section>'''
    write("", page("", f"Dumpster Rental {SITE['region']} | {SITE['name']}",
        f"Roll-off dumpster rental in {SITE['region']}: 3, 6, 10, 25 & 40 yard dumpsters with upfront prices by ZIP code. Order online or call/text {SITE['phone']}.",
        body, d, schema=[schema_business()]))

    # SIZES ------------------------------------------------------------
    d = 1
    rows = "".join(f'<tr><td>{s["y"]} yard</td><td>{E(s["dims"])}</td><td>{E(s["holds"])}</td><td>{E(s["wt"])}</td><td>{E(s["short"])}</td><td class="r">{money(FROM[i])}</td></tr>' for i, s in enumerate(SIZES))
    zrows = "".join(f'<tr><td><a href="{L("service-areas/"+z["slug"]+"/", d)}">{E(z["name"])}</a></td>' + "".join(f'<td class="r">{money(p)}</td>' for p in z["p"]) + f'<td class="r">{money(z["perTon"])}</td></tr>' for z in PRICING["zones"])
    body = f'''{crumb([("Sizes & prices", "")], d)}<section class="pagehead"><div class="wrap"><h1>Dumpster sizes &amp; prices</h1>
<p class="lead">Five roll-off sizes, from a 3-yard for a closet cleanout to a 40-yard for full demolition. Every price includes delivery, pickup, {PRICING['incDays']} rental days and disposal up to the weight limit.</p></div></section>
<section style="padding-bottom:40px"><div class="wrap">{size_cards(d, link=False, folder="sizes/photo", alt="dumpster delivered by")}</div></section>

<section class="band steel"><div class="wrap"><h2>Price by area</h2><p class="lead">Your price depends on where the dumpster is going. Find your area below, or <a href="{L('order/', d)}">enter your ZIP code</a>.</p>
<div class="scroll"><table><thead><tr><th>Area</th>{"".join(f'<th class="r">{s["y"]} yd</th>' for s in SIZES)}<th class="r">Overweight /ton</th></tr></thead><tbody>{zrows}</tbody></table></div></div></section>
<section class="band"><div class="wrap"><h2>Compare sizes</h2><p class="lead">Dimensions are approximate.</p>
<div class="scroll"><table><thead><tr><th>Size</th><th>Dimensions (L × W × H)</th><th>Holds</th><th>Weight</th><th>Best for</th><th class="r">From</th></tr></thead><tbody>{rows}</tbody></table></div></div></section>
<section class="band steel"><div class="wrap grid2"><div><h2>Heavy materials? Use the 10-yard low-boy</h2><div class="prose">
<p>Dirt, concrete, asphalt, rock and brick are too heavy for a standard dumpster. Our 10-yard low-boy has short walls for easy loading and holds up to 10 tons of clean, inert material.</p>
<p>Mixing trash into a heavy load means it has to be disposed of as mixed debris, which costs more. Keep it clean and we'll keep your price down.</p></div></div>
<div class="card"><h3>What affects your price</h3><p><b>Size and material.</b> Bigger containers and heavy debris cost more to haul and dispose of.</p><p><b>Weight over the limit.</b> Billed from the scale ticket at {per_ton_text()}.</p><p><b>Extra time.</b> {money(PRICING['extraWeek'])} for each extra week beyond the first {PRICING['incDays']} days — just text us.</p></div></div></section>
{cta(d)}'''
    write("dumpster-sizes-prices/", page("dumpster-sizes-prices/", f"Dumpster Sizes & Prices | 3–40 Yard Roll-Offs | {SITE['short']}",
        f"Compare 3, 6, 10, 25 and 40 yard roll-off dumpsters: dimensions, weight limits and prices by area across {SITE['region']}.", body, d, active="dumpster-sizes-prices/"))

    # SERVICE AREAS HUB -----------------------------------------------
    hub = "".join(f'<div class="card"><h3><a href="{L("service-areas/"+z["slug"]+"/", d)}" style="color:inherit">{E(z["name"])}</a></h3><p>{E(z["places"])}.</p><p><b>From {money(min(z["p"]))}</b> · {len(z["zips"])} ZIP code{"s" if len(z["zips"])!=1 else ""}</p></div>' for z in PRICING["zones"])
    body = f'''<section class="maphero"><div class="wrap">{crumb([("Service areas", "")], d).replace('class="wrap crumb"','class="crumb"')}
<h1>Where we deliver</h1><p class="lead">Roll-off dumpsters across {SITE['region']}. Enter your ZIP code and we'll show you exactly where you are — and what it costs.</p>
{service_map(d)}</div></section>
<section class="band steel"><div class="wrap"><h2>Prices by area</h2><div class="grid2" style="align-items:stretch">{hub}</div>
<p class="lead" style="margin-top:28px">Don't see your area? Call or text <a href="tel:{SITE['tel']}">{SITE['phone']}</a> — we may still be able to help.</p></div></section>{cta(d)}'''
    write("service-areas/", page("service-areas/", f"Dumpster Rental Service Areas | {SITE['region']} | {SITE['short']}",
        f"Roll-off dumpster delivery across {SITE['region']}: the San Fernando Valley, Burbank, Glendale, Pasadena, Hollywood, Central LA, the Westside and Santa Monica.", body, d, active="service-areas/"))

    # AREA PAGES ------------------------------------------------------
    d = 2
    for zi, z in enumerate(PRICING["zones"]):
        others = "".join(f'<a class="area" href="{L("service-areas/"+o["slug"]+"/", d)}"><h3>{E(o["name"])}</h3></a>' for o in PRICING["zones"] if o is not z)
        faq = [(f"Do I need a permit for a dumpster in {z['name']}?", "Not if it sits on your driveway or private property. A dumpster on a public street usually needs a city permit. Getting it is the customer's responsibility, but we're happy to tell you whether your spot is likely to need one."),
               (f"How much is a dumpster in {z['name']}?", f"Prices in {z['name']} start at {money(min(z['p']))} for a 3-yard and include delivery, pickup and {PRICING['incDays']} days. See every size in the table above.")]
        body = f'''{crumb([("Service areas", "service-areas/"), (z["name"], "")], d)}
<section class="hero"><div class="wrap"><div><div class="kicker">Local dumpster rental</div><h1>Dumpster rental in {E(z["name"])}</h1>
<p class="lead">Roll-off dumpsters from 3 to 40 yards, delivered to {E(z["places"])}.</p>
<div class="ctas"><a class="btn" href="{L('order/', d)}">Order online</a><a class="btn ghost" href="tel:{SITE['tel']}">Call / Text {SITE['phone']}</a></div>{zipbox(d)}</div><div class="art"><img class="areaphoto" src="{L("assets/img/areas/" + z["photo"], d)}" alt="Champion roll-off dumpster on a job in {E(z['name'])}" width="1200" height="900"></div></div></section>
<section class="band"><div class="wrap grid2" style="align-items:start"><div class="prose"><h2>Your local dumpster company</h2>{"".join(f"<p>{E(p)}</p>" for p in z["intro"])}</div>
<div class="card"><h3>{E(z["name"])} prices</h3><div class="scroll" style="margin-top:10px"><table><tbody>{"".join(f'<tr><td>{s["y"]} yard</td><td>{E(s["short"])}</td><td class="r"><b>{money(z["p"][i])}</b></td></tr>' for i, s in enumerate(SIZES))}</tbody></table></div>
<p style="margin-top:12px;font-size:15px;color:var(--mut)">Includes delivery, pickup and {PRICING['incDays']} days. Weight over the limit: {money(z['perTon'])} per ton.</p>{'<p class="sample">Sample prices shown for preview.</p>' if SAMPLE_PRICES else ''}</div></div></section>
<section class="band steel"><div class="wrap"><h2>ZIP codes we serve in {E(z["name"])}</h2><div class="zips">{"".join(f"<span>{c}</span>" for c in z["zips"])}</div></div></section>
<section class="band"><div class="wrap"><h2>Dumpster sizes</h2>{size_cards(d, prices=z["p"])}</div></section>
<section class="band steel"><div class="wrap"><h2>Questions about {E(z["name"])}</h2>{"".join(f"<details><summary>{E(q)}</summary><p>{E(a)}</p></details>" for q, a in faq)}
<h3 style="margin-top:36px">Other areas we serve</h3><div class="grid3">{others}</div></div></section>{cta(d)}'''
        fs = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}
        write(f"service-areas/{z['slug']}/", page(f"service-areas/{z['slug']}/", f"Dumpster Rental {z['name']} | {SITE['short']}",
            f"Roll-off dumpster rental in {z['name']} from {money(min(z['p']))}. 3–40 yard dumpsters delivered to {z['places'].split(',')[0]} and nearby. Call or text {SITE['phone']}.",
            body, d, schema=[schema_business(), fs], active="service-areas/"))

    # RENTAL TERMS ------------------------------------------------------
    d = 1
    fees = "".join(f"<li>{x}</li>" for x in [
        "Base rental fee: the price shown for your size and area at checkout.",
        f"Included rental period: {PRICING['incDays']} days. Each extra week: {money(PRICING['extraWeek'])}.",
        "Weight included: " + "; ".join(f"{s['y']} yard {tons_text(s['tons']).replace('Up to ', 'up to ').replace(' included', '')}" for s in SIZES) + ".",
        f"Over tonnage: {per_ton_text()} (the rate for your area is shown at checkout).",
        "3 and 6 yard dumpsters: no concrete or dirt."])
    secs = "".join(f"<h2>{n}. {E(h)}</h2><p>{E(t)}</p>" for n, (h, t) in enumerate(AGR["sections"], start=3))
    body = f'''{crumb([("Rental terms", "")], d)}<section class="pagehead"><div class="wrap"><h1>Dumpster rental agreement</h1>
<p class="lead">Every Champion rental is covered by these terms. Questions? Call or text <a href="tel:{SITE['tel']}">{SITE['phone']}</a> — or read the plain-English version in our <a href="{L('faq/', d)}">FAQ</a>.</p></div></section>
<section style="padding-bottom:60px"><div class="wrap"><div class="terms"><p class="tver">{SITE['name']} · {AGR['version']} rental agreement</p>
<h2>1. Dumpster &amp; Rental Details</h2><p>Your dumpster size, delivery address, delivery date and any requested pickup date are the ones in your order.</p>
<h2>2. Fees &amp; Payment Terms</h2><ul>{fees}</ul>{secs}
<h2>Credit Card Authorization</h2><p>{E(CARD_AUTH)}</p>
<h2>Non-Payment, Overages &amp; Refused Pickup</h2>{"".join(f"<p>{E(x)}</p>" for x in AGR["non_payment"])}
<h2>Customer Acknowledgment</h2><p>{E(AGR["acknowledgment"])}</p></div></div></section>{cta(d)}'''
    write("rental-terms/", page("rental-terms/", f"Dumpster Rental Agreement & Terms | {SITE['short']}",
        f"The rental terms for every {SITE['name']} roll-off dumpster: rental period, prohibited materials, weight, cancellations and fees.", body, d))

    # FAQ ---------------------------------------------------------------
    d = 1
    fs = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQS]}
    body = f'''{crumb([("FAQ", "")], d)}<section class="pagehead"><div class="wrap"><h1>Dumpster rental questions, answered</h1><p class="lead">The questions we hear most. Don't see yours? Call or text <a href="tel:{SITE['tel']}">{SITE['phone']}</a>.</p></div></section>
<section style="padding-bottom:50px"><div class="wrap"><div class="yesno"><div class="yes"><h3>Yes — this can go in</h3><ul>{"".join(f"<li>{E(x)}</li>" for x in YES)}</ul></div><div class="no"><h3>No — keep these out</h3><ul>{"".join(f"<li>{E(x)}</li>" for x in NO)}</ul></div></div></div></section>
{LOADSIM.replace('__POSTER__', L('assets/img/sizes/photo/25-yard.jpg', d)).replace('__WT__', E(json.dumps({str(x['y']): tons_text(x['tons']) for x in SIZES})))}<section class="band steel"><div class="wrap">{"".join(f'<h2 class="faqh">{E(t)}</h2>' + "".join(f"<details><summary>{E(q)}</summary><p>{E(a)}</p></details>" for q, a in g) for t, g in FAQ_GROUPS)}</div></section>{cta(d)}<script type="module" src="{L('assets/loadsim3d.js', d)}"></script>'''
    write("faq/", page("faq/", f"Dumpster Rental FAQ & What Can Go in a Dumpster | {SITE['short']}",
        f"What can and can't go in a roll-off dumpster, rental length, weight limits, permits and pricing — answered by {SITE['name']}.", body, d, schema=[fs], active="faq/"))

    # CONTACT -----------------------------------------------------------
    body = f'''{crumb([("Contact", "")], d)}<section class="pagehead"><div class="wrap"><h1>Contact us</h1><p class="lead">The fastest way to reach us is a call or text. Prefer to write? Send a message and we'll get back to you.</p></div></section>
<section style="padding-bottom:70px"><div class="wrap grid2" style="align-items:start">
<form name="contact" method="POST" action="{L('thank-you/', d)}" data-netlify="true" netlify-honeypot="bot-field" class="card">
<input type="hidden" name="form-name" value="contact"><p class="hp"><label>Leave this empty <input name="bot-field"></label></p>
<label for="c-name">Name</label><input id="c-name" name="name" required autocomplete="name">
<label for="c-phone">Phone</label><input id="c-phone" name="phone" type="tel" required autocomplete="tel">
<label for="c-email">Email</label><input id="c-email" name="email" type="email" autocomplete="email">
<label for="c-msg">How can we help?</label><textarea id="c-msg" name="message" rows="5" required></textarea>
<button class="btn" type="submit" style="margin-top:16px">Send message</button></form>
<div class="card"><h3>Call or text</h3><p style="font:800 34px 'Barlow Condensed',sans-serif;color:var(--ink);margin-top:8px"><a href="tel:{SITE['tel']}" style="color:inherit;text-decoration:none">{SITE['phone']}</a></p>
<p>You'll reach our team directly — not a call center.</p><h3 style="margin-top:22px">Ready to book?</h3><p>See your price and request a dumpster in about a minute.</p><a class="btn" href="{L('order/', d)}" style="margin-top:10px">Order online</a></div></div></section>'''
    write("contact/", page("contact/", f"Contact {SITE['name']} | Dumpster Rental {SITE['region']}",
        f"Call or text {SITE['phone']} or send us a message about a roll-off dumpster rental in {SITE['region']}.", body, d, active="contact/"))

    # ORDER -------------------------------------------------------------
    order_css = '''<style>
.ord{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:28px;align-items:start;padding-bottom:70px}
.step{border:2px solid var(--line);border-radius:10px;padding:22px;margin-bottom:16px;background:#fff}
.step h2{font-size:26px;display:flex;gap:12px;align-items:center;margin-bottom:10px}
.n{width:34px;height:34px;border-radius:50%;background:var(--red);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:20px;flex:none}
.step.lock{opacity:.45;pointer-events:none}
.zip{display:flex;gap:10px;flex-wrap:wrap}.zip input{max-width:210px;font-size:22px;font-weight:700;letter-spacing:.05em}
.szs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.sz{border:2px solid var(--line);border-radius:10px;padding:14px;background:#fff;text-align:left;cursor:pointer;color:var(--ink);font:inherit;display:flex;flex-direction:column;gap:4px}
.sz[aria-pressed=true]{border-color:var(--red);background:#f0f2f4;box-shadow:inset 0 0 0 1px var(--red)}.sz[disabled]{opacity:.4;cursor:not-allowed}
.sz .y{font:800 32px/1 "Barlow Condensed",sans-serif}.sz .y small{font-size:16px;color:var(--mut)}
.sz .u{font-size:14px;color:var(--mut);min-height:42px}.sz .p{font:800 24px "Barlow Condensed",sans-serif}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{border:2px solid var(--line);background:#fff;color:var(--ink);border-radius:30px;padding:9px 15px;font:500 16px Barlow,sans-serif;cursor:pointer;min-height:44px}
.chip[aria-pressed=true]{border-color:var(--red);background:#f0f2f4;color:var(--redd);font-weight:700}
.g2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
.note{font-size:15px;color:var(--mut);margin-top:8px}
.ticket{position:sticky;top:96px;background:var(--ink);color:#fff;border-radius:12px;padding:24px;border-top:8px solid var(--red)}
.ticket h3{font-size:24px;margin:0 0 10px;text-transform:uppercase}
.ticket .row{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px dashed rgba(255,255,255,.2);font-size:16px}
.ticket .row span:first-child{color:#aab2ba}.ticket .row span:last-child{text-align:right;font-weight:600}
.stamp{display:inline-block;border:2px solid #aeb8c6;color:#aeb8c6;font:800 16px "Barlow Condensed",sans-serif;text-transform:uppercase;padding:3px 10px;border-radius:4px;transform:rotate(-3deg);transform-origin:left;margin:0 0 12px 3px}
.total{display:flex;justify-content:space-between;align-items:baseline;margin-top:14px}.total b{font:800 clamp(36px,5vw,48px) "Barlow Condensed",sans-serif}
.ticket .btn{width:100%;margin-top:14px}.ticket .btn[disabled]{opacity:.45;cursor:not-allowed}
.ticket .fine{font-size:14px;color:#aab2ba;margin:10px 0 0}
.done h2{color:#fff;font-size:34px;margin:4px 0 10px}.done .btn{width:auto;margin-right:8px}.done .btn.line{color:#fff!important;box-shadow:inset 0 0 0 2px #fff}
.ordhero{position:relative;background:var(--navyd) center 60%/cover no-repeat;color:#fff;padding:clamp(46px,7vw,90px) 0 clamp(40px,6vw,70px);margin-bottom:28px}
.ordhero::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,22,52,.93) 0%,rgba(5,22,52,.8) 40%,rgba(5,22,52,.2) 80%)}
.ordhero .wrap{position:relative}.ordhero h1{color:#fff;margin:0}.ordhero .lead{color:#dbe3ee;max-width:560px;margin:14px 0 18px}
.ordperks{list-style:none;display:flex;flex-wrap:wrap;gap:8px;padding:0;margin:0}.ordperks li{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25);border-radius:30px;padding:6px 14px;font-weight:600;font-size:15px}
.sz .pic{display:block;aspect-ratio:8/5;background:#fff center/contain no-repeat;margin:-6px -6px 6px;border-radius:6px}
.g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px}
.step details.more{margin-top:12px;border:0;padding:0}.more summary{font:600 16px Barlow,sans-serif;color:var(--navy);padding:6px 0 6px 22px;border:0}.more summary::after{left:0;right:auto;top:2px;font-size:20px}.more textarea{margin-top:6px}
.agree{display:grid;gap:10px;margin-top:14px}.agree label{display:flex;gap:10px;align-items:flex-start;font-size:15px;font-weight:400;line-height:1.45;cursor:pointer;margin:0}.agree input{width:20px;height:20px;flex:none;margin-top:2px;accent-color:var(--navy)}
.paybox{border:1px solid var(--line);background:#f7f9fb;border-radius:10px;padding:16px}
.paylogo{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;color:#2f6b3a;margin-bottom:8px}
.cardf{height:46px;border:2px solid var(--line);border-radius:8px;background:#fff;padding:0 12px;display:flex;align-items:center;color:#98a2ad;font-size:16px}
.cardf iframe{width:100%;height:42px;border:0}
.tpic{background:#fff center/contain no-repeat;aspect-ratio:8/5;border-radius:8px;margin:0 0 14px}
.done .ref{font:700 15px Barlow,sans-serif;color:#aab2ba}
.paid{display:inline-block;background:#1f7a3a;color:#fff;font:800 16px "Barlow Condensed",sans-serif;text-transform:uppercase;padding:4px 12px;border-radius:4px;margin-bottom:10px}
@media(max-width:880px){.ord{grid-template-columns:minmax(0,1fr)}.ticket{position:static}}
@media(max-width:560px){.g2{grid-template-columns:minmax(0,1fr)}.g3{grid-template-columns:1fr 1fr}.g3>div:last-child{grid-column:1/-1}.zip input{max-width:none}}
</style>'''
    PAY = CFG.get("payments", {})
    pay_on = bool(PAY.get("online_payments") and PAY.get("stax_web_payments_token"))
    ocfg = json.dumps({"pay": pay_on, "token": PAY.get("stax_web_payments_token", "") if pay_on else "", "fn": "/.netlify/functions/charge",
                       "img": {s["y"]: L(f"assets/img/sizes/{s['y']}-yard.jpg", d) for s in SIZES}})
    body = f'''{crumb([("Order online", "")], d)}<section class="ordhero" style="background-image:url('{L('assets/img/order/header.jpg', d)}')"><div class="wrap"><h1>Order a dumpster</h1>
<p class="lead">See your price by ZIP, pick a size and pay securely online. A real person still calls or texts to confirm your delivery window.</p>
<ul class="ordperks"><li>Delivery &amp; pickup included</li><li>{PRICING['incDays']} days included</li><li>Secure card payment</li></ul>{'<p class="sample">Sample prices shown for preview — replace before launch.</p>' if SAMPLE_PRICES else ''}</div></section>
<div class="wrap ord">
<form id="orderform" name="order" method="POST" data-netlify="true" netlify-honeypot="bot-field" novalidate>
<input type="hidden" name="form-name" value="order"><p class="hp"><label>Leave this empty <input name="bot-field"></label></p>
<input type="hidden" name="area" id="f-zone"><input type="hidden" name="size" id="f-size"><input type="hidden" name="quoted-price" id="f-price"><input type="hidden" name="material" id="f-material"><input type="hidden" name="placement" id="f-placement">
<section class="step"><h2><span class="n">1</span>Where's it going?</h2><label for="zip">Delivery ZIP code</label>
<div class="zip"><input id="zip" name="zip" inputmode="numeric" maxlength="5" placeholder="91401" autocomplete="postal-code"><button type="button" class="btn" id="chk">Check price</button></div><div id="zmsg" aria-live="polite"></div></section>
<section class="step lock" id="s2"><h2><span class="n">2</span>Pick a size</h2><div class="szs" id="sizes"></div><label>What's going in it?</label><div class="chips" id="mats"></div><p class="note" id="matnote"></p></section>
<section class="step lock" id="s3"><h2><span class="n">3</span>Delivery</h2>
<div class="g2"><div><label for="d1">Delivery date</label><input type="date" id="d1" name="delivery-date"></div><div><label for="addr">Street address</label><input id="addr" name="address" autocomplete="address-line1" placeholder="1234 Main St"></div></div>
<div class="g2"><div><label for="city">City</label><input id="city" name="city" autocomplete="address-level2" placeholder="Van Nuys"></div><div><label>Where should we place it?</label><div class="chips" id="place"></div></div></div><p class="note" id="plnote"></p></section>
<section class="step lock" id="s4"><h2><span class="n">4</span>Your details</h2>
<div class="g2"><div><label for="nm">Full name</label><input id="nm" name="name" autocomplete="name"></div><div><label for="ph">Mobile phone</label><input id="ph" name="phone" type="tel" autocomplete="tel"></div></div>
<label for="em">Email (for your receipt)</label><input id="em" name="email" type="email" autocomplete="email">
<details class="more"><summary>Add a note for the driver</summary><textarea id="nt" name="notes" rows="3" placeholder="Gate code, tight driveway, overhead wires…"></textarea></details></section>
<section class="step lock" id="s5"><h2><span class="n">5</span>Payment</h2>
<div class="paybox"><div class="paylogo"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 1 4 4v6c0 5.5 3.4 10.7 8 12 4.6-1.3 8-6.5 8-12V4l-8-3zm-1.2 15.2-4-4 1.4-1.4 2.6 2.6 5.6-5.6 1.4 1.4-7 7z"/></svg>Secure checkout · processed by Stax</div>
<label>Card number</label><div class="cardf" id="card-number"></div>
<div class="g3"><div><label for="cmo">Exp. month</label><select id="cmo"></select></div><div><label for="cyr">Exp. year</label><select id="cyr"></select></div><div><label>CVV</label><div class="cardf" id="card-cvv"></div></div></div>
<p class="note" id="paynote"></p></div>
<div class="agree"><label><input type="checkbox" id="agree1" name="agreed-to-rental-agreement" value="yes"> <span>I've read and agree to the <a href="{L('rental-terms/', d)}" target="_blank" rel="noopener">rental agreement</a>, and I'm the property owner or authorized to act for the owner.</span></label>
<label><input type="checkbox" id="agree2" name="card-authorization" value="yes"> <span>{E(CARD_AUTH)}</span></label></div>
<input type="hidden" name="agreement-version" value="{AGR['version']}"><input type="hidden" name="agreed-at" id="f-agreedat"><input type="hidden" name="stax-customer-id" id="f-cust"><input type="hidden" name="stax-payment-method-id" id="f-pm">
<input type="hidden" name="payment-status" id="f-paystat"><input type="hidden" name="transaction-id" id="f-txn"><input type="hidden" name="order-ref" id="f-ref"></section>
</form><aside class="ticket" id="ticket" aria-live="polite"></aside></div>
<script>window.ORDERCFG={ocfg};</script>{'<script src="https://staxjs.staxpayments.com/staxjs-captcha.js"></script>' if pay_on else ''}<script src="{L('assets/pricing.js', d)}"></script><script src="{L('assets/order.js', d)}"></script>'''
    write("order/", page("order/", f"Order a Dumpster Online | Prices by ZIP Code | {SITE['short']}",
        f"See your dumpster rental price by ZIP code and request delivery in about a minute. 3–40 yard roll-offs across {SITE['region']}.", body, d, extra_head=order_css, active="order/"))

    # THANK YOU + 404 ---------------------------------------------------
    body = f'''<section class="pagehead"><div class="wrap"><h1>Thanks — message received</h1><p class="lead">We'll get back to you shortly. Need us sooner? Call or text <a href="tel:{SITE['tel']}">{SITE['phone']}</a>.</p><p><a class="btn" href="{L('', d)}">Back to home</a></p></div></section>'''
    write("thank-you/", page("thank-you/", f"Thank You | {SITE['short']}", "Thanks for contacting us.", body, d, noindex=True))
    body404 = lambda dd: f'''<section class="pagehead"><div class="wrap"><h1>Page not found</h1><p class="lead">That page doesn't exist — but we can still get you a dumpster.</p><p><a class="btn" href="{L('', dd)}">Go to home</a> <a class="btn line" href="{L('order/', dd)}">Order online</a></p></div></section>'''
    write("404.html", page("404.html", f"Page Not Found | {SITE['short']}", "Page not found.", body404(0), 0, noindex=True))

    # SEO + NETLIFY FILES ----------------------------------------------
    paths = ["", "dumpster-sizes-prices/", "order/", "service-areas/"] + [f"service-areas/{z['slug']}/" for z in PRICING["zones"]] + ["faq/", "rental-terms/", "contact/"]
    (OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>{SITE['domain']}/{p}</loc></url>\n" for p in paths) + "</urlset>\n")
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE['domain']}/sitemap.xml\n")
    print("built", MODE, "->", OUT)

build()
