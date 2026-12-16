import json
import pathlib
import re

import httpx

RAIZ = pathlib.Path(r"C:\Users\yokar\OneDrive\Desktop\MYTHOS")
DATOS = RAIZ / "data"
IMG = RAIZ / "web" / "img"
CAB = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131 Safari/537.36"}

cat = json.loads((DATOS / "catalogo.json").read_text(encoding="utf-8"))
locales = {x["slug"] for x in cat}

oficial = sorted(set(re.findall(
    r'href="/cursos/([a-z0-9\-]{3,60})"',
    httpx.get("https://ed.team/cursos", timeout=90, headers=CAB).text)))
nuevos = [s for s in oficial if s not in locales]
print("nuevos:", len(nuevos), nuevos)

agregados = []
with httpx.Client(timeout=90, headers=CAB, follow_redirects=True) as c:
    for slug in nuevos:
        try:
            r = c.get("https://ed.team/cursos/" + slug)
            if r.status_code != 200:
                print("  salto", slug, r.status_code)
                continue
            h = r.text
            nombre = (re.findall(r"<title>Curso:\s*([^|<]{2,120})", h) or [slug])[0].strip()
            og = re.findall(r'og:image" content="([^"]+)"', h)
            uuid = ""
            if og:
                m = re.search(r"/courses/(?:original|big)/([a-f0-9\-]{36}\.(?:png|jpg|jpeg|webp))", og[0])
                if m:
                    uuid = m.group(1)
            if uuid and not (IMG / uuid).exists():
                ir = c.get("https://edteam-media.s3.amazonaws.com/courses/big/" + uuid)
                if ir.status_code == 200:
                    (IMG / uuid).write_bytes(ir.content)
            salida = {"slug": slug, "nombre": nombre, "id": None, "imagen": uuid,
                      "clases": [], "pendiente": True, "fuente": "ed.team"}
            (DATOS / (slug + ".json")).write_text(json.dumps(salida, ensure_ascii=False, indent=1),
                                                  encoding="utf-8")
            cat.append({"id": None, "name": nombre, "picture": uuid, "slug": slug, "visible": True})
            agregados.append(slug)
        except Exception as e:
            print("  error", slug, type(e).__name__)

(DATOS / "catalogo.json").write_text(json.dumps(cat, ensure_ascii=False, indent=1), encoding="utf-8")
print("agregados:", len(agregados), "| catalogo ahora:", len(cat))
