# Auditoría con oráculo independiente (2ª auditoría) — Pax Renaissance

Ejecutar: `node audit/oracle.js [partidas=40] [semilla=1] [política=mix]` · variables `ONLY=n`, `MAXSTEPS`, `DUMP=1` (vuelca el estado de la primera violación en /tmp), `NOBANK=1`, `MUTATE=<mutante>` y `ALLMUT=1` (prueba de mutación completa).

Módulos: `oracle.js` (carga del motor, conservación, preparación C1–C7), `oracle_rules.js` (victoria L, legalidad de primer nivel, Comprar/Vender/Ferias/Refresco), `oracle_ops.js` (Ops F, Batallas J/K/F9, datos de cartas), `oracle_run.js` (partidas, informe, mutaciones, LÍMITES).
El oráculo recalcula lo esperado desde el TEXTO del reglamento/FAQ sin reutilizar código del motor, con una réplica «sombra» sin refresco de mercado para comparar cada acción.

## Qué verifica
C1–C7 preparación · D1 acciones por turno · D2 refresco · E1 compra (coste, florín a la otra línea si el hueco está vacío, Tamaño de Mano) · E3 venta (2/4 florines, Damas solteras por FAQ) · E5 ferias · G1–G6 beneficios, piratas, levas, bancarrota · L1–L6 victorias (`canWin` ↔ oráculo) y desempates · F2 Comercio, F5 Someter, F6 Votación (coste y mayoría), F7 Corsario, F8 Asedio, F9 Campaña (coste) · J1/J2/K1 atacantes y defensores de cada Batalla, éxito/derrota y número de bajas · conservación de florines, piezas y cartas en cada jugada · legalidad de movimientos de primer nivel.

## Fallos reales del motor corregidos
1. **E1** (compra con hueco en el mercado): el florín se ponía en el hueco vacío; ahora va a la carta de esa columna en la otra línea y cuenta como «alimentada» (E1).
2. **G6** (bancarrota): el florín del emporio que no cobra el iniciador desaparecía del juego (rompía la conservación); ahora vuelve a China.

## Falsos positivos del oráculo (corregidos en el oráculo)
G4 (reserva de piezas agotada dentro de la misma feria), D2 (florines en huecos), E3 con Monopolio del Alumbre (`alum2`), Alfiles que no luchan en la Revuelta, habilidades `urban`/`buffer` en Batallas (también en `ab[]` de cartas de expansión), D1 con acciones gratuitas.
**Decisión mantenida:** las Damas solteras se pueden vender (REGLAS.md, FAQ-Dama2; las FAQ mandan sobre el libro). Un primer intento de aplicar sólo E3 al pie de la letra se revirtió.

## Mutaciones (13, todas detectadas)
fairBankrupt, buyCost, sellValue, battleWin, handLimit, refreshFlip, patronTie, imperial, piratePay, voteCost, repressGain, campaignCost, comet → `ALLMUT=1 node audit/oracle.js`.

## Límites (incluidos también dentro del oráculo, LIM-1…LIM-13, con su contador)
Iconos/texto de cartas sin OCR · habilidades spice2x/renown/urban/rhodes/buffer en feria y Batalla · reserva de piezas agotada · florines sobre huecos del mercado · columna vacía en las dos líneas · empate total de Patronazgo · efecto de Impuestos por marco · batallas no clasificables · rango de Alumbre · IA/UI/vídeo/PDF fuera del alcance.

## Rendimiento
200 partidas ≈ 17 s (≈21 600 jugadas); sin avisos SLOW. Semillas 1–13 × 200 partidas: 0 violaciones.
