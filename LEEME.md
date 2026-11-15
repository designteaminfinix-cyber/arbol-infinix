# Árbol de Navidad Infinix

1. **Supabase (gratis):** crea un proyecto → SQL Editor → pega `supabase.sql` → Run.
2. **Netlify:** sube esta carpeta con GitHub o con Netlify CLI (`netlify deploy --prod`). Las funciones se despliegan solas.
3. **Variables de entorno en Netlify:** `SUPABASE_URL` y `SUPABASE_SERVICE_KEY` (pega la clave secreta `sb_secret_...` de Supabase; nunca va en el código público).
4. **Cartas:** edita `netlify/functions/cartas.json` (250 textos; 15 con `"regalo": true`). No cambies el orden después de lanzar.
5. **XBOY:** guarda tu PNG como `public/assets/xboy.png` (fondo transparente).
6. **Redes:** pega los enlaces en `SOCIAL` al inicio de `public/app.js`.
7. Prueba local: `netlify dev`.
Ver registrados y ganadores: Supabase > Table Editor > `participants` (la columna `card_idx` indica la carta; `gift_sent` sirve para marcar los regalos entregados).
