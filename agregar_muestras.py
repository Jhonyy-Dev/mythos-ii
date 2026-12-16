import json
import pathlib
import re

import httpx

D = pathlib.Path(r"C:\Users\yokar\OneDrive\Desktop\MYTHOS_II\data")
I = pathlib.Path(r"C:\Users\yokar\OneDrive\Desktop\MYTHOS_II\web\img")
CAB = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131 Safari/537.36"}

hechos = 0
with httpx.Client(timeout=90, headers=CAB, follow_redirects=True) as c:
    for f in list(D.glob("*.json")):
        if f.name == "catalogo.json":
            continue
        d = json.loads(f.read_text(encoding="utf-8"))
        if not d.get("pendiente"):
            continue
        slug = d["slug"]
        try:
            h = c.get("https://ed.team/cursos/" + slug).text
        except Exception as e:
            print("error", slug, type(e).__name__)
            continue

        demo = re.search(r'\\"demoVideo\\":\\"([^"\\]+)', h)
        titulo = re.search(r'\\"firstLessonTitle\\":\\"([^"\\]{2,120})', h)
        if not demo:
            print("sin demo:", slug)
            continue

        og = re.findall(r'og:image" content="([^"]+)"', h)
        uuid = ""
        if og:
            m = re.search(r"/courses/(?:original|big)/([a-f0-9\-]{36}\.(?:png|jpg|jpeg|webp))", og[0])
            if m:
                uuid = m.group(1)
                if not (I / uuid).exists():
                    ir = c.get("https://edteam-media.s3.amazonaws.com/courses/big/" + uuid)
                    if ir.status_code == 200:
                        (I / uuid).write_bytes(ir.content)

        d["imagen"] = uuid or d.get("imagen")
        d["clases"] = [{"orden": 1, "titulo": "Clase de muestra", "descripcion": "", "semana": 1,
                        "temas": [{"titulo": (titulo.group(1) if titulo else "Bienvenida"), "duracion": "",
                                   "token": demo.group(1), "vivo": True}]}]
        f.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
        hechos += 1
        print("ok", slug)

print("con muestra:", hechos)
