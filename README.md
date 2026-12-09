# QuizPulse (`kahoot-quiz-app`)

Aplicación web de cuestionarios en tiempo real tipo Kahoot, con modo multijugador por sala, modo solitario, listas/carpetas, favoritos, importación/exportación y tema claro/oscuro.

## Stack Tecnológico

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Socket.IO Client, Lucide React.
- **Backend:** Node.js 22, Express 4, TypeScript, Socket.IO 4, Prisma 6, MariaDB / MySQL, Zod, JWT, bcryptjs.
- **Testing:** Vitest, Supertest.
- **Infraestructura:** Docker, Docker Compose, GitHub Actions CI.

## Funcionalidades

- **Cuestionarios:** Creación y edición con imagen de portada, etiquetas, visibilidad (`PUBLIC` / `PRIVATE`) y orden de preguntas (`SEQUENTIAL` / `RANDOM`).
- **Tipos de pregunta:** Opción única (`SINGLE_CHOICE`), opción múltiple (`MULTIPLE_CHOICE`) y emparejamiento (`MATCHING`), con límite de tiempo y puntaje configurable.
- **Multijugador en tiempo real:** Salas con código PIN vía Socket.IO (`/host/:quizId` y `/join`), tabla de posiciones entre preguntas y podio final.
- **Modo solitario:** Práctica individual con seguimiento de intentos (`/solo/:quizId`).
- **Organización:** Favoritos, listas/carpetas (`/folders`, `/folders/:id`), perfiles de usuario (`/profile`) e importación/exportación de cuestionarios.
- **Subida de imágenes:** Almacenamiento local servido desde `/uploads`.

## Estructura del Proyecto

```text
kahoot-quiz-app/
├── client/                 # Frontend React + Vite + Tailwind
├── server/                 # Backend Express + Socket.IO + Prisma
│   ├── prisma/             # Esquema Prisma (MySQL / MariaDB)
│   ├── src/                # Rutas REST, auth, realtime y lógica de juego
│   ├── tests/              # Tests de integración con Vitest y Supertest
│   └── .env.example        # Plantilla de variables de entorno para desarrollo local
├── .github/workflows/      # CI (build + Prisma + tests con MySQL 8)
├── Dockerfile              # Build multi-stage (cliente + servidor en un contenedor)
├── docker-compose.yml      # Despliegue en producción (puerto 4000)
└── deploy.sh               # Script de actualización y reconstrucción en servidor
```

## Desarrollo Local (Red Local)

Todas las PCs en la red local pueden conectarse directamente a la base de datos MariaDB compartida del servidor (`192.168.18.2:3306`).

1. **Clonar el repositorio y copiar el `.env`:**
   ```bash
   cp server/.env.example server/.env
   ```
   El archivo `server/.env.example` ya incluye la configuración compartida:
   ```env
   PORT=4000
   DATABASE_URL="mysql://kahoot:kahoot_quiz_2026@192.168.18.2:3306/kahoot_quiz"
   JWT_SECRET="kahoot-quiz-homelab-secret-2026"
   ```

2. **Instalar dependencias y generar Prisma Client:**
   ```bash
   npm install
   npm install --prefix client
   npm install --prefix server
   cd server && npx prisma generate && cd ..
   ```

3. **Levantar entorno de desarrollo:**
   ```bash
   npm run dev
   ```
   - Frontend (Vite): `http://localhost:5173` (con proxy hacia `/api`, `/uploads` y `/socket.io`).
   - Backend (API + Socket.IO): `http://localhost:4000`.

4. **Ejecutar tests:**
   > **Nota:** `server/tests/game.test.ts` limpia las tablas en `beforeAll`, por lo que debe ejecutarse con un `DATABASE_URL` apuntando a una base de datos de pruebas separada, nunca contra la BD compartida.
   ```bash
   DATABASE_URL="mysql://root:root@127.0.0.1:3306/kahoot_quiz_test" npm test
   ```

## Despliegue en Docker y Automatización

- **URL en red local:** `http://192.168.18.2:4000`
- **Healthcheck:** `GET /api/health` → `{"ok":true}`
- **Contenedor:** `kahoot-quiz-app` en `/DATA/AppData/kahoot-quiz-app`
- **Flujo de ramas:**
  - `develop`: rama de trabajo para nuevas funcionalidades y pruebas.
  - `main`: rama de producción.
- **CI/CD:**
  - `.github/workflows/ci.yml` valida build y tests en cada `push` o `pull_request` hacia `main` y `develop`.
  - El servidor cuenta con el timer `kahoot-auto-deploy.timer` (`/home/dxos/scripts/kahoot-auto-deploy.sh`), que consulta `origin/main` cada 60 segundos y ejecuta `deploy.sh` (`docker compose up -d --build`) automáticamente cuando `main` recibe nuevos commits o PRs mergeados.
