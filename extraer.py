import asyncio
import base64
import json
import pathlib
import sys

import httpx

BASE = "https://edteam-sooty.vercel.app"
RAIZ = pathlib.Path(r"C:\Users\yokar\OneDrive\Desktop\MYTHOS")
DATOS = RAIZ / "data"
IMG = RAIZ / "web" / "img"
CAB = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Referer": BASE + "/"}


async def main():
    limite = asyncio.Semaphore(6)
    async with httpx.AsyncClient(timeout=60, headers=CAB, follow_redirects=True) as c:
        r = await c.get(BASE + "/api/content/todos_cursos")
        r.raise_for_status()
        catalogo = json.loads(base64.b64decode(r.json()["payload"]).decode("utf-8"))
        catalogo = [x for x in catalogo if x.get("visible") and x.get("slug")]
        (DATOS / "catalogo.json").write_text(json.dumps(catalogo, ensure_ascii=False, indent=1), encoding="utf-8")
        print("catalogo:", len(catalogo), flush=True)

        hechos = {"ok": 0, "vacio": 0, "error": 0, "img": 0}

        async def curso(item):
            slug = item["slug"]
            async with limite:
                try:
                    rr = await c.get(BASE + "/api/content/url_cursos/" + slug)
                    if rr.status_code != 200:
                        hechos["error"] += 1
                        return
                    datos = json.loads(base64.b64decode(rr.json()["payload"]).decode("utf-8"))
                    datos["name"] = item.get("name")
                    clases = []
                    for cl in datos.get("classes", []):
                        temas = []
                        for s in cl.get("subjects", []) or []:
                            temas.append({"titulo": s.get("title"), "duracion": s.get("duration"),
                                          "token": (s.get("video_url") or "").rsplit("/", 1)[-1] or None,
                                          "vivo": bool(s.get("stream_token"))})
                        clases.append({"orden": (cl.get("class") or {}).get("class_order"),
                                       "titulo": (cl.get("class") or {}).get("title"),
                                       "descripcion": (cl.get("class") or {}).get("description"),
                                       "semana": (cl.get("class") or {}).get("week_at"),
                                       "temas": temas})
                    salida = {"slug": slug, "nombre": item.get("name"), "id": item.get("id"),
                              "imagen": item.get("picture"), "clases": clases}
                    (DATOS / (slug + ".json")).write_text(json.dumps(salida, ensure_ascii=False, indent=1),
                                                          encoding="utf-8")
                    hechos["vacio" if not any(t["temas"] for t in clases) else "ok"] += 1
                except Exception:
                    hechos["error"] += 1

                pic = item.get("picture")
                if pic and not (IMG / pic).exists():
                    try:
                        ir = await c.get("https://edteam-media.s3.amazonaws.com/courses/big/" + pic)
                        if ir.status_code == 200:
                            (IMG / pic).write_bytes(ir.content)
                            hechos["img"] += 1
                    except Exception:
                        pass

        await asyncio.gather(*(curso(x) for x in catalogo))
        print("fin:", json.dumps(hechos), flush=True)
        (DATOS / "resumen.json").write_text(json.dumps(hechos), encoding="utf-8")


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
