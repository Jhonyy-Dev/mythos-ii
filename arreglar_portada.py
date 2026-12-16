import json
import pathlib
import re

import httpx

D = pathlib.Path(r"C:\Users\yokar\OneDrive\Desktop\MYTHOS\data")
I = pathlib.Path(r"C:\Users\yokar\OneDrive\Desktop\MYTHOS\web\img")
CAB = {"User-Agent": "Mozilla/5.0"}

for f in list(D.glob("*.json")):
    if f.name == "catalogo.json":
        continue
    d = json.loads(f.read_text(encoding="utf-8"))
    if not d.get("pendiente") or d.get("imagen"):
        continue
    print("sin portada:", d["slug"])
    h = httpx.get("https://ed.team/cursos/" + d["slug"], timeout=60, headers=CAB).text
    og = re.findall(r'og:image" content="([^"]+)"', h)
    print(" og:", og[:1])
    if not og:
        continue
    m = re.search(r"/courses/[a-z]+/([a-f0-9\-]{36}\.(?:png|jpg|jpeg|webp))", og[0])
    if not m:
        continue
    r = httpx.get("https://edteam-media.s3.amazonaws.com/courses/big/" + m.group(1), timeout=60)
    print(" descarga:", r.status_code)
    if r.status_code == 200:
        (I / m.group(1)).write_bytes(r.content)
        d["imagen"] = m.group(1)
        f.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
        cat = json.loads((D / "catalogo.json").read_text(encoding="utf-8"))
        for x in cat:
            if x["slug"] == d["slug"]:
                x["picture"] = m.group(1)
        (D / "catalogo.json").write_text(json.dumps(cat, ensure_ascii=False, indent=1), encoding="utf-8")
