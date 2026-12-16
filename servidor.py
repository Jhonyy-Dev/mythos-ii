"""Servidor local de MYTHOS: catalogo, cursos y proxy de video.

- Sirve la web desde web/
- /api/cursos arma el indice con conteos y duraciones reales
- /media/{token} pasa el reproductor pidiendolo con el Referer del origen
"""
import json
import pathlib
import re

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, HTMLResponse, Response

BASE = "https://edteam-sooty.vercel.app"
RAIZ = pathlib.Path(__file__).resolve().parent
DATOS = RAIZ / "data"
WEB = RAIZ / "web"
CAB = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Referer": BASE + "/"}

app = FastAPI(title="MYTHOS")
_cache = {}


def segundos(iso: str) -> int:
    """Las duraciones vienen como 0001-01-01T00:08:24Z: se lee la hora final."""
    if not iso:
        return 0
    m = re.search(r"T(\d{2}):(\d{2}):(\d{2})", iso)
    if m:
        h, mi, s = (int(x) for x in m.groups())
        return h * 3600 + mi * 60 + s
    return 0


def indice():
    if "cursos" in _cache:
        return _cache["cursos"]
    catalogo = json.loads((DATOS / "catalogo.json").read_text(encoding="utf-8"))
    salida = []
    for item in catalogo:
        archivo = DATOS / (item["slug"] + ".json")
        if not archivo.exists():
            continue
        d = json.loads(archivo.read_text(encoding="utf-8"))
        temas = [t for c in d["clases"] for t in c["temas"]]
        total = sum(segundos(t.get("duracion")) for t in temas)
        salida.append({"slug": item["slug"], "nombre": d.get("nombre") or item.get("name"),
                       "imagen": item.get("picture"), "clases": len(d["clases"]),
                       "creado": d.get("creado") or "",
                       "temas": len(temas), "segundos": total})
    salida.sort(key=lambda x: x["nombre"] or "")
    _cache["cursos"] = salida
    return salida


@app.get("/", response_class=HTMLResponse)
def portada():
    return (WEB / "index.html").read_text(encoding="utf-8")


@app.get("/curso/{slug}", response_class=HTMLResponse)
def curso(slug: str):
    if not (DATOS / (slug + ".json")).exists():
        raise HTTPException(404, "no existe")
    return (WEB / "curso.html").read_text(encoding="utf-8")


@app.get("/api/cursos")
def api_cursos():
    return {"total": len(indice()), "cursos": indice()}


@app.get("/api/curso/{slug}")
def api_curso(slug: str):
    archivo = DATOS / (slug + ".json")
    if not archivo.exists():
        raise HTTPException(404, "no existe")
    d = json.loads(archivo.read_text(encoding="utf-8"))
    temas = [t for c in d["clases"] for t in c["temas"]]
    d["total_temas"] = len(temas)
    d["segundos"] = sum(segundos(t.get("duracion")) for t in temas)
    return d



@app.get("/demo/{slug}")
def demo(slug: str):
    """Devuelve el reproductor de Vimeo con el Referer que Vimeo exige."""
    try:
        with httpx.Client(timeout=45, headers={"User-Agent": "Mozilla/5.0", "Referer": "https://ed.team/"}) as c:
            h = c.get("https://ed.team/cursos/" + slug).text
            m = re.search(r'\\"demoVideo\\":\\"([^"\\]+)', h)
            if not m:
                raise HTTPException(404, "sin muestra")
            vid = re.search(r"/external/(\d+)", m.group(1))
            if not vid:
                raise HTTPException(404, "sin muestra")
            p = c.get("https://player.vimeo.com/video/" + vid.group(1) + "?autoplay=1&muted=1&title=0&byline=0")
        return Response(p.content, media_type="text/html")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(502, "sin video")



@app.get("/video/{vid}")
def video(vid: str):
    """Reproductor de una leccion con el Referer que Vimeo exige."""
    try:
        with httpx.Client(timeout=45, headers={"User-Agent": "Mozilla/5.0", "Referer": "https://ed.team/"}) as c:
            r = c.get("https://player.vimeo.com/video/" + vid + "?autoplay=1&muted=1&title=0&byline=0")
        return Response(r.content, media_type="text/html")
    except Exception:
        raise HTTPException(502, "sin video")


@app.get("/media/{token}")
def media(token: str):
    try:
        with httpx.Client(timeout=40, headers=CAB, follow_redirects=True) as c:
            r = c.get(BASE + "/api/media/stream/" + token)
        return Response(r.content, media_type=r.headers.get("content-type") or "text/html")
    except Exception:
        raise HTTPException(502, "sin video")


@app.get("/img/{nombre}")
def imagen(nombre: str):
    archivo = WEB / "img" / nombre
    if not archivo.exists():
        raise HTTPException(404, "no existe")
    return FileResponse(archivo, headers={"Cache-Control": "public, max-age=604800"})


@app.get("/css/{nombre}")
def css(nombre: str):
    return FileResponse(WEB / "css" / nombre, media_type="text/css")


@app.get("/js/{nombre}")
def js(nombre: str):
    return FileResponse(WEB / "js" / nombre, media_type="application/javascript")
