-- ============================================================
-- Infinix Enciende la Esperanza - LIMPIAR LA PRUEBA
-- Borra TODOS los registros (los 1.999 de prueba y también los tuyos de prueba).
-- Conserva la configuración (mensaje, redes, fecha de premios...) y el mazo de cartas.
--
-- ÚSALO SOLO ANTES DEL LANZAMIENTO. Con gente real registrada NO lo ejecutes.
-- ============================================================
truncate table participants restart identity;

-- Comprobación (debe mostrar 0 | 0)
select (select count(*) from participants) as registrados,
       (select count(*) from participants where turn is not null) as con_decoracion;
