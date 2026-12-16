# MYTHOS II

Biblioteca personal de cursos con reproductor de video integrado y catálogo navegable.

## Arranque local

```
python -m uvicorn servidor:app --host 0.0.0.0 --port 8099
```

Abre http://127.0.0.1:8099

## Despliegue

- Render: `render.yaml` (runtime python, plan free, healthcheck en `/`).
- Docker: `Dockerfile` con `PORT` configurable.

Datos en `data/` (330 JSON), portadas en `web/img/`.
