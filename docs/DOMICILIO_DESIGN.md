# Tlaco a domicilio: una lista, tus negocios de siempre, un solo viaje

Diseño de todas las pantallas: https://claude.ai/artifact/Pk3cCwzBwRwDpFt9aQ7cCd

> El número de pedido (318) y el código de entrega (4821) son distintos. El negocio y quien
> reparte ven el número; el código sólo lo ve el vecino y sólo él puede cerrar la entrega.

Versión 4 · Zonas: Xochitenco (Chimalhuacán) y Benito Juárez (Neza), con centro en Tacos Lupita: Amanecer Ranchero, entre Rosita Alvírez y La Texanita

## 1. Contexto

La gente compra el mandado en varios negocios de su colonia. Queremos que los vea en una URL, junte en una lista lo que necesita de cada uno y Tlaco se lo lleve. Para el negocio, aunque no sepa de tecnología, son ventas nuevas. Para Tlaco es la razón más fuerte para que un negocio se registre.

**Qué cambió con tus comentarios**

| Pediste | Queda así |
|---|---|
| Que el vecino vea sólo negocios dados de alta y cerca | Se quitó el directorio de INEGI y los votos. Sólo ve negocios de Tlaco |
| Si no encuentra el suyo, que diga cuál es | Botón **"¿Falta tu negocio?"**: lo escribe, nos llega y vamos a registrarlo |
| ¿`/cerca` sirve para SEO? | Poco. La principal será `/a-domicilio/chimalhuacan/xochitenco` (§7) |
| Ejemplos y visualización | §2 un pedido completo, §3 pantallas, §4 casos de uso, §5 casos de negocio |
| Sin fases | **Un solo lanzamiento con todo**, en las dos zonas (§10) |
| No cobrar nada por ahora | **Envío $0.** Si los productos suman $310, el vecino paga $310 (§6) |
| El repartidor gana sólo propinas | La propina es opcional y 100% suya. Al inicio reparten tú y tu familia |
| Si alguien quiere trabajar | **Lista para repartir** con una página que explica cómo se trabaja (§6) |
| El artifact con todo | Trae **todas** las pantallas y estados de este plan (§10) |

## 2. El ejemplo: la comida del sábado de Ana

Ana vive en Xochitenco. Le compra a Don Beto la despensa, a Doña Leti el pollo y a Pato las tortillas. Hoy camina a los tres, hace fila en cada uno y regresa cargando.

**12:40** Abre Tlaco en su celular y arma una sola lista:

| Negocio | Qué pide | Cuesta |
|---|---|---|
| Abarrotes Don Beto | 1 aceite, 1 kg de huevo | $92 |
| Pollería Doña Leti | 1 kg de pechuga | $130 |
| Tortillería Pato | 1 kg de tortilla | $24 |
| | **Productos, al precio del mostrador** | **$246** |
| | Envío | $0 |
| | **Ana paga** | **$246** |

**12:45** Elige "Efectivo, pago con $500". Tlaco confirma el pedido.
**12:50** Le toca a Luis, que vive a 4 cuadras y trae $1,000 de fondo.
**12:55** Don Beto ya tenía la bolsa lista: lo vio en su pantalla de Tlaco. Luis le paga $92.
**13:02** Doña Leti tocó "Sí tengo" en la liga que le llegó. Luis le paga $130.
**13:08** Pato no usa celular. Luis llega, pide 1 kg y paga $24. Las tortillas van al final para que lleguen calientes.
**13:15** Ana le da su código 4821 y $500. Luis le da $254 de cambio y ella le deja $15 de propina.

**A dónde fue cada peso**

```
Ana paga $246 ─┬─ $92  Don Beto     cobró al momento, $0 de comisión
               ├─ $130 Doña Leti    cobró al momento, $0 de comisión
               └─ $24  Pato         cobró al momento, $0 de comisión
Propina $15 ───── Luis, completa
Tlaco ─────────── $0 por ahora

Corte de Luis: $1,000 fondo − $246 compras + $246 cobro = $1,000
               entrega $1,000 y se queda sus $15. Cuadra.
```

**Su vecino Saúl pide distinto.** Vive en la misma calle, pero le compra el pollo a otra señora y va a otra tienda. En su pantalla, "Mis negocios" son los suyos. Nadie le cambia sus costumbres; sólo se ahorra la vuelta.

## 3. Cómo se ve

Son bocetos. Al aprobar el plan, lo primero es un **artifact con las pantallas reales** para tu visto bueno.

```
 VECINO 1 · Inicio            VECINO 2 · Negocio           VECINO 3 · Mi lista
┌──────────────────────┐    ┌──────────────────────┐    ┌──────────────────────┐
│ Tlaco                │    │ ‹  Pollería Doña Leti│    │ ‹  Mi lista          │
│ Xochitenco  (cambiar)│    │ 180 m · Abierto a 5pm│    │        $246          │
│ [ ¿Qué necesitas?  ] │    │ ♥ Es de mis negocios │    │ Don Beto         $92 │
│                      │    │                      │    │  1 aceite            │
│ Mis negocios         │    │ [foto] Pechuga       │    │  1 kg huevo          │
│ (Beto) (Leti) (Pato) │    │  ½ kg $65   1 kg $130│    │ Doña Leti       $130 │
│ [ Lo de siempre $246]│    │              [ − 1 +]│    │  1 kg pechuga        │
│                      │    │ [foto] Pierna y muslo│    │  Si no hay: llámame  │
│ Cerca de ti          │    │  1 kg $78     [ + ]  │    │ Pato             $24 │
│ Taquería Lupita 350 m│    │ [foto] Alitas        │    │ Envío             $0 │
│ Frutería Mary   400 m│    │  1 kg $95     [ + ]  │    │ (A domicilio)(Yo paso)│
│                      │    │                      │    │ (Efectivo)(Transfer.)│
│ ¿Falta tu negocio?   │    ├──────────────────────┤    │ (En línea)           │
│ [ Dinos cuál ]       │    │ Mi lista · 3 · $246 ›│    │ [       Pedir       ]│
└──────────────────────┘    └──────────────────────┘    └──────────────────────┘

 VECINO 4 · Seguimiento       NEGOCIO con celular          REPARTIDOR
┌──────────────────────┐    ┌──────────────────────┐    ┌──────────────────────┐
│ Tu pedido            │    │ Doña Leti            │    │ Turno abierto        │
│ Comprando · 2 de 3   │    │ Pedido Tlaco 318     │    │ Traes $908           │
│ ● Confirmado   12:45 │    │                      │    │ ✓ 1 Don Beto     $92 │
│ ● Don Beto     12:55 │    │ 1 kg de pechuga      │    │ ▶ 2 Doña Leti   $130 │
│ ◐ Doña Leti          │    │ $130                 │    │   1 kg pechuga       │
│ ○ Pato               │    │ Pasan en 10 min      │    │   ¿Cuánto costó? [  ]│
│ ○ En camino          │    │ y te pagan ahí       │    │   [No hay] [Comprado]│
│                      │    │                      │    │ ○ 3 Pato         $24 │
│ Código al recibir    │    │ [ No hay ][ Sí tengo]│    │ ○ Ana, a 600 m       │
│      4 8 2 1         │    │                      │    │   cobra $246, da $254│
└──────────────────────┘    └──────────────────────┘    └──────────────────────┘

 TÚ · Mapa de zonas (hexágonos)
┌────────────────────────────────────────────────────────────────────────────┐
│ Xochitenco · Abierta        ⬡ 3 neg.   ⬡ 6 neg.         Pedidos ahora    4  │
│                        ⬡ 2 neg.  ⬢ 9 neg.  ⬡ 4 neg.     En turno     2 pers.│
│                             ⬡ 1 neg.   ⬡ 0 neg. (!)     Nos piden registrar:│
│ Faltan: 1 frutería, 1 purificadora                      Pollería Mari (5)  │
│ ⬡ 0 negocios y 5 vecinos que piden uno: ve ahí mañana   Tortillas Chuy (3) │
└────────────────────────────────────────────────────────────────────────────┘
```

## 4. Casos de uso

**Vecino**

| Caso | Qué pasa |
|---|---|
| Primera vez | Da su ubicación, escribe su dirección o elige su colonia. Pone nombre y teléfono hasta que pide, sin contraseña. El primer pedido se confirma por llamada y tiene tope de $400; después sube a $700 |
| Repite | Toca **Lo de siempre**; si un precio cambió, lo ve antes de pedir |
| Lista programada | "Cada sábado a las 12". Un aviso le pide confirmar; nunca se compra solo |
| Pide para su mamá | Guarda dos direcciones y dice quién recibe y quién paga |
| Sólo evita la fila | Elige **Yo paso** y recoge en cada negocio, ya preparado |
| El pollo pesó más | Pidió 1 kg ($130) y salió en $136. Autorizó hasta 10%: paga $252 y lo ve en su liga. Si pasa del 10%, se le pregunta antes de comprar |
| No hay tortilla | Pasa lo que eligió: cambiar por parecido, quitarlo o llamarle. Paga sólo lo que llegó |
| Vive fuera de zona | Ve "Aún no llegamos a tu colonia" y deja su teléfono; su hexágono suma interés |
| Es muy noche | Ve el siguiente horario y puede dejar el pedido programado |

**¿Falta tu negocio?**

```
Vecino escribe:  "Pollería Mari · vende pollo · en Agrarismo, junto a la farmacia"
      ↓  llega a Prospección con su lugar en el mapa y cuántos vecinos la piden (5)
Tú la visitas:   "Doña Mari, 5 vecinos quieren pedirle por Tlaco"
      ↓  15 min: permiso, ubicación, horario, foto y de 10 a 20 productos
Ya aparece en la zona  →  a los 5 vecinos les avisamos "Ya está Pollería Mari"
```

Si dos vecinos escriben "Pollería Mari" y "pollos mary", el sistema sugiere que es la misma y tú las juntas. El negocio **no aparece ante nadie** hasta que lo registramos con su permiso.

**Negocio: tres niveles; el vecino los ve igual**

| Nivel | Ejemplo | Cómo se entera | Cómo cobra |
|---|---|---|---|
| 1. Acompañado | Pato, Tacos Lupita | No hace nada; el repartidor llega y compra | Efectivo al momento |
| 2. Con celular | Doña Leti | Liga sin contraseña: "Sí tengo" o "No hay" | Efectivo o transferencia |
| 3. Tlaco completo | Don Beto | Su tablero de Operaciones, que ya existe | Lo anterior, o en línea |

También puede pausar ("hoy no abro") y cambiar precios. El Nivel 1 le avisa al repartidor y él lo corrige ahí mismo.

**Repartidor**

| Caso | Qué pasa |
|---|---|
| Quiere entrar | Lee cómo se trabaja y se une a la **lista** en `/repartidores`: nombre, teléfono, colonia, a pie, bici o moto y horarios. Tú lo llamas cuando haga falta en su zona |
| Trabaja | Abre turno con su fondo, recibe pedidos cercanos y acepta o rechaza sin castigo |
| Va a pie | Sólo le llegan viajes de hasta 1 km |
| Nadie abre | Espera 5 minutos, llama y tú decides. Queda registrado y ese teléfono pierde la confianza |
| Termina | Corte: el sistema dice cuánto debe entregar |

**Tú:** ves pedidos en vivo, asignas con un toque la persona sugerida, abres o pausas una zona, revisas transferencias y cortes, y ves qué negocio visitar mañana.

### Altas, cancelaciones y bajas

Las pantallas están en las páginas 7 y 8 del diseño. Reglas propuestas, por confirmar con el dueño:

| Cómo va el pedido | Quién puede cancelar | Qué se paga |
|---|---|---|
| Por confirmar | Vecino, Tlaco | $0 |
| Confirmado | Vecino, Tlaco; el negocio dice «No hay»; quien entrega lo regresa | $0 |
| Comprando | El vecino quita lo que falta; Tlaco cancela; el negocio dice «No hay» | Sólo lo ya comprado, y se le lleva |
| En camino | Tlaco; quien entrega marca «Nadie abre» tras 5 minutos, 2 llamadas y foto | Tlaco decide quién absorbe la compra |
| Entregado | Nadie. El vecino reporta un problema en 24 horas | Devolución en efectivo o se vuelve a llevar |
| Pagado antes | Igual que arriba | Se devuelve la diferencia |

- Toda cancelación guarda folio, motivo, quién la hizo y a qué hora. Con 2 cancelaciones después de comprar, ese teléfono vuelve a confirmarse por llamada.
- Altas: dirección, lista, datos del vecino, producto, precios, horario, documentos del repartidor, pedido por teléfono, negocio, repartidor y turno con fondo. La zona ya estaba en el tablero.
- Bajas: lista programada, datos del vecino, negocio (temporal o definitiva), lista para repartir, zona en pausa y transferencia rechazada.
- Todo formulario marca lo obligatorio con asterisco, dice el error junto al campo y no borra lo escrito. Lo que no se puede deshacer pide confirmación.
- Tablas: `delivery_cancellations` (folio, motivo, actor, etapa, monto absorbido) y `delivery_reports`.

### Estilo visual

Fotografía real, nunca ilustraciones de caricatura: cada negocio y producto usa su foto. Sin foto se muestra un ícono neutro, no un dibujo.

## 5. Casos de negocio

Los pedidos por día y los márgenes son **supuestos de ejemplo**; el tablero los irá cambiando por datos reales.

| Quién | Cuenta | Resultado al mes (26 días) |
|---|---|---|
| **Doña Leti** (pollo) | 4 pedidos × $130 | Vende $13,520 más. Con 18% de margen le quedan $2,434. Con una app que cobra 30% ($4,056) **perdería dinero** |
| **Don Beto** (abarrotes) | 6 pedidos × $90 | Vende $14,040 más. Su inventario se descuenta solo |
| **Tacos Lupita** (cena) | 5 pedidos × $160 | Vende $20,800 más sin tocar un celular. Su lona trae clientes |
| **Quien reparte** (tú o tu familia) | 11 entregas al día × $10 de propina | Unos $2,860 antes de gasolina. Es apoyo, **no un sueldo** |
| **Tlaco** | Envío y comisión en $0 | $0 por entrega. Gana negocios registrados, clientes y datos para poner precio después |

- Para 40 pedidos diarios en Xochitenco bastan **260 hogares de 22,802** (1.1%) que pidan 4 veces al mes.
- **Gratis es la etapa para ganar clientes, no el modelo final.** Con propinas no se sostiene un equipo de repartidores. El tablero mide cuánto cuesta cada entrega (minutos y kilómetros) para que decidas con datos cuándo y cuánto cobrar.
- Se reparte de 5:00 a 23:00; a pie sólo de 8:00 a 20:00 (ver «Horarios, peso y entrada»).
- Cada zona guarda su tarifa y su pago al repartidor, hoy en **$0**. El día que decidas cobrar se cambia un número, y los pedidos ya hechos conservan su precio.

## 6. Cómo se paga

**Regla 1: el vecino paga exactamente lo que cuestan sus productos.** $310 en el mostrador son $310 en Tlaco. Sin envío, tarifa de servicio ni comisión escondida.
**Regla 2: al negocio se le paga cuando se recoge.**

| El vecino paga con | Qué sigue | Al negocio le llega |
|---|---|---|
| **Efectivo** | Cobra el repartidor al entregar | Efectivo del fondo |
| **Transferencia a Tlaco** | Sube comprobante, lo apruebas y se compra | Efectivo del fondo, o transferencia |
| **En línea, un negocio con Mercado Pago** | Se usa la conexión que ya existe | Directo a su cuenta |
| **En línea, varios negocios** | Un solo pago a Tlaco | Efectivo del fondo |
| **Saldo a favor** | Descuenta el envío; queda construido y escondido mientras el envío sea $0 | No aplica |

- **Propina:** opciones de $10, $15, $20 u otro monto, sin ninguna marcada de antemano. Se elige al pedir o al recibir, va aparte del total y nunca entra al corte.
- **Pago en línea:** Mercado Pago cobra unos $17 por un pedido de $310. Como no se le cobra al vecino, los pondría Tlaco (o el negocio, si el cobro cae en su cuenta). Se construye completo y **arranca apagado** hasta que decidas quién los paga.
- Si ya pagó y faltó algo, el repartidor le devuelve la diferencia en efectivo.
- **Que el vecino deposite dinero para gastarlo en otros negocios no se incluye.** Se parece a los "fondos de pago electrónico" de la Ley Fintech, que requieren autorización de la CNBV. Tampoco lo llamaría "Tlacos": ya son los créditos de Studio.

**Lista para repartir.** Quien quiera trabajar entra a `/repartidores`, que explica en claro:
1. Cómo es: horarios de comida y cena, cerca de tu casa, a pie, en bici o en moto.
2. Qué haces: recoges en hasta 4 negocios a pie, 6 en bici o moto y 15 en carro, pagas con el fondo de Tlaco, entregas con código y haces tu corte.
3. Qué necesitas: ser mayor de edad, identificación y celular; con moto, licencia, placas, casco y seguro.
4. Qué ganas: "Hoy estamos empezando y las entregas sólo reciben propina. Te avisamos tus condiciones antes de tu primer turno".
5. Qué sigue: te unes, ves "Estás en la lista" y te llamamos cuando abramos lugar en tu colonia.

Estados que tú ves: en lista → contactado → aprobado → activo, o no por ahora. **Nadie externo reparte sólo por propinas**: la ley puede tratarlo como trabajador de Tlaco. Se activan cuando estén definidos su pago y su contrato.

**Hexágonos.** Con H3, la librería abierta de Uber, la zona es un hexágono de 0.85 km² en esta latitud y sus 6 vecinos: unos 6 km². La casa de Ana cae en uno, y ese dice qué zona, negocios y repartidores le tocan. Ella nunca ve hexágonos; ve "a 180 m". Los usan tú y los repartidores.

## 7. SEO

**¿`/cerca` es buena?** Para una lona sí, para Google no. Cuando alguien busca "pollería cerca de mí", Google usa su ubicación, no esa palabra en la dirección. Pesa más que la página hable de **qué vende y en qué colonia**. Rappi y Uber Eats aparecen en Chimalhuacán con comida preparada; en una búsqueda rápida no vi pollerías de barrio ni tortillerías. Ahí está el hueco.

| URL | Para qué búsqueda | Contenido |
|---|---|---|
| `/a-domicilio` | "mandado a domicilio" | Qué es, zonas y cómo funciona |
| `/a-domicilio/chimalhuacan` | "a domicilio en Chimalhuacán" | Sus colonias y negocios |
| `/a-domicilio/chimalhuacan/xochitenco` | "comida a domicilio Xochitenco" | **Aquí se pide.** Negocios, horarios y envío |
| `/a-domicilio/chimalhuacan/xochitenco/pollerias` | "pollería a domicilio Xochitenco" | Sólo ese giro, con precios reales |
| `/sitio/polleria-dona-leti` | "Pollería Doña Leti" | Su tienda, que ya existe |
| `/repartidores` | "trabajo de repartidor Chimalhuacán" | Cómo se trabaja y unirse a la lista |
| `/cerca` | Lonas y boca en boca | Corta; lleva a `/a-domicilio` |

Reglas:
- Una colonia entra a Google con **5 negocios activos** y un giro con **3**. Antes funciona, pero con `noindex`: muchas páginas vacías casi iguales perjudican al sitio entero.
- El vecino no tiene que dar ubicación para ver una página; si la exigiera, Google vería una pantalla vacía.
- Título ejemplo: "Pollerías a domicilio en Xochitenco, Chimalhuacán | Tlaco".
- Datos estructurados: `LocalBusiness` en cada tienda (dirección, horario y punto, con permiso), `ItemList` y `BreadcrumbList` en colonia y giro. Sin calificaciones inventadas.
- Imagen para compartir por colonia. Listas, pedidos y ligas de negocio llevan `PRIVATE_PAGE_METADATA`.
- **Dos fallas actuales que se corrigen:** las tiendas `/sitio/...` **no están en el sitemap** y no declaran su URL canónica. Hoy a Google le cuesta encontrarlas.
- Fuera del código: Search Console, y en la visita ayudar al negocio con su ficha de Google Maps, con liga a su tienda.

## 8. Qué puede salir mal

| Riesgo | Respuesta |
|---|---|
| "La pollería está a dos cuadras, ¿para qué lo pido?" | Tres filas en un viaje, cosas pesadas, lluvia, cena y adultos mayores. Con envío $0 probarlo no cuesta |
| Con envío gratis piden de más, o una sola cosa de $15 | Máximo 6 negocios por lista y un pedido activo por vecino. Cada zona tiene un mínimo de compra configurable, hoy $0 |
| El día que cobres, algunos se van | Siempre se muestra "Envío $0 por lanzamiento", para que nadie crea que es para siempre |
| Una zona con pocos negocios decepciona | No abre a pedidos sin 25 negocios: 5 abarrotes, 4 pollerías, 4 tortillerías, 4 fruterías, 2 carnicerías, 4 de comida, 1 panadería y 1 purificadora |
| Las zonas están a 5 km | Al menos una persona por zona en cada horario. Sin nadie en turno, esa zona ofrece "Yo paso" o programar |
| Pedido falso | Llamada en el primero, topes y bloqueo por teléfono |
| Robo | Fondo máximo de $1,000, corte por turno; de 20:00 a 23:00 y de 5:00 a 8:00 sólo en bici, moto o carro, con gente de la colonia |
| El vecino se salta a Tlaco | Está bien que compre directo. Tlaco gana por comodidad, no por encerrar al cliente |

**Se confirma con profesionales.** No pude leer los textos oficiales de las leyes fiscal y laboral. El código sale completo y cada punto tiene un interruptor que enciendes con su visto bueno:

- [ ] **Contador:** retención de ISR e IVA con efectivo, transferencia y pago en línea; negocios sin RFC. → enciende *Transferencia* y *En línea*, y confirma efectivo.
- [ ] **Abogado laboral:** contrato, IMSS y seguro de riesgos; desde junio de 2025 la ley trata a la plataforma como empleadora. → enciende *Repartidores externos* (la lista de espera sí abre desde el primer día). Que revise también el caso de tu familia.
- [ ] **Abogado:** condiciones del servicio, permiso del negocio y aviso de privacidad.
- [ ] **Motos:** licencia con certificación del Edomex, placas, casco y seguro. **Higiene:** bolsa térmica y pollo crudo aparte. **No se llevan** alcohol, cigarros ni medicinas.

## 9. Cómo se construye

Feature nuevo `src/features/domicilio/`, tablas `delivery_*` e interruptor `DELIVERY_ENABLED`. Un pedido grande (`delivery_requests`) contiene **un pedido normal de Tlaco por negocio** (`orders`), así inventario, ventas y Operaciones siguen igual.

```
Lista de Ana ─► delivery_requests  (total, envío, código, dirección)
                 ├─ parada 1 ─► orders de Don Beto   $92  ─► su Operaciones e inventario
                 ├─ parada 2 ─► orders de Doña Leti  $130 ─► su liga
                 └─ parada 3 ─► orders de Pato       $24  ─► lo marca el repartidor
```

El pedido hijo va como `pickup`: para el negocio, Tlaco pasa a recoger. Ve "Ana · Pedido 318", **nunca su domicilio ni teléfono**. El envío no se suma a la venta del negocio.

**Tablas** (migraciones `20261204…`, con reversa en `supabase/snippets/` y `*.itest.ts`)

| Grupo | Tablas |
|---|---|
| Zonas | `delivery_zones`, `delivery_zone_cells` (un hexágono, una zona), `delivery_places` (municipio y colonia con su slug) |
| Negocios | `delivery_businesses` (nivel, punto, pausa, permiso firmado) |
| Vecinos | `delivery_customers`, `delivery_addresses`, `delivery_favorites`, `delivery_saved_lists` |
| ¿Falta tu negocio? | `delivery_business_requests` (nombre, qué vende, dónde, vecino, `lead_id`, `tenant_id` al registrarse) |
| Pedidos | `delivery_requests`, `delivery_stops`, `delivery_events`, `delivery_ratings` |
| Reparto | `delivery_courier_applications` (lista para repartir), `delivery_couriers`, `delivery_courier_cells`, `delivery_shifts` |
| Dinero | `delivery_cash_entries` (sólo agrega), `delivery_payments` (transferencia y en línea), `delivery_credit_entries` |

Cada cambio de estado o dinero es una RPC transaccional sólo para `service_role`: `delivery_place_request` (todo o nada, con llave de idempotencia), `_confirm`, `_assign`, `_close_stop` (precio real, 10%, faltantes), `_complete` (código y cobro), `_cancel`, `_close_shift`.

**Se reutiliza**

| Necesidad | Ya existe |
|---|---|
| Carrito y precios | `cartLineService`, `repriceCart`, `validateOrderStock`; la lista son varios `public_carts` del mismo fingerprint |
| Distancia, direcciones, mapa | `src/lib/geo/distance.ts`, `/api/public/places`, `usePlaceSearch`, `useMyPoint`, `ProspectMap` |
| Registrar negocios | `provisionAssistedOnboarding`, `registerLeadBusiness`, `VisitView`; prospecto sin teléfono como en `flyerService` |
| Juntar nombres parecidos | `pg_trgm`, ya instalado |
| Pago en línea | `handleMerchantSingleCheckout` (directo) y el cliente de `@/lib/mercadopago`, con referencia nueva `mandado:{id}` en el webhook |
| Lona | `scripts/flyer/buildFlyerPdf.ts` como base de `buildBannerPdf.ts` |
| Pantallas y avisos | `CustomerScreenLayout`, `FormSheet`, `Notification`, `ConfirmDialog`, `notifyOperators` (Telegram) |

**Huecos del código actual que se resuelven**
1. `public_carts` y `public_cart_items` permiten leer y escribir a cualquiera. Se cierran y `/api/public-cart` valida el fingerprint con el cliente admin.
2. La cantidad es un número entero, así que no hay medio kilo. Se usan variantes: "½ kg", "1 kg", "$20 de tortilla".
3. El alta pide correo del dueño. El Nivel 1 nace en una cuenta de custodia con permiso firmado, y **Entregar cuenta** se la pasa después.
4. La apertura legal la acepta el dueño en pantalla. En Nivel 1 la sustituye el permiso firmado que revise el abogado.
5. Faltan giros y catálogos de pollería, tortillería, frutería, carnicería y purificadora en `businessTypes.ts`, `starterCatalogs.ts`, `giroScian.ts` y `giroCopy.ts`.

**Rutas**

| Quién | Rutas |
|---|---|
| Vecino | Las públicas de §7, `/a-domicilio/negocio/[siteSlug]` (pedir; canónica a `/sitio`), `/mandado` (lista), `/mandado/[token]` (seguimiento) |
| Negocio Nivel 2 | `/surtir/[token]` |
| Repartidor | `/repartidores` (cómo se trabaja y lista), `/reparto` (sólo aprobados) |
| Tú | `/dashboard/plataforma/reparto`: Pedidos, Zonas, Negocios, Repartidores, Cortes. En Prospección: "Nos piden registrar" |
| API | `/api/domicilio/**`, `/api/reparto/**`, `/api/platform/reparto/**`, delgadas y con `ServiceResult` |

`h3-js` corre sólo en el servidor (`src/lib/geo/hex.ts`). Helpers puros con prueba: tarifa (hoy $0) y propina, orden de paradas (lo caliente al final), horarios, zona lista, tolerancia de precio, repartidor sugerido y regla de indexación.

**Límite:** una página web no rastrea al repartidor con el celular bloqueado. El seguimiento es por pasos; el punto moviéndose en el mapa exige una app instalada.

## 10. Un solo lanzamiento

Sale **todo junto, en Xochitenco y Neza**. Nada se publica a medias: se construye apagado en `feat/a-domicilio`, pasa por `qa_release` y se enciende un día.

**Incluye:** las tres formas de recibir, "Yo paso", lo de siempre, lista programada, "¿Falta tu negocio?", efectivo, transferencia, en línea, saldo a favor, propinas, lista para repartir, hexágonos, cortes, calificaciones, notificaciones del celular, avisos por WhatsApp oficial, SEO completo y lonas.

**Orden interno de trabajo** (no son salidas):
1. `docs/DOMICILIO_DESIGN.md` y el artifact completo → **tu visto bueno**
2. Base de datos, carritos cerrados y hexágonos
3. Alta de negocios, giros, catálogos y lona
4. Páginas del vecino y SEO
5. Pedido, negocio y repartidor
6. Pagos, saldo y cortes
7. Tablero, avisos y lista programada
8. Pruebas, revisión de seguridad y ensayo en la calle

**El artifact trae el diseño de todo, en teléfono y, donde se use, en escritorio:**

| Parte | Pantallas y estados |
|---|---|
| Vecino | Entrada y ubicación; colonia; giro; negocio y producto con ½ kg y 1 kg; buscar; mis negocios; lista; domicilio o "Yo paso"; horario; datos; pago en efectivo, transferencia y en línea; propina; seguimiento en cada paso; cambio de precio; faltante; entregado y calificación; lo de siempre; lista programada |
| Casos vacíos | Fuera de zona, fuera de horario, negocio cerrado, sin nadie en turno, pedido cancelado, sin internet |
| ¿Falta tu negocio? | Formulario, gracias, aviso "Ya está Pollería Mari" |
| Negocio | Liga "Sí tengo / No hay", pedido Tlaco en Operaciones, pausar, resultado semanal, permiso firmado, entregar cuenta |
| Repartidor | Cómo se trabaja, unirse, "Estás en la lista"; abrir turno, pedido nuevo, paradas, precio real, no hay, entrega con código, cobro con cambio, corte |
| Tú | Pedidos en vivo y asignar, mapa de hexágonos, crear zona, negocios y mezcla, nos piden registrar, lista para repartir, transferencias, cortes, interruptores y tarifas |
| Alta en visita | Los pasos de 15 minutos del negocio acompañado |
| Marca y SEO | Lona de Tacos Lupita, cómo se ve en Google, imagen al compartir, avisos del celular y de WhatsApp |

Lleva un recorrido que se puede tocar con el ejemplo de Ana, los colores de Tlaco y datos marcados como ejemplo. No programo pantallas hasta que lo apruebes.

**Mientras construyo, tú:**
- Afilias con las herramientas de Prospección que ya tienes, hasta llegar a 25 negocios por zona. En Xochitenco 87% de los negocios básicos no tiene teléfono en INEGI: es trabajo a pie, como con Lupita.
- Hablas con el contador y el abogado, y pides a Meta la aprobación del WhatsApp oficial.
- Defines quién de tu familia reparte en cada zona.

**Lo que no depende del código:** si Meta, el contador o el abogado no han respondido ese día, su interruptor queda apagado y lo demás abre. Sin WhatsApp oficial, la liga al negocio se manda con un toque desde tu teléfono.

**Las primeras 4 semanas se vigila**

| Medida | Bien | Alarma |
|---|---|---|
| Pedidos diarios por zona | 15 o más | Menos de 6 |
| Vecinos que repiten en 14 días | 40% | Menos de 20% |
| Listas con 2 o más negocios | 35% | Menos de 15% |
| Entregas por hora | 2 | Menos de 1.2 |
| De confirmado a entregado | 45 min | Más de 70 |
| Negocios pedidos que registramos | 50% | Menos de 20% |

### En el mostrador y blindaje (agregado el 5 de diciembre)

Pantallas en el diseño: «Cuando llega el repartidor», «En el mostrador», «Esperando pedidos» y «Que con Tlaco no pase».

| Falla conocida en otras apps | Regla en Tlaco |
|---|---|
| «Entregado» sin entregar | Sólo el código del vecino cierra; nunca una foto |
| Bolsa abierta o comida probada | Sello de Tlaco con folio (`A-416`): lo pega el repartidor frente al negocio y le toma foto; el vecino lo revisa y no paga una bolsa con el sello roto o cambiado |
| Faltantes sin reembolso | Se paga al recibir; si ya pagó, se devuelve en efectivo ahí mismo |
| Producto cambiado | Lista producto por producto y foto del ticket |
| Cargos escondidos | Precio del mostrador; envío y comisión a la vista |
| Negocio y repartidor esperándose | Hora de llegada, «Listo» y «Llegué»; lo caliente se prepara cuando falten 5 min |
| Falso repartidor | El vecino ve foto, nombre y placas; Tlaco nunca pide el código por teléfono |
| Cuenta prestada | Foto del día al abrir turno |

**El sello es de Tlaco, no del negocio.** Se imprimen por rollos antes de abrir: etiqueta que se rompe al despegarla (VOID), con folio seguido y QR. Cada repartidor recibe su rollo (A-401 a A-450) con la bolsa térmica, y al abrir turno debe traer al menos 10. Al recoger revisa, pega el sello frente al negocio, escanea el QR y toma foto ahí. El negocio sólo junta la bolsa. Un folio vale una vez, sólo para el dueño del rollo y en el lugar del negocio. Si se acaban a medio turno, engrapa con el ticket, toma foto, se avisa al vecino y no recibe pedidos nuevos. Costo por cotizar.

**Botones:** una palabra, el mismo verbo para la misma acción en todas las pantallas (`Listo`, `Llegué`, `Pagué`, `Cobrado`, `Pausar`, `Cancelar`, `Llamar`, `Ruta`, `Registrar`, `Baja`, `Foto`, `Agregar`). El monto va arriba del botón, nunca adentro. El azul es la acción principal. El verde es un estado, no un botón.

Falta llevarlo a la base de datos (paso 5): `delivery_stops.ready_at`, `arrived_at`, `paid_confirmed_by_business_at`; rollos de sellos por repartidor (`delivery_seal_rolls`: desde, hasta) y sello por bolsa (`delivery_stop_seals`: folio único, foto, lugar), con turno bloqueado si quedan menos de 10; `delivery_shifts.selfie_path`; rechazos seguidos del repartidor con pausa automática a los 3, sin castigo; y pasos guardados sin señal que se envían al volver.

### Horarios, peso y entrada (agregado el 6 de diciembre)

Pantallas en el diseño, página «11 · Entrada, peso y horarios»:
- Inicio tipo app, en teléfono y en computadora.
- Detalle de cada negocio, con su información.
- Producto por peso y por dinero.
- «Pídelo así» para el repartidor y el alta de cómo se vende cada producto.
- Horarios y cómo se elige al repartidor.
- Horarios de la zona y horarios del repartidor.

**Horarios.** Se reparte de 5:00 a 23:00 porque los repartidores son de la colonia y la conocen.

| Horario | Quién reparte |
|---|---|
| 5:00 a 8:00 | Sólo bici, moto o carro |
| 8:00 a 20:00 | También a pie |
| 20:00 a 23:00 | Sólo bici, moto o carro |

Cada zona edita sus horarios, agrega otros y los limita a ciertos días (`delivery_zones.windows`, con `vehicles` y `days`). Cada repartidor dice qué horas trabaja (`delivery_courier_hours`).

**Lo que cabe en un viaje** (`delivery_zones.trip_limits`; cada zona cambia sus números):

| Vehículo | Negocios | Peso | Distancia | Tiempo máximo |
|---|---|---|---|---|
| A pie | 4 | 8 kg | 1 km | 45 min |
| Bici | 6 | 15 kg | 3 km | 45 min |
| Moto | 6 | 25 kg | 8 km | 45 min |
| Carro | 15 | 150 kg | 12 km | 75 min |

Una lista tiene hasta 6 negocios (`max_list_stops`). El carro llega a 15 juntando varias listas. Si a cierta hora sólo hay vehículos con menos lugar, la lista se limita a lo que esos vehículos pueden llevar.

**Cómo se elige al repartidor** (`helpers/dispatch.ts`, función `rankCouriers`). Primero descarta a quien:
- no puede repartir a esa hora con su vehículo;
- no trabaja a esa hora;
- ya no tiene lugar, o le faltan kilos, distancia o fondo;
- no llegaría antes del máximo de su vehículo.

Luego ordena por minutos hasta la puerta del vecino. Esos minutos suman el camino (distancia ÷ velocidad × 1.3), el tiempo en cada negocio (4 si la bolsa ya está lista, 5 si contestó en su celular, 8 si el repartidor compra; +2 en carro para estacionarse), 4 minutos en la puerta y lo que ya lleva. Quien conoce la colonia gana 5 minutos de ventaja. Tú decides; el sistema sólo sugiere.

La base de datos repite las reglas duras:
- `delivery_open_shift` no deja abrir turno a pie a una hora sólo de vehículos (`DELIVERY_VEHICLE_HOURS`).
- `delivery_assign` rechaza un viaje con más negocios de los que caben (`DELIVERY_TRIP_FULL`).

**Peso y cómo lo quiere.** Cada producto dice cómo se vende (`delivery_product_details`):
- Por pieza, kilo, litro o paquete.
- Qué gramos ofrece y si acepta «$20 de tortilla».
- Cuánto pesa una pieza, para calcular la carga.
- Qué preguntas tiene: Corte (Entera, Aplanada, En fajitas…), Piel, y si admite una nota del vecino.

La línea del carrito y la del repartidor guardan `grams`, `specs` y `note`. Una línea por peso es cantidad 1, y su precio es el de esos gramos (`repriceCart` ya lo cobra así). Hasta 10% más se cobra sin preguntar, como antes.

### Avance

| Paso | Estado |
|---|---|
| 1. Documento y diseño | Hecho |
| 2. Base de datos, carritos cerrados y hexágonos | Hecho, con pruebas. Migraciones `20261204000001` a `20261204000003` en producción desde el 2026-12-07 |
| Diseño de mostrador, espera, blindaje y tienda completa en computadora | Hecho |
| Horarios 5:00–23:00 por vehículo, viajes de hasta 15 negocios, gramos y especificaciones | Base de datos y reglas hechas, con pruebas (`20261205000001`, `deliveryLimits.itest.ts`). Las pantallas entran en los pasos 3 a 5 |
| 3. Alta de negocios, giros, catálogos y lona | Hecho, con pruebas (`deliveryBusinessVisit.itest.ts`). Plataforma → A domicilio: lista con la mezcla de cada zona y la visita en 5 pasos. Giros nuevos: pollería, tortillería, frutería, carnicería y purificadora, con catálogo inicial. Lona 2 × 1 m en PDF. Migración `20261206000001` en producción desde el 2026-12-07 |
| 4. Páginas del vecino y SEO | Hecho, con pruebas (`neighborList.itest.ts`, `neighborPages.itest.ts`). `/a-domicilio`, municipio, colonia, giro, negocio con su información, hoja de producto por peso, por dinero o por pieza, «¿Falta tu negocio?», Mi lista en `/mandado` y `/cerca`. Tiendas `/sitio` con canónica y en el sitemap |
| 5. Pedido, negocio y repartidor | Hecho, con pruebas (`deliveryCounter.itest.ts`). Vecino: pedir en 4 pasos (`/mandado/pedir`) con direcciones guardadas, seguimiento con código en `/mandado/{token}`, cambio de precio, cancelar, calificar, «Mis negocios» y «Lo de siempre». Negocio: liga `/surtir/{token}`. Repartidor: `/repartidores` para unirse y `/reparto` con turno, pedido nuevo, ruta, mostrador con sello y ticket, puerta con código, cobro y corte. Tú: Pedidos y Repartidores en Plataforma → A domicilio, con sellos. Migración `20261207000001` en producción desde el 2026-12-07 |
| 6. Pagos, saldo y cortes | Hecho, con pruebas (`deliveryPayments.itest.ts`). Vecino: transferencia con CLABE, concepto y comprobante, y tarjeta con Mercado Pago, los dos en `/mandado/{token}` después de «Pedir». Tú: Pagos (revisar y rechazar con opciones, por devolver, dar saldo), Cortes (turnos y sellos) y Ajustes por zona. Repartidor: cobra o devuelve la diferencia en la puerta y explica un corte que no cuadra. Migración `20261208000001` en producción desde el 2026-12-07 |
| Lanzamiento (2026-12-07) | Crear zona desde Ajustes (nombre, municipio y centro; 7 hexágonos), mínimo de negocios por zona (vacío = la mezcla de 25) y aviso por Telegram de cada pedido nuevo y cada comprobante. Revisión de seguridad de todas las rutas. Migración `20261209000001` |
| 7. Tablero, avisos y lista programada | Pendiente después del lanzamiento: mapa de hexágonos, avisos al celular y por WhatsApp, lista programada |
| 8. Pruebas y ensayo en la calle | Pruebas automáticas hechas; ensayo en la calle con la familia en los primeros pedidos |

- Reparten el dueño, su esposa y sus papás, en auto. Por eso el vehículo puede ser a pie, bici, moto o auto.
- En producción va **primero el código y después** `20261204000001`: el código anterior leía los carritos con la llave pública.
- El negocio nace **en custodia**: la cuenta es de quien hace la visita (miembro activo, sin invitación) hasta «Entregar cuenta». No aparece ante nadie hasta firmar el permiso; la firma queda en `delivery-private` y cuenta como aceptación del catálogo (`approve_initial_catalog`, origen `call`). Los productos no llevan inventario: se compra lo que hay en el mostrador.
- `20261206000001` corrige `provision_assisted_tenant`: su `tenant_id` era ambiguo y toda alta asistida fallaba, también la de Prospección. Reversa en `supabase/snippets/fix_provision_assisted_tenant_rollback.sql`.
- La lona usa sólo fotos que subió el negocio; las del catálogo son genéricas y no se imprimen. El QR abre `/a-domicilio/negocio/{site_slug}`, que se construye en el paso 4.
- `repriceCart` lee las líneas con `select("*")`, así funciona antes y después de `20261205000001`.
- «$20 de tortilla» se guarda en `money`: la línea cuesta exactamente eso y los gramos son aproximados. `20261205000001` también amplía la llave única del carrito con gramos, dinero, opciones y nota, para que «½ kg entera» y «¾ kg aplanada» sean dos líneas; las líneas de `/sitio` siguen siendo una por producto.
- La lista del vecino usa sus propios carritos (`mandado:{dispositivo}`), aparte del carrito de `/sitio` del mismo teléfono.
- `/a-domicilio/negocio/{site_slug}` declara como canónica la tienda `/sitio/{site_slug}/inicio`, que lleva los datos `LocalBusiness`. Colonia con 5 negocios y giro con 3 entran al sitemap; antes llevan `noindex`.
- Para el paso 8: límite de envíos a «¿Falta tu negocio?» por teléfono o IP.
- `20261207000001` agrega sellos (rollos por repartidor, un folio una vez, a menos de 250 m del negocio), «Listo», «llegó» y «Recibí» del negocio, la pausa tras 3 rechazos seguidos y la propina después del código. Con `seals_required` encendido nadie abre turno con menos de 10 sellos. Reversa en `supabase/snippets/delivery_counter_rollback.sql`.
- Las fotos de turno, sello, ticket y puerta van al bucket privado `delivery-private`.
- Quedan para después, a propósito: la cola sin internet del repartidor (hoy sólo avisa que no hay conexión), «No puedo seguir» (hoy «Ayuda» llama a Tlaco), «Otro precio» en la liga del negocio, «Pausar» a mano del repartidor y «Avísame» cuando no hay quien entregue.
- `20261208000001` agrega la cuenta para transferencias por zona, la revisión de transferencias (`delivery_review_transfer`: si falta, se dice qué está mal y se elige mandar la diferencia, pagarla en efectivo o cancelar y devolver), el pago con tarjeta que cuenta una vez por id de Mercado Pago (`delivery_card_paid`), el saldo a favor (`delivery_give_credit`, `delivery_apply_credit`, que vuelve solo si se cancela) y la revisión de cortes. `delivery_complete` ahora cobra lo que falte o devuelve lo que sobre de un pedido pagado antes. Reversa en `supabase/snippets/delivery_payments_rollback.sql`.
- Nada se compra hasta que el dinero está: `delivery_confirm` ya rechazaba un pedido sin pagar. Un teléfono confiable se confirma solo al aprobarse el pago; uno nuevo sigue con la llamada.
- La tarjeta es **un solo pago a Tlaco** con referencia `mandado:{id}` y la comisión la pone Tlaco (`fee_absorbed_by: "platform"`). Cobrar directo a la cuenta de Mercado Pago de un negocio queda para después: sirve sólo con un negocio por pedido y exige la conexión de cada negocio.
- El pago se lee siempre de Mercado Pago (webhook o regreso del vecino), nunca de la URL. El módulo de Mercado Pago se carga al usarse, para que el seguimiento funcione aunque falte su llave.
- El saldo a favor sólo paga envío, hasta $500 por vez, y sólo lo da Tlaco. Con envío en $0 no se ve.
- Quedan para el paso 7: «Por entrega» al repartidor, horario y WhatsApp en Ajustes.

**Orden para producción** (nada se aplica sin tu visto bueno):
1. Sube el código con `DELIVERY_ENABLED` apagado. `/sitio` sigue vendiendo igual.
2. `npx supabase db push`: `20261204000001` a `20261208000001` (aplicadas el 2026-12-07) y `20261209000001`.
3. Prueba una compra en `/sitio` y el alta asistida de Prospección.
4. Enciende `DELIVERY_ENABLED` el día de abrir.

## 11. Verificación

- `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run test:integration` (Supabase local, puertos 56321 y 56322) y `/security-review`. Las migraciones a producción se te piden aparte.
- **Integración:** si falla un negocio de tres no se crea nada; reintentar no duplica; 8% más pasa y 12% se rechaza; un faltante recalcula total e inventario; dos asignaciones a la vez, gana una; el corte del ejemplo de Ana da $1,000 y la propina no entra; productos por $310 cobran $310 en efectivo y transferencia; alguien en la lista no puede abrir turno; el negocio no puede leer el domicilio; un negocio sin alta o sin permiso nunca aparece; un anónimo no lee carritos ajenos; un pago avisado dos veces cuenta una; con el interruptor apagado todo sigue igual y `/sitio` sigue vendiendo.
- **SEO:** colonia con 4 negocios lleva `noindex` y no está en el sitemap; con 5 sí. Tiendas en el sitemap con canónica. Datos estructurados sin errores en la prueba de Google. La página muestra negocios sin JavaScript ni ubicación.
- **De punta a punta (Playwright, 390 px y escritorio):** el ejemplo de Ana con un negocio de cada nivel, un cambio de precio y un faltante; "¿Falta tu negocio?" hasta que aparece y se avisa al vecino; fuera de zona, fuera de horario y cada forma de pago.
- **En la calle:** 5 pedidos reales por zona con tu familia antes de encender.

## 12. Lo que necesito de ti
1. La calle de Tacos Lupita, para saber si cae en una de las dos zonas.
2. Quién reparte en Xochitenco y quién en Neza, y con qué vehículo.
3. Más adelante: cuándo empezar a cobrar envío y cuánto pagar por entrega. Hoy todo queda en $0.

## Fuentes
- Repo: `docs/ROADMAP.md` §C; DENUE y Censo 2020 en `data/`
- [Ley Fintech art. 22](https://mley.mx/LRITF/articulo/22/) y [art. 23](https://mley.mx/LRITF/articulo/23/) (sitio no oficial) · [Reforma laboral de plataformas, DOF](https://dof.gob.mx/nota_detalle.php%3Fcodigo=5746132&fecha=24/12/2024) · [Reglas del IMSS](https://www.infobae.com/mexico/2025/06/28/nuevas-reglas-del-imss-para-repartidores-de-plataformas-digitales-entran-en-vigor/) · [Factor de 32% para moto](https://www.elimparcial.com/mexico/2025/12/31/desde-el-1-de-enero-de-2026-repartidores-en-moto-deberan-rondar-los-14000-pesos-al-mes-para-acceder-al-imss-que-cambio-en-el-calculo-del-ingreso-neto/) · [Retenciones 2026](https://idconline.mx/fiscal-contable/2025/10/10/retenciones-a-personas-morales-por-plataformas-digitales-2026)
- [Comisiones de apps, 15 a 30%](https://www.mercadopago.com.mx/blog/comparativa-apps-delivery-food-trucks) · [Pago dividido de Mercado Pago](https://www.mercadopago.com.mx/developers/es/docs/split-payments/split-1-1/prerequisites) · [H3](https://h3geo.org/docs/core-library/restable/) · [Certificación de motociclistas](https://www.eluniversal.com.mx/autopistas/como-tramitar-la-certificacion-de-motociclistas-en-edomex/)
- SEO: [URLs, Google](https://developers.google.com/search/docs/crawling-indexing/url-structure) · [LocalBusiness](https://developers.google.com/search/docs/appearance/structured-data/local-business?hl=es) · [Uber Eats Chimalhuacán](https://www.ubereats.com/mx-en/city/chimalhuacán-em). Los mínimos de 5 y 3 negocios son criterio mío, no una regla de Google
