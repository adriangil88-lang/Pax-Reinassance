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

---
# 3ª auditoría — oráculo nº 3 (`audit/oracle3.js`)

`node audit/oracle3.js [partidas=60] [semilla=1]` · `ALLMUT=1` (12 mutantes) · `DUMP=1`.
**Fuente independiente nueva:** las ayudas del módulo VASSAL (`Pax_Renaissance_5_vmod.zip`: tax, siege, corsair, inquisitor, behead, vote, campaign, trade shift, coronation, regime change, battles…) y los metadatos de las 147 cartas de mazo del módulo (`audit/vmod_cards.json`: nombre, Ubicación, mazo), además del reglamento. El oráculo enumera por su cuenta las jugadas legales de cada marco y las compara con `PR.moves`.

## Qué cubre (todo lo que la 2ª auditoría dejó como límite verificable)
- **Datos de cartas (LIM-1):** 147/147 cartas coinciden con el módulo en nombre, mazo y expansión; Ubicación coincide en 146 (la restante, *The Last Knight*, es un error de metadatos del módulo: la imagen card050 y DATA dicen Sacro Imperio, verificado a ojo).
- **Ops (F1–F9):** conjuntos exactos de objetivos legales de Comercio, Asedio, Impuestos, Someter, Votación, Decapitación, Campaña y Corsario; efectos (florines, Dieta de Worms, Pacificación, Asesino, impuesto pagar/someter + Leva).
- **Agentes (E2):** destinos legales de Alfil, Caballo/Torre, Pirata y Cubo; coste de desplazar (1 florín a China, la pieza queda Sometida).
- **Variantes de jugar una carta:** Coronación (Rey sin dueño), Cambio de Comercio (H1, Prestigio de Descubrimiento sin contar la carta jugada), Apostasía (M2) y bombas de Batalla (según atacantes/defensores del oráculo).
- Habilidades de expansión `syncW`/`syncA` (los Alfiles no silencian) modeladas en el oráculo.

## Resultado
Sin fallos nuevos del motor: 8+ semillas × 200 partidas con 0 violaciones; 12 mutantes detectados (apoNoop, shiftSpice, shiftNoPrestige, taxPay, agentDisplace, corsairSame, siegeNoPirate, commerceNoTake, campaignSelf, beheadSelf, inquisitorPac, taxCityFree).
Falsos positivos del oráculo corregidos: reserva de piezas agotada (Leva por impuesto, desplazar con Agente), Hermetismo/Humanismo, apostasía sin efecto, nº de discos negros.

## Discrepancias módulo ↔ libro (documentadas, el motor sigue el libro)
1. Someter: el módulo dice «mismo color y tipo»; el libro sólo «tipo».
2. Votación: el módulo dice «no puede ser Vasallo»; el libro no lo dice.
3. Marca `coin` de Someter: irrelevante (F5 da siempre 1 florín).

## Límites (LIM3-1…7, dentro del oráculo)
Contenido exacto de iconos sin fuente textual · Ops con `twoops`/`cipher` · Ops de los Imperios (DATA.KINGS/REPUB) · marcas «mar» de las Fronteras · IA/UI/vídeo/PDF.

---
# 4ª auditoría — oráculo nº 4 (`audit/oracle4.js`)

`node audit/oracle4.js [partidas=60] [semilla=1]` · `ALLMUT=1` (20 mutantes, lista `MUTANTS4` en oracle.js).
**Fuente independiente nueva:** el texto IMPRESO en las imágenes de las cartas del módulo (leídas una a una: 31 cartas de expansión con habilidad + 3 antorchas), la ayuda de feria/vender/victoria y el glosario «Regime Change» del módulo.
Además de partidas IA/aleatorias con siembra (cada jugador recibe una carta con habilidad en mano o muestrario, con concesiones en las rutas), hay escenarios dirigidos (400 ferias, 600 batallas, 500 cambios de régimen).

## Qué cubre
- **N0** tabla de habilidades y antorchas de las 34 cartas vs DATA · **N1** valor de venta (Rescate ×4, pareja coronada) · **N2** feria con concesiones dobles (Cabo de Buena Esperanza, Renombre) y bancarrota fuera · **N3** recuentos de victoria (repúblicas con Academia/Epicureísmo, Ley con Patronazgo, Concesiones con Astronomía) y coste de 2 acciones con antorcha · **N4** límite de mano/compra · **N5** Fortificaciones y Galeras (acción gratuita) · **N6** Dos Ops · **N7** Contrarreforma y Maquiavelismo · **N8** Batallas con Urbanización, Rodas y Estado Tampón (modelo propio de atacantes/defensores) · **N9** marcas de mar de las 13 Fronteras · **N10** Cambio de Régimen (tomar, girar, Vasallo) · **N11** marcos de concesión y colocación tras el cambio.

## Fallos reales del motor corregidos (2)
1. **Rescate (`sell4`: Conquistadores, Cem, Robo de la Sagrada Corona, Reichskrone):** vendidas desde la MANO daban 2 florines; el texto de la carta dice «Vende esta carta por 4». Ahora 4 en mano (en muestrario sigue valiendo si no está silenciada por un Alfil). El oráculo 1 compartía el mismo error (E3) y se corrigió también.
2. **Cambio de régimen al girar un imperio propio:** (a) un Vasallo girado no pasaba a la posición exterior de su lado (el glosario dice «como República a su posición más exterior») porque su casilla propia se trataba como soberano; (b) al girar un Soberano los Vasallos no se descartaban (el glosario: «descartar Damas y Vasallos con sus fichas»). Corregido en `PR.regime`.

## Falsos positivos del oráculo corregidos
Prestigio de Reyes/Repúblicas es una lista; antorchas de cartas base (231/249/258) añadidas a la tabla tras leer sus imágenes; acción gratuita de la feria se observa por el contador de acciones (el marco ya se cierra); el lado del muestrario de un Vasallo es el de su Soberano.

## Límites (LIM4-1…9, dentro del oráculo con contador)
Tabla de habilidades transcrita a mano (cartas 247, 303, 305 sin imagen) · concesiones ×2 acumulables (suma ×3 vs producto ×4: ambiguo, el motor suma) · feria en bancarrota (la cubre el oráculo 1) · marcas de mar contrastadas por muestreo de píxeles (1-2 y 3-8 con poca agua en el borde) · objetivos exactos de Ops ajenas con Criptografía/Dos Ops · Urbanización sólo para el que inicia la batalla (ambiguo) · batallas con reserva agotada (sólo la defensa) · IA/UI/PDF.

## Resultado
Semillas 1–12 × 300 partidas: 0 violaciones; 20/20 mutantes detectados; oráculos 1–3 y sus mutantes sin regresión. ≈ 5 s por 300 partidas (oráculo 4).

---
# 5ª auditoría — oráculo nº 5 (`audit/oracle5.js`)

`node audit/oracle5.js [partidas=60] [semilla=1]` · `ALLMUT=1` (6 mutantes, `MUTANTS5`). Reutiliza de oracle3 sólo el enumerador de Ops (ahora exportable, con parámetro de propietario) y añade fuentes nuevas.
**Fuentes independientes nuevas:** las imágenes de las 20 cartas de Imperio del módulo (`card015…024_e/_r`), el glosario (Gestión de Piezas, Fronteras de Mar) y la regla G3 (sólo las Concesiones en Fronteras de Mar cobran).

## Límites cerrados
- **LIM3-5** (Ops de Imperios): prestigios de los 10 Reyes y de las 10 Repúblicas, Votación/Comercio y su lado (E/O) = imágenes (Q0). Coincide todo; Reyes = sólo Campaña.
- **LIM3-6 / LIM4-4** (marcas de mar): las 13 Fronteras; todas las de las rutas comerciales son de mar (incluidas 1-2 y 3-8, que dudaba) y las 4 que ninguna ruta cruza no lo son (Q1).
- **LIM3-4** (Criptografía / Dos Ops): conjunto EXACTO de Ops legales por marco, con y sin Criptografía (Ops políticas = iconos púrpura: Decapitar, Impuestos, Someter, Votar, de muestrarios ajenos y sólo Oeste) (Q3: ≈9 000 comprobaciones).
- **LIM-4/5, LIM4-9** (reserva agotada): Gestión de Piezas (Sometidas antes que el mapa; sin Piezas no se obtiene) en 600 escenarios (Q2).
- **LIM4-3** (feria en bancarrota con Cabo de Buena Esperanza / Renombre): 400 escenarios (Q4).

## Resultado
Sin fallos nuevos del motor: semillas 1–9 × 300 partidas, 0 violaciones; 6/6 mutantes detectados; oráculos 1, 3 y 4 sin regresión.
Nueva discrepancia módulo↔libro documentada: religión suprema (el módulo cuenta Piezas «en juego», el libro «en sus Teocracias»; el motor sigue el libro).

## Límites que quedan (LIM5-1…7, dentro del oráculo)
Prestigios «ninguno» de Reyes sin icono · «política» de Criptografía definida por iconos · elección de la posición del mapa que se retira en Gestión de Piezas · ambigüedades de concesiones dobles y Urbanización · promos 247/303/305 sin imagen · IA/UI/PDF.

---
# 6ª auditoría — oráculo nº 6 (`audit/oracle6.js`)

`node audit/oracle6.js [partidas=40] [semilla=1]` · `ALLMUT=1` (6 mutantes, `MUTANTS6`) · `AIGAMES=n` partidas de IA.
**Ángulo nuevo: el contrato del motor** (los oráculos 1–5 verifican reglas; éste verifica que el motor sea fiable como base de guardar/cargar, red, deshacer y vídeo).

## Qué comprueba
- **R1** determinismo: misma semilla + mismas decisiones = misma partida (base del repaso en vídeo, la sincronía en red y el deshacer por reproducción).
- **R2** `PR.moves` no muta el estado y es estable · **R3** guardar/cargar (ida y vuelta JSON) a mitad de partida da las mismas jugadas y el mismo futuro.
- **R4** integridad en cada paso: sin cartas duplicadas, el número de cartas nunca sube, jugador activo y marcos válidos, florines enteros y no negativos.
- **R5** las IA fácil/media/difícil sólo eligen jugadas legales y no mutan el estado · **R6** las partidas terminan y nunca quedan sin jugadas · **R7** (informativo) jugadas manipuladas.

## Resultado
Sin fallos del motor (semillas 1–4, hasta 30 partidas + 9 de IA cada una; ≈ 15 s). 6/6 mutantes detectados. Dos aparentes fallos eran del oráculo y se corrigieron: China con saldo negativo es correcto (C7: «los florines no son un límite riguroso, se usan discos extra») y el total de cartas baja legítimamente (venta, feria, compra de cometa).

## Límites (LIM6-1…8, dentro del oráculo)
`PR.apply` no valida jugadas ilegales (la interfaz y la red las filtran con `PR.moves`; 93 de 229 manipulaciones se aceptan, 1 deja `PR.moves` roto) · determinismo sólo con rng inyectado (la IA usa `Math.random` por diseño) · rendimiento de la IA en móvil no medido · promos 247/301–305 sin fuente (ni imagen ni reglamento bgg210061) · ambigüedades abiertas (concesiones dobles, Urbanización) · deshacer/vídeo viven en `ui.js` (requieren DOM) y sólo se cubre su base determinista.
