import { describe, expect, it } from "vitest";

import { PARA_PAGES, PAGE_STEP, STEP_PAGE } from "@/features/growth/constants/paraPages";
import { TEMPLATE_STEPS } from "@/features/growth/constants/templateVariables";
import { eventPage, looksLikeOrderForm, openedPages, pageOptions, sentPages, suggestPage, templatePage } from "@/features/growth/helpers/paraPages";

import type { ParaPage } from "@/features/growth/interfaces/paraPages";

const seen = (...pages: ParaPage[]) => new Set(pages);

describe("suggestPage", () => {
  it("lleva a la página del mensaje mientras no la haya visto", () => {
    expect(suggestPage("tienda", seen("anuncios"), true)).toBe("tienda");
    expect(suggestPage("anuncios", seen(), true)).toBe("anuncios");
  });

  it("si ya la vio, sigue con la que le falta y nunca repite mientras quede una", () => {
    expect(suggestPage("anuncios", seen("anuncios"), true)).toBe("tienda");
    expect(suggestPage("tienda", seen("anuncios", "tienda"), true)).toBe("visita");
    expect(suggestPage("tienda", seen("anuncios", "tienda", "visita"), true)).toBe("guardar");
  });

  it("donde no se visita, en vez de agendar ofrece guardar", () => {
    expect(suggestPage("visita", seen(), false)).toBe("guardar");
    expect(suggestPage("tienda", seen("tienda"), false)).toBe("guardar");
  });

  it("cuando ya vio todo se queda en la del mensaje", () => {
    expect(suggestPage("tienda", seen(...PARA_PAGES), true)).toBe("tienda");
  });
});

describe("páginas en el historial", () => {
  const event = (type: string, payload: Record<string, unknown> = {}) => ({ type, payload });

  it("los links de antes abrían sus anuncios", () => {
    expect(eventPage(event("para_viewed"))).toBe("anuncios");
    expect([...openedPages([event("para_viewed"), event("para_page", { page: "tienda" }), event("whatsapp_sent", { page: "visita" })])]).toEqual(["anuncios", "tienda"]);
  });

  it("un mensaje sin link no cuenta como página mandada", () => {
    expect([...sentPages([event("whatsapp_sent", { page: null }), event("whatsapp_sent", { page: "guardar" })])]).toEqual(["guardar"]);
  });
});

describe("pageOptions", () => {
  it("dice cuál es la sugerida, cuáles ya vio y cuál no se ofrece ahí", () => {
    expect(pageOptions({ suggested: "tienda", opened: seen("anuncios"), sent: seen("anuncios", "guardar"), visits: false })).toEqual([
      { page: "anuncios", state: "seen", available: true },
      { page: "tienda", state: "suggested", available: true },
      { page: "visita", state: "new", available: false },
      { page: "guardar", state: "sent", available: true },
    ]);
  });
});

describe("a dónde lleva cada mensaje", () => {
  it("cada paso tiene su página y cada página su mensaje propio", () => {
    for (const step of [...TEMPLATE_STEPS.whatsapp, ...TEMPLATE_STEPS.email]) expect(STEP_PAGE).toHaveProperty(step.value);
    for (const page of PARA_PAGES) expect(STEP_PAGE[PAGE_STEP[page]]).toBe(page);
  });

  it("la página elegida en Motor manda sobre la del paso", () => {
    expect(templatePage({ step: "si", page: "guardar" })).toBe("guardar");
    expect(templatePage({ step: "si", page: null })).toBe("tienda");
  });
});

describe("looksLikeOrderForm", () => {
  it("reconoce la respuesta automática que pide los datos del pedido", () => {
    expect(looksLikeOrderForm("¡Hola! Para tu pedido mándanos: Nombre, Dirección, Forma de pago")).toBe(true);
  });

  it("no confunde una respuesta normal", () => {
    expect(looksLikeOrderForm("Sí me gustaron, gracias. ¿Cuál es su nombre?")).toBe(false);
    expect(looksLikeOrderForm(null)).toBe(false);
  });
});
