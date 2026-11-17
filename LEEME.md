# Infinix Enciende la Esperanza

## Puesta en marcha
1. Supabase > SQL Editor: pega `supabase.sql` y pulsa Run (borra y recrea las tablas; solo antes del lanzamiento).
2. Netlify > Project configuration > Environment variables: SUPABASE_URL, SUPABASE_SERVICE_KEY y ADMIN_PASSWORD (la clave del panel, mínimo 8 caracteres, mejor larga).
3. Sube TODO a GitHub en un solo commit (un commit = un deploy).
4. Archivos tuyos: `public/assets/xboy.png` (la gaita ya viene en `public/assets/gaita.mp3`).
5. Cartas: `herramientas/convertir-cartas.html` -> genera `cartas.json` -> reemplaza `netlify/functions/cartas.json`.
6. Panel: tu-sitio.netlify.app/admin.html (mensaje, redes, fechas, sorteo, lista de registrados).

## Registro
Obligatorio: nombre, teléfono y correo.
Opcional (van juntos, los tres o ninguno): modelo, IMEI (15 dígitos, se valida con el dígito verificador) y día de compra.
Quien los llena y compró desde la fecha de premios (por defecto 1 de diciembre de 2026, se cambia en el panel) entra al sorteo de premios grandes.
Un IMEI solo puede registrarse una vez.

## Prueba con 1.999 participantes
1. Ejecuta `supabase.sql` (deja todo limpio).
2. Ejecuta `pruebas/supabase-prueba-1999.sql`: crea 1.999 personas ficticias (correo `pruebaNNNN@prueba.test`) que ya decoraron el árbol.
3. En tu página regístrate tú: serás la persona 2000. Al decorar se enciende la última luz y la estrella.
4. Intenta registrar a otra persona: debe avisar que se completaron los cupos.
5. Antes del lanzamiento ejecuta `pruebas/supabase-limpiar-prueba.sql` (borra todos los registros; conserva tu configuración y las cartas).
