# Architecture — pars_commerce

Este documento define cómo se organiza el código **específico de
pars_commerce**: la forma real de carpetas, las convenciones de este
repo, y los anti-patrones que ya cazamos aquí. Es el complemento de
`DESIGN_SYSTEM.md` (reglas visuales).

**Las reglas genéricas de ingeniería (modularización, DRY, cuándo
comentar, hook vs helper vs util, formularios declarativos, capa de
datos, performance, seguridad) viven en la skill `clean-code`
(`.claude/skills/clean-code/SKILL.md`) — léela primero, es de lectura
obligatoria junto con este archivo.** Este documento solo cubre lo que
esa skill no puede saber por ser específico de este proyecto: nombres
reales de carpetas, contratos concretos (`ServiceResult<T>`), reglas de
Mercado Pago, y los anti-patrones que ya se corrigieron aquí.

---

## 1. Reglas no negociables (aplican vía `clean-code` + este proyecto)

Ver `clean-code` §"The core question" para el principio general. Aplicado
a este repo específicamente:

1. No inline interfaces — todo tipo va a `features/{name}/interfaces/*.ts`.
2. No `fetch()`/`apiFetch()` inline en componentes — todo vive en
   `features/{name}/services/*.ts`.
3. No lógica de negocio inline en componentes — flujos multi-paso viven
   en `features/{name}/hooks/use*.ts`.
4. No helpers duplicados — cualquier función usada 2 veces se promueve
   (ver `clean-code/examples/modularization.md` para el criterio exacto
   de cuándo a `features/x/helpers/` vs `src/lib/`).
5. No componentes "kitchen-sink" — si toca datos + UI + side-effects,
   se parte.

---

## 2. Forma de carpetas del feature (específico de este repo)

Cada feature en `src/features/{name}/` sigue exactamente esta estructura:

```
src/features/{name}/
├── components/       # Presentacionales. JSX + clases. Sin fetch, sin
│                     # lógica de negocio, sin interfaces más allá de
│                     # las locales-only (ver clean-code/modularization.md).
├── hooks/            # use*.ts — SWR/máquinas de estado/form state.
├── helpers/          # Funciones puras, sin import de React.
├── constants/        # Tabs, opciones, mapas de status, clases CSS reusables.
├── interfaces/       # Tipos compartidos dentro de la feature.
├── services/         # Wrappers sobre apiFetch + servicios server-side.
└── validations/       # FieldSchema[] (ver clean-code/examples/forms.md)
```

**Una subcarpeta vacía es aceptable.** Una carpeta con archivos que
debieron partirse, no.

Features actuales: `auth`, `checkout`, `configuracion`, `equipo`,
`landing`, `onboarding`, `orders`, `prestamos`, `productos`,
`promociones`, `qr`, `servicios`, `sitio`, `sitio-web`, `suscripciones`,
`ventas`.

Fuera de features, lo verdaderamente compartido:
- `src/components/ui/` — primitivas visuales transversales
  (`ConfirmDialog`, `FormSheet`, `FormInput`, `Notification`, `Toast`,
  `BottomSheet`, `Skeleton`).
- `src/components/admin/` — primitivas de pantallas internas del
  dashboard (`PageHeader`, `MetricsStrip`, `StatusBadge`, `EmptyState`,
  `AdminListCard`, `actionButtonClasses`). Reglas de composición en
  `DESIGN_SYSTEM.md §4.7`.
- `src/lib/` — clientes (`supabase/{client,server,admin}`,
  `mercadopago`, `swrFetcher`), helpers de errores, fee calculators
  (`loanUtils`, `uploadUtils`).
- `src/stores/` — Zustand global (`useTenantStore`, `useSessionStore`).
- `src/services/apiFetch.ts` — wrapper único sobre `fetch`.
- `src/types/` — DTOs compartidos entre features.
- `src/constants/` — `commissionConfig.ts` y otras constantes globales.

---

## 3. Dónde va cada tipo de código

El principio general y la tabla de decisión completa viven en
`clean-code/SKILL.md` — es la misma tabla, adaptada a los nombres reales
de arriba. No se repite aquí.

---

## 4. Contrato de componente

Ver `clean-code/examples/modularization.md` para el patrón completo
(bad/good shape) y la regla de "¿esta interface se importaría desde otro
archivo?". Lo específico de este repo:

- Todo `*.tsx` empieza con `"use client"` solo si lo necesita.
- Se mantiene bajo ~400 líneas — refactoriza antes de cruzar ese límite.
- Importa helpers de `features/.../helpers/...` — nunca los redeclara.

---

## 5. Contrato de hook

Ver `clean-code/SKILL.md` para el contrato genérico (recibe un `params`
tipado, retorna un objeto único `{ data, isLoading, error, ...handlers }`,
posee el ciclo de vida — SWR/RHF/useState/useEffect — para que el
componente se quede puro).

**Referencias reales de este proyecto** (léelas antes de escribir un hook
nuevo — el objetivo es que el décimo hook se vea como el primero):
- `features/qr/hooks/useTableSession.ts` — resolve + fingerprint + cache
- `features/qr/hooks/useTableCart.ts` — carrito local + acción de envío
- `features/qr/hooks/useDeviceNaming.ts` — estado de nombre + persistencia
- `features/qr/hooks/usePaymentFlow.ts` — máquina de estados de pago
- `features/qr/hooks/useBillData.ts` — SWR + header de fingerprint
- `features/qr/hooks/useTableAdminLive.ts` — SWR + múltiples acciones
  (confirmar/rechazar pago, avanzar fulfillment, cerrar/unir mesa)

---

## 6. Contrato de servicio

Un servicio client-side en `features/.../services/*ClientService.ts`:

- Wrapper delgado sobre `apiFetch` (`@/services/apiFetch`).
- Una función por endpoint, nombrada por la acción: `resolveTableSession`,
  `sendItems`, `createPaymentIntent`.
- Recibe un `payload` tipado único. Retorna una promesa tipada.
- Inyección de headers (fingerprint, auth) vive dentro del servicio, no
  en el call site.

**Referencia:** `features/qr/services/tableClientService.ts`.

Un servicio server-side en `features/.../services/*Service.ts`:

- Recibe un cliente admin de Supabase como primer argumento.
- Retorna `ServiceResult<T> = { ok: true, data: T } | { ok: false, error: ServiceError }`.
- Encapsula reglas de negocio (validación, transiciones de estado,
  escrituras relacionadas, inserts de auditoría).
- Los route handlers en `src/app/api/**` quedan delgados: parsear body →
  llamar servicio → mapear error a HTTP con `serviceErrorToResponse`.
- Queries inline dentro de la función de negocio (ver
  `clean-code/examples/data-layer.md` para el razonamiento completo de
  por qué NO se separa en una capa de repositorio/ORM en este proyecto).

**Referencia:** `features/qr/services/tablePaymentService.ts`.

---

## 6.1 Reglas de integración con Mercado Pago

Aplican a cualquier servicio que cree una `Preference` (storefront,
propinas, mesas, préstamos):

- **El negocio absorbe la comisión MP en flujos de QR (mesas y propinas).**
  El cliente paga exactamente el monto mostrado; nunca inflamos
  `unit_price` con la comisión. Marca la preferencia con
  `metadata.fee_absorbed_by = "business"` y deja que MP descuente su
  comisión del depósito. Para checkout de storefront con MSI se usa
  `calcMsiBuyerTotal(..., absorbedBy)` — el flag viene de
  `recurringConfig.fee_absorbed_by`.
- **`auto_return: "approved"` solo se envía cuando las `back_urls` son
  HTTPS públicas.** En desarrollo (`http://localhost`) MP rechaza la
  preferencia con `auto_return invalid`. Guarda detrás de
  `base.startsWith("https://")`. Patrón aplicado en
  `singleCheckoutHandler` y `tableMpPreferenceService`.
- **Los errores del SDK de MP deben loguearse con detalle.** El SDK
  envuelve el mensaje en `err.cause.message`. Usa el helper
  `extractMercadoPagoError` (o equivalente) para sacar el mensaje real,
  loguéalo en el servidor con contexto (`orderId`, `amount`, etc.) y
  propágalo al cliente cuando esté disponible — nunca devuelvas un
  genérico *"No se pudo conectar con Mercado Pago"* si tienes el mensaje
  real. (Esto es un caso concreto de la regla general de `clean-code`
  §Security "no leak internal errors to the end user" — aquí es al
  revés: SÍ propaga el mensaje real de MP porque es información útil
  para el usuario, no un detalle interno sensible.)
- **`external_reference` debe seguir convenciones por flujo** para que el
  webhook (`/api/mercadopago/webhook`) sepa a qué servicio derivar:
  - `qr_table:{order_id}` → pago completo de mesa
  - `qr_table_group:{group_id}` → pago de grupo de split
  - `order:{order_id}:mode:single:attempt:{attempt_id}` → storefront
  - `loan:{id}` / `bulk_loan:{id}` → préstamos

## 6.2 Motor de clientes (`features/growth`)

Adquisición de negocios. Vive aparte de la operación de los tenants y no
debe tocarla:

- **Espacios y equipo:** todo cuelga de un `growth_workspaces` (Tlaco es
  `TLACO_WORKSPACE_ID`, `tenant_id` nulo). Quien prospecta es una fila de
  `growth_members` con rol `coordinador` o `prospector` y sus `zones`; un
  platform admin coordina Tlaco aunque no tenga fila. Las rutas viven en
  `/dashboard/prospeccion/**` y `/api/growth/**`, con `requireGrowthMember`
  (`src/app/api/growth/_lib.ts`), nunca `requirePlatformAdmin`.
- **Dueño de cada prospecto:** `growth_leads.owner_user_id`. La regla vive en
  SQL (`growth_can_act`, `growth_lock_for_actor`): un prospector actúa sobre
  lo suyo o sobre lo que nadie tiene dentro de sus zonas; el primer envío o el
  alta manual (`growth_add_lead`) lo deja a su nombre; sólo el coordinador
  reasigna (`growth_assign_leads`). Toda RPC que cambia un prospecto recibe
  `p_actor_id`; pásalo siempre desde la ruta. Teléfono y correo son únicos
  por espacio y el conflicto dice quién lo trabaja (`growth_contact_owner`).
- **Firma por persona:** `{firma}` y `{nombre}` salen del miembro que manda el
  mensaje; «Para ti» muestra el nombre y el WhatsApp del dueño del prospecto,
  y los avisos de Telegram de un prospecto van a su dueño y a los coordinadores.
- **Prospección para negocios:** un tenant con la capacidad `prospecting` (plan
  Escala) tiene su propio espacio, creado al primer uso por
  `growth_tenant_workspace`. Ahí el rol sale de su propio equipo (owner o
  `prospects.manage` → coordinador, `prospects.work` → prospector), nunca de
  `growth_members`. El navegador elige el espacio con `?ws=<tenant>|tlaco`
  (cookie `growth_ws`) y el servidor siempre revisa el acceso. Su «Para ti» es
  su propuesta (`ParaOffer`, con `offer_title/offer_text/cta_label` de Motor y sus
  productos públicos); no tiene correo automático ni zonas de visita, y
  `{espacio}`/`{oferta}` nombran al negocio en sus mensajes.

- **Datos:** tablas `growth_*` y `tenant_acquisitions`, todas service-role.
  El estado de un prospecto (teléfono, correo, visita, etapa, siguiente
  canal) sólo cambia con `growth_record_outcome`; la cascada
  WhatsApp → correo → visita → sin contacto vive en `growth_next_channel`.
  No repliques esa lógica en TypeScript.
- **Interruptor:** sin `GROWTH_ENABLED=true` el tick, el bot y los avisos no
  hacen nada. `growth_settings.paused` pausa el correo.
- **Registro:** la atribución corre con `after()` en `/api/tenants` y nunca
  lanza (`attributeRegistration`). El token de «Para ti» llega como
  `?prospecto=`; sólo se guarda su hash.
- **WhatsApp:** no se envía nada solo. El bot arma tarjetas con `wa.me` y el
  dueño da Enviar desde su app; el resultado vuelve por los botones.
- **Correo:** Gmail por SMTP/IMAP con contraseña de aplicación. La
  contraseña vive en la variable que nombra `growth_mailboxes.secret_env_key`,
  nunca en la base. El pie de baja lo agrega `emailFooter` y no se edita.
- **Mensajes:** `growth_templates` son versiones inmutables; guardar usa
  `growth_save_template_version` (archiva la anterior). Variables en
  `constants/templateVariables.ts`.
- **Páginas por mensaje:** un prospecto tiene un solo token y cuatro páginas:
  `/para/[token]` (anuncios), `/tienda`, `/visita` y `/guardar`. La página de un
  mensaje sale de `growth_templates.page` o, si es nula, de `STEP_PAGE`
  (`constants/paraPages.ts`); `suggestPage` avanza a la siguiente que no ha
  visto y nunca ofrece la visita fuera de `visit_municipios`. Cuando la página
  no es la del mensaje, el texto sale del paso `mandar_<página>`
  (`prepareWhatsappMessage`). Todo link se arma con `leadLinkUrl(token, "para",
  page)`, nunca a mano. Pasar de una página a otra es `para_page`, no otra visita.
- **Tienda de muestra:** `buildParaStore` (fotos del giro, `GIRO_STORE` y lo que
  el dueño cambió en `ad_edits.prod` y `store_prefs`). Sin foto va con su color.
  Al registrarse, `applyProspectStore` pasa ese color y ese precio a la tienda
  real. Una tienda nueva queda en línea pero sin abrir pedidos: no prometas
  «ya recibe pedidos».
- **Visitas:** cada quien tiene sus `growth_members.visit_hours`
  (`/dashboard/prospeccion/horarios`); el calendario es `visitCalendar` y quien
  aparta la hora es `growth_book_visit`, que no deja dos negocios en la misma.
- **Buscar y ubicar:** `growth_search_leads` busca en `growth_leads.search_text`
  (nombre, calle, colonia, municipio, referencia y teléfono, sin acentos) y
  decide quién ve qué. Un punto corregido a mano lleva `place_fixed_at` y la
  importación ya no lo mueve.
- **Cron:** `growth_cron_tick()` existe tras la migración pero no se agenda;
  se activa con `supabase/snippets/growth_cron_schedule.sql`.
- **Variables:** `GROWTH_ENABLED`, `GROWTH_CRON_SECRET`,
  `GROWTH_MAILBOX_<n>_PASSWORD`, `TELEGRAM_BOT_TOKEN`,
  `TELEGRAM_WEBHOOK_SECRET`, `GROWTH_POSTAL_ADDRESS`, `GROWTH_WHATSAPP_NUMBER`,
  `INEGI_DENUE_TOKEN` (importar desde la API del DENUE) y `GROWTH_LINK_SECRET`
  (opcional: sella el link «Para ti» para reusarlo; sin ella se usa la service role)
  y `NEXT_PUBLIC_CARTO_API_KEY` (mosaicos del mapa, llave gratis en
  carto.com/basemaps/apikey; sin ella el mapa usa OpenStreetMap) e `IA_GEMINI`
  (o `GEMINI_API_KEY`; seguimientos escritos con IA en `src/lib/ai/gemini.ts`).
- **Mensaje siguiente:** qué mandar lo decide `growth_lead_next_action` con el
  historial (enviados, vistas, dudas, visitas, respuestas); el cuándo, el trigger
  `growth_leads_next_step`. El texto enviado queda en `payload.body` del evento.
- **Enviar = enviado:** tocar «Enviar por WhatsApp» registra `whatsapp_sent` al
  momento (`keepalive`); «¿No se envió?» lo corrige con `no_whatsapp` o
  `wrong_number`. Nunca se envía WhatsApp sin que la persona lo abra.
- **Versiones del mensaje:** `pickVariant` reparte primero las versiones con menos
  de 15 envíos y luego da 7 de cada 10 a la que más gente lleva a abrir su tienda
  (`growth_variant_stats`). Ningún primer mensaje va sin `{link}`.
- **Diseños de «Para ti»:** `clasica`, `tienda` y `hazla`, fijos por enlace a
  partir del hash del token (`paraDesignFromHash` = SQL de
  `growth_para_design_stats`); `?d=` sólo previsualiza.
- **Limpieza:** `growth_cold_leads` + `growth_bulk_drop` dan de baja de un jalón a
  quien nunca abrió su tienda ni contestó.
- **«Para hoy» completo:** `loadBoard` devuelve `due` (todo lo vencido o de hoy,
  hasta `DUE_LIMIT`) con el mismo filtro que `due_today` de
  `growth_pipeline_counts`; las columnas siguen limitadas a 25. No armes «Para
  hoy» con las columnas o el número no cuadra.
- **Modo fila:** «Empezar» o tocar un negocio guarda la lista en `sessionStorage`
  (`services/leadQueue.ts`) y la ficha muestra «n de N · Siguiente»
  (`LeadQueueBar`). La lista elegida vive en la URL (`lista=`).
- **Íconos animados:** sólo las tarjetas de sección usan `@animateicons/react`
  (trazos de Lucide, respeta reducir movimiento); el resto sigue con `lucide-react`.
- **Tlaco IA:** la moneda de «Tlaco te lo enseña» (`components/brand/TlacoMascot`)
  en su propia tarjeta, arriba de «Tu día». Cuando la tarjeta sale de la
  pantalla queda flotando abajo a la derecha (`TlacoAiFab`, saluda una vez al
  día; «Entendido» o ✕ la dejan sólo flotando el resto del día); en la ficha flota siempre (`TlacoAiLauncher`) y abre «Para activar». Los pasos del día salen de reglas puras
  (`helpers/todayPlan.ts`: día y hora de CDMX, `WRITE_WINDOWS`); la IA sólo los
  redacta (`POST /api/growth/assistant/today`, tope `TODAY_AI_WAIT_MS`, si no
  llega se muestra el texto de las reglas). Se guarda por día y firma en
  `localStorage`, sólo si lo escribió la IA. Las dudas para activar
  (`POST /api/growth/assistant/ask`, sólo en el espacio de Tlaco) contestan sólo
  con `buildKnowledge`, que lee la plataforma: funciones del landing
  (`PLATFORM_CAPABILITIES`), planes vivos de `billing_plans`, comisiones de
  `commissionConfig`, FAQ y pasos de activación. Las frecuentes no llaman a la
  IA. Cada respuesta se guarda en `growth_ai_answers` por `questionKey` (pregunta
  normalizada) y versión del conocimiento: la misma duda, escrita distinto, no se
  paga dos veces, y un cambio de precio o comisión invalida lo viejo solo.
  Tlaco IA llama a Gemini con `thinkingLevel: "minimal"` y tope de tokens. Un
  tema nuevo = una entrada en `TLACO_AI_TOPICS` y su pestaña. El video vive en
  `public/tour/` (no se precachea en el SW).
- **Carga y clics:** Prospección usa `NavigationFeedback` (barra azul al tocar un
  enlace, compartido con el storefront), `press-feedback` (atenuado al presionar)
  y `template.tsx` con `page-enter`. Prospectos espera tablero, activación y
  «Mi día» detrás de `ProspectsSkeleton` y entra completo; navega con `<Link>`,
  no con `router.push`, para que haya barra.
- **Carga del DENUE:** desde Prospección → Importar (`growth_imports`, una fila
  por trabajo con cursores; el cron termina lo que no quepa en la petición) o
  por consola: `npx tsx --env-file=.env.local scripts/growth/importDenue.ts <csv> --dry-run`.
  El CSV vive en `data/growth/` (ignorado por git). Giro → clases SCIAN en
  `constants/denue.ts`.
- **Reversas:** cada migración del motor tiene su `supabase/snippets/*_rollback.sql`;
  se aplican de la más nueva a la más vieja.

---

## 7. Anti-patrones explícitamente cazados en este repo

| Anti-patrón                                          | Dónde se corrigió                          |
| ----------------------------------------------------- | -------------------------------------------- |
| `DeviceNamePrompt` construyendo su propio hero + sheet | Ahora usa `<CustomerScreenLayout>`           |
| `TableSession` con `fetch()` inline + interface `ResolveResponse` | Ahora usa `useTableSession` + `tableClientService.resolveTableSession` + `interfaces/tableSession.ts` |
| `TableQRClient` con fetch inline para nombre + items + interfaces + helpers | Ahora usa `useDeviceNaming`, `useTableCart`, `TableHeader`, `TableCtaBar`, `helpers/format` |
| `formatCurrency` duplicado en 12+ archivos de componente | Ahora se importa de `features/qr/helpers/format` |
| `MesasPage` renderizando `ModalShell` + `BottomSheet` en paralelo para responsive | Ahora usa `<FormSheet>` (sheet móvil + modal desktop en uno) |
| `<div className="rounded-2xl border border-emerald-200 ...">` banners duplicados entre pantallas | Ahora usan `<Notification tone="success\|error\|warning\|info">` |
| `<label><input className="...">` bloques duplicados entre forms | Ahora usan `<FormInput label icon error optional>` |
| `PaymentMethodStep` renderizando su propio back button + card de header duplicada | Ahora vive dentro de `<CustomerScreenLayout>` con `<PaymentMethodHero>` como hero |
| `METHOD_META`/`METHOD_LABELS`/`METHOD_ICONS` redeclarado en `CustomerPayModal`, `PaymentMethodStep`, `PaymentReceipt`, `PendingPaymentsCard` | Ahora en `features/qr/constants/paymentMethodMeta.ts` — única fuente de verdad |
| `TableMenuGrid` renderizando todos los productos a la vez (1000+ inutilizable) | Ahora usa `useMenuFilter` (búsqueda + render por chunks vía IntersectionObserver) + `MenuProductCard` + `MenuSearchBar` |
| Header `<h1>` + descripción + botón "Nuevo…" copy-pasteado en cada página del dashboard | Ahora `<PageHeader title description action>` en `src/components/admin/PageHeader.tsx` |
| Filtros con pills + count badges reimplementados en `qr/page.tsx`, `mesas/page.tsx`, `TablesFilterTabs.tsx` con el mismo Tailwind | Ahora `<FilterTabs>` (`@/components/ui/FilterTabs`), con `TablesFilterTabs` como wrapper delgado |
| Estados vacíos (`border-dashed` + icon circle + h2 + descripción + CTA) replicados en `mesas/page`, `qr/page`, `cuentas-bancarias/page` | Ahora `<EmptyState icon title description action>` |
| Status pills (`bg-emerald-100 text-emerald-800` + dot) inline en `TableListCard`, `QRCodeCard`, `mesas/[mesaId]`, `BankAccountCard` | Ahora `<StatusBadge tone label>` |
| Toast `createPortal` ad-hoc dentro de `cuentas-bancarias/page` | Ahora `<Toast message tone onDone>` en `src/components/ui/Toast.tsx` |
| Botones pequeños `inline-flex min-h-[36px] rounded-lg border …` copy-pasteados en 5+ cards | Ahora `adminActionButtonSecondary \| Primary \| Danger` desde `actionButtonClasses.ts` |
| Cards de listado con la misma estructura (icon + title + meta + badge + actions) reescritas en `TableListCard`, `QRCodeCard`, `BankAccountCard` | Ahora extienden `<AdminListCard>` (composición vía props `thumbnail`, `meta`, `badge`, `body`, `actions`) |
| Detalle de mesa solo accesible navegando a `/mesas/[mesaId]` (round-trip completo para un check rápido) | Ahora `MesaDetailContent` se reusa en un `FormSheet` modal desde la lista Y en la página standalone (fallback para links directos) |
| Opción "Cobré fuera del sistema" en `CloseTableDialog` solo cancelaba la orden sin marcarla pagada (`paid_total` nunca se actualizaba) | Ahora `closeTableOrder` liquida la orden como `paid` cuando el motivo es `paid_outside_system` — mismo shape de settlement que `payFullOrder` |
| `useTablesList` con `refreshInterval` de polling continuo para el estado ocupada/libre | Ahora revalida forzado al entrar (bypassa el dedupe de SWR) + `refresh()` manual — el polling de 8s se quitó porque ocupada/libre solo cambia por acciones reales, no cada pocos segundos |
| 9 layouts del sitio público (`ClassicLayout`, `DarkLayout`…) casi idénticos, cada uno con su footer copiado | Ahora un solo `StoreShell` + `STORE_THEMES` (tokens `--store-*` por `layout_variant`) |
| `filterActivePromotions`, `buildWhatsAppUrl` y la consulta del tenant por `site_slug` repetidos en cada página de `/sitio` | Ahora `features/sitio/helpers/promotions.ts`, `helpers/storeLinks.ts` y `services/storefrontService.ts` (`getStoreTenant` con `cache()`) |
| Texto del comerciante (`welcome_text`, `body`, `welcome_message`, `map_embed`) renderizado con `dangerouslySetInnerHTML` en el sitio público | Ahora se renderiza como texto (`whitespace-pre-line`); el mapa pasa por `extractMapEmbedSrc` (solo iframes de Google Maps) |
| `<button>` "Agregar" anidado dentro del `<Link>` de `PromotionCard` | Ahora el título es un stretched link y el botón es hermano (`relative z-10`) |
| Precio de pack (`bundle_price`) aplicado a un producto comprado solo; dos fórmulas distintas para repartir el pack | Ahora `bestUnitPromotion` ignora packs/NxM y `allocatePackPrice` es la única fórmula (`src/lib/offers/pricing.ts`) |
| Pack agregado como líneas sueltas que el cliente podía editar o borrar una por una conservando el precio de pack | Ahora el pack es un grupo (`public_cart_items.group_id`) manejado sólo por `cartLineService` |
| Checkout cobrando `price_snapshot` aunque la promo ya venció o se pausó | Ahora `repriceCart` corre antes de crear la orden y responde 409 si cambió algo |
| `/api/promotions` autorizando con `role.name === "owner"` y borrando en duro | Ahora `requirePermission("promotions.write")`, `save_promotion` transaccional y archivado |
| Webhook de suscripción creando la orden antes del registro idempotente y ya "pagada" (duplicados, sin stock, periodo 1 doble) | Ahora reclama el cobro primero, liquida la orden original en el cobro 1 y crea renovaciones pendientes→pagadas |

Al detectar cualquiera de estos patrones en código nuevo, refactoriza
ANTES de entregar.

---

## 8. Reutilizar antes de crear

Ver `clean-code` §"reuse" (implícito en la regla de promoción de
helpers). Regla operativa de este repo: antes de escribir un componente,
hook, servicio o helper nuevo, `Grep`/`Glob` sobre
`src/features/{name}/`, `src/lib/`, `src/components/ui/` — si algo
parecido existe, extiéndelo (agrega una prop, agrega una opción al hook)
en vez de crear `ComponentV2.tsx` junto al original.

---

## 9. Checklist al cerrar un cambio

- [ ] `clean-code` §"Before shipping" completo (bucket correcto,
      comentarios, formularios declarativos, promoción de helpers,
      skeletons, performance, security gate).
- [ ] Estructura del feature respetada (§2 de este archivo).
- [ ] Pantallas customer-facing usan `<CustomerScreenLayout>` +
      primitivas (`DESIGN_SYSTEM.md`).
- [ ] API routes: auth → tenant check → validación → operación →
      response, con `resolveUserError`.
- [ ] Servicios server-side devuelven `ServiceResult<T>` y rutas usan
      `serviceErrorToResponse`.
- [ ] Si toca Mercado Pago: §6.1 completo (`fee_absorbed_by`,
      `auto_return` guard, error real propagado, `external_reference`
      prefijado).
- [ ] `npx tsc --noEmit` y `npm run lint` limpios.

Si falta una casilla, el cambio no está terminado.
