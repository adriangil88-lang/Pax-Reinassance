# Revisión de reglas — Pax Renaissance (88 pruebas automáticas, todas OK)

| Regla | Qué se comprueba | Estado |
|---|---|---|
| C1 | mapa 2×5; Estados Pontificios y Mamelucos comienzan teocráticos | probada |
| C1b | emporios en quiebra: Tombuctú y Novgorod (negros), Islas de las Especias (blanco) | probada |
| C2 | cada banca recibe su concesión inicial (Fugger 1-2, Medici 6-7, Coeur 8-9, Marchionni 0-5) | probada |
| C3 | cada jugador: 10 cubos (9 tras la concesión inicial) | probada |
| C4 | una pieza en cada capital; Constantinopla (Bizancio) con tres | probada |
| C5 | mazos: 14 cartas (12 + 2 cometas) en el fondo y 4 por jugador encima | probada |
| C6 | mercado: 6 cartas por línea, la de coste cero bocabajo | probada |
| C7 | florines iniciales 3,4,5,6 desde el primer jugador; Fugger va primero | probada |
| D1 | dos acciones por turno y después pasa al siguiente jugador | probada |
| D1b | compra/jugar/vender se pueden hacer dos veces; ops y feria una vez | probada |
| D1c | puedes saltarte una acción (pasar) aunque haya otras jugadas | probada |
| D2 | refrescar: las cartas se desplazan a la izquierda con sus florines y se repone | probada |
| D2b | si una carta bocarriba llega a coste cero se vuelve bocabajo | probada |
| E1 | coste = columna; 1 florín en cada carta de la izquierda; recibe florines de la carta comprada | probada |
| E1b | Tamaño de Mano 2: no se puede comprar con dos cartas en la mano | probada |
| E1c | no se puede comprar una carta que ha recibido un florín este turno | probada |
| E1d | cometa: se descarta y activa una carta de Victoria a elección | probada |
| E1e | si un hueco del mercado está vacío se paga la carta de la otra línea en esa columna (coste = columna) | probada |
| E2 | carta del Este → extremo derecho del muestrario; del Oeste → izquierdo (la última jugada queda al exterior) | probada |
| E2.2a | Agente Caballo/Torre: ciudad a elección; si está ocupada se Somete pagando 1 florín (sin importar el icono) | probada |
| E2.2b | Agente Peón: cubo en frontera; si hay concesión rival paga 1 florín; no sobre Pirata; no sobre la propia | probada |
| E2.2c | Agente Pirata: frontera de mar; elimina sin coste lo que hubiera | probada |
| E2.2d | Alfil: se pone en la propia carta o en cualquier carta con la misma Ubicación (también ajena); Dieta de Worms | probada |
| E2.3 | Hombre de paja: se puede actuar contra piezas propias (someter el propio cubo para ganar un florín) | probada |
| E3 | vender carta de la mano da 2 florines; del muestrario descarta Piezas; pareja coronada = 4 | probada |
| E3b | vender del muestrario devuelve piezas (Siervos y Alfil) y el Imperio vuelve al mazo | probada |
| E4 | una Op por carta y por acción de Ops; el Este y el Oeste son acciones distintas | probada |
| F2 | comercio: 1 florín de cualquier carta de la línea (incluida la de feria) | probada |
| F1 | inquisidor: mueve un Alfil a carta adyacente; Dieta de Worms elimina ambos; pacificación elimina una pieza sometida | probada |
| F1b | un Alfil no puede entrar en la Carta de Jugador (no cruza de Este a Oeste) | probada |
| F1c | un Alfil silencia las Ops no religiosas y las Habilidades de su carta (el Prestigio no) | probada |
| F3 | decapitar: objetivo con la misma Ubicación; no a sí misma; si el objetivo es un Imperio la carta actuante se elimina (Asesino) | probada |
| F4 | impuestos: el dueño de la concesión paga 1 florín o la pierde; después pone una Leva en ese Imperio; no si saturado | probada |
| F4b | impuestos: no se puede si el Imperio está saturado | probada |
| F5 | someter: retira Pieza del mapa (en la Ubicación), gana 1 florín, queda Sometida en el Imperio (o se descarta si no está en juego) | probada |
| F5b | someter: con el Imperio en juego la pieza pasa a ser Sometida de ese Imperio | probada |
| F6 | votar: coste = piezas sometidas; mayoría estricta de concesiones; contra rival → Rey propio | probada |
| F6b | votar contra el propio Rey crea una República (hombre de paja) | probada |
| F7 | corsario: mueve un Pirata del color del icono entre fronteras de mar de la ubicación; elimina lo que haya | probada |
| F7b | corsario: no puede mover a frontera ocupada por Pirata del mismo color | probada |
| F8 | asedio: elimina Torre, Caballo o Pirata de cualquier color en la ubicación | probada |
| F9 | campaña: cuesta 1 florín por Caballo atacante; todos atacan; victoria → Vasallo + concesión | probada |
| G1 | beneficios = florines de la carta + 1 (2 jug.) o 2 (3-4 jug.); el que convoca recibe 1 florín del emporio | probada |
| G3 | ejemplo del libro 1: 2 beneficios, concesión amarilla Bizancio/Hungría → 1 iniciador + 1 amarillo; sólo Bizancio recluta Leva | probada |
| G3b | ejemplo 2: 3 beneficios → llega a Otomanos; la concesión azul recoge el último; Levas en Bizancio, Hungría y Otomanos (no Mamelucos) | probada |
| G3c | pirata en la ruta se lleva 1 florín a China | probada |
| G4 | Leva: una Pieza del color y forma de la Ciudad elegida; imperio saturado no recibe | probada |
| G5 | si los beneficios se agotan en el emporio (viaje corto) no hay Levas | probada |
| G6 | bancarrota: el que convoca no recibe el florín del emporio | probada |
| G2 | feria occidental: ruta blanca desde Trebizonda; tras cambio, desde Islas de las Especias | probada |
| H1 | Ruta de las Especias: exige 1 Prestigio de Descubrimiento (sin contar la carta jugada); mueve el disco blanco a Trebizonda | probada |
| H1b | cambio en el comercio: las Piezas del emporio que se tapa son Sometidas inmediatamente | probada |
| H1c | las Levas y los Agentes no pueden ir a un emporio tapado | probada |
| I1 | coronación: Dama + Rey del mazo en cruz, +concesión opcional; sólo imperios indicados y aún en el mazo | probada |
| I1b | coronación sólo con Imperio aún en el mazo | probada |
| I1c | si se descarta la Dama el Rey no se descarta; si se descarta el Rey, la Dama también | probada |
| I2 | Dama soltera: va bajo la carta de jugador (no es del muestrario) y su Prestigio cuenta al final | probada |
| J1 | conspiración: atacantes = Agentes Caballo/Torre de la carta + Caballos/Torres sometidos + Piratas fronterizos; defensores = Clase Dominante; éxito con ≥1 superviviente | probada |
| J1b | conspiración: los Siervos (cubos) sometidos no atacan; sí Caballos/Torres sometidos | probada |
| J2 | revuelta: Agentes (incluidos cubos) + Siervos + concesiones del jugador + piratas de cualquier color; no caballos/torres sometidos | probada |
| J2b | revuelta victoriosa contra imperio del mazo: lo coge como Rey + concesión opcional | probada |
| J2c | revuelta contra el Rey propio crea República (hombre de paja) | probada |
| J3 | derrota: no hay Cambio de Régimen y se pierden tantos atacantes como defensores | probada |
| K1 | guerra de religión: sólo si hay Herejes (regla sangrienta); atacantes del color + caballos adyacentes | probada |
| K1b | Piezas Sometidas no luchan en una guerra de religión; caballos adyacentes del mismo color sí atacan | probada |
| K2 | cruzada victoriosa: Cambio de Régimen (la carta se vuelve a su otra cara) | probada |
| L4 | victoria imperial: ≥3 Reyes más (2 jug.) / ≥2 más (3-4 jug.) | probada |
| L5 | globalización: 2 concesiones más y más Descubrimiento | probada |
| L6 | renacimiento: más Repúblicas y 2 Leyes más | probada |
| L3 | santa: supremacía religiosa (alfiles y piezas en teocracias) y más Prestigio de esa religión | probada |
| L2 | victoria de Patrocinio al agotarse los mazos: más Prestigio de Patrocinio (desempate: florines) | probada |
| E6 | declarar victoria: acción; sólo con carta de victoria activa y condiciones cumplidas | probada |
| M3 | antorcha (expansión): declarar esa victoria cuesta 2 acciones para todos | probada |
| CH1 | conspiración: el jugador elige qué atacantes pierde cuando hay varias opciones | probada |
| CH2 | emancipación: el jugador elige dónde se coloca cada pieza liberada | probada |
| CH3 | supervivientes: el jugador elige dónde se asientan | probada |
| FAQ-Vasallo | Vasallo y Soberano son dos cartas distintas para Alfiles: un Alfil en el Vasallo no silencia al Soberano y se queda al liberarse | probada |
| FAQ-Dama | Damas solteras: su Prestigio cuenta para Patrocinio, Santa, Globalización y Renacimiento (L2,L3,L5,L6) | probada |
| FAQ-Dama2 | una dama soltera se puede vender (E3) por 2 florines y no cuenta para apostasía | probada |
| FAQ-G3 | feria sin concesiones en la ruta: 1 florín al iniciador y Levas a lo largo de toda la ruta | probada |
| FAQ-K1 | un Pirata hereje en una frontera cuenta para la regla sangrienta | probada |
| FAQ-F6 | votar contra la propia República restaura un Rey | probada |
| GL-Soberano | Vasallo: la carta del Rey vencido va bajo el conquistador; Damas y Vasallos del vencido se descartan | probada |
| GL-Intra | campaña Intra-Soberano: sin Cambio de Régimen (el Soberano contra su Vasallo) | probada |
| GL-Vasallo | un Vasallo no puede hacer campaña contra su Soberano | probada |
| CR-Rescate | cartas con «Vende esta carta por 4» (Conquistadores, Cem, Robo de la Corona, Reichskrone): 4 florines también vendidas desde la mano (4ª auditoría) | probada |
| GL-Régimen | cambio de régimen propio: un Vasallo pasa como República a la posición más exterior de su lado; al girar un Soberano se descartan sus Vasallos y Damas (4ª auditoría) | probada |
| GL-Gestión | Gestión de Piezas: si no quedan Piezas se retiran de Sometidas o del mapa | probada |
| GL-Adyacente | Imperios adyacentes: comparten frontera o están en diagonal | probada |
| GL-Estado Tampón | Estado Tampón anula la adyacencia Portugal–Francia | probada |

## Aclaraciones de las FAQ / reglamento vivo (aplicadas)

- Vasallo y Soberano son dos cartas distintas para Ops y para mover/silenciar con Alfiles (glosario VASSAL). Ahora cada Vasallo ocupa su propia casilla y conserva su Alfil.
- Damas solteras: su Prestigio cuenta en L2, L3, L5 y L6 (no en el Imperial); se pueden vender (E3); no cuentan para la apostasía.

## Puntos aún por interpretación

- Cartas promo 301–305: el fabricante dice que se mezclan en los mazos sin reglas extra; su texto solo está en la carta, inferido de las imágenes.

## Corregido en esta revisión

- Siempre se puede pasar una acción.
- E1: carta con florín no comprable ese turno.
- H1: cambio de comercio somete las piezas del emporio tapado.
- El jugador elige bajas atacantes, asentamiento de supervivientes y colocación de emancipados.