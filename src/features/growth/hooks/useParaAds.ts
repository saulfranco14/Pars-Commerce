"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { AD_KINDS } from "@/features/growth/constants/prospectAds";
import { fetchAdFiles, isAppleMobile, saveAdFiles, shareFiles } from "@/features/growth/helpers/adFiles";
import { adFieldValues, buildLeadAds, sanitizeAdEdits } from "@/features/growth/helpers/prospectAds";
import { paraAdImageUrl, removeParaData, saveParaAdEdit } from "@/features/growth/services/adsClient";
import { sendParaEvent } from "@/features/growth/services/paraClient";

import type { AdEdit, AdField, AdKind } from "@/features/growth/interfaces/prospectAds";
import type { ParaProspectData, ParaSaved } from "@/features/growth/interfaces/paraAds";

const SAVE_DELAY_MS = 700;
type Drafts = Record<AdKind, Required<AdEdit>>;
type Notice = { tone: "success" | "info" | "error"; message: string } | null;

/** The four ads of the page: typing redraws them at once and saves after a pause; files come from the server. */
export function useParaAds(token: string, data: ParaProspectData) {
  const [drafts, setDrafts] = useState<Drafts>(() => adFieldValues(data.source));
  const [selected, setSelected] = useState<AdKind>("prod");
  const [busy, setBusy] = useState<"download" | "share" | "remove" | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [saved, setSaved] = useState<ParaSaved | null>(null);
  const [removed, setRemoved] = useState(false);
  const pending = useRef<Partial<Record<AdKind, ReturnType<typeof setTimeout>>>>({});
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const edited = useRef(new Set<AdKind>());
  const prepared = useRef<{ key: string; files: Promise<File[]> } | null>(null);
  const preparesAhead = useRef(false);

  const edits = useMemo(() => sanitizeAdEdits(drafts), [drafts]);
  const ads = useMemo(() => buildLeadAds({ ...data.source, edits }), [data.source, edits]);
  const editsKey = JSON.stringify(edits);

  /** Files for the edits on screen, fetched once per version of them. */
  function filesFor(key: string): Promise<File[]> {
    if (prepared.current?.key !== key) {
      const files = fetchAdFiles((kind) => paraAdImageUrl(token, kind));
      prepared.current = { key, files };
      files.catch(() => {
        if (prepared.current?.files === files) prepared.current = null;
      });
    }
    return prepared.current.files;
  }

  // iPhone only shares files inside the tap, so they must be ready before it.
  useEffect(() => {
    const timers = pending.current;
    preparesAhead.current = isAppleMobile(navigator.userAgent, navigator.maxTouchPoints);
    if (preparesAhead.current) void filesFor(editsKey).catch(() => undefined);
    return () => Object.values(timers).forEach((timer) => timer && clearTimeout(timer));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first render only; later versions are prepared after each save.
  }, []);

  function flush(kind: AdKind, next: Required<AdEdit>, key: string) {
    const edit = sanitizeAdEdits({ [kind]: next })[kind] ?? {};
    saving.current = saving.current
      .then(() => saveParaAdEdit(token, kind, edit))
      .then(() => {
        if (preparesAhead.current && !Object.keys(pending.current).length) void filesFor(key).catch(() => undefined);
      })
      .catch(() => undefined);
  }

  function setField(field: AdField, value: string) {
    const kind = selected;
    const next = { ...drafts[kind], [field]: field === "price" ? value.replace(/\D/g, "") : value };
    const nextDrafts = { ...drafts, [kind]: next };
    setDrafts(nextDrafts);
    if (!edited.current.has(kind)) {
      edited.current.add(kind);
      sendParaEvent(token, "ad_edited", { payload: { kind, field } });
    }
    const timer = pending.current[kind];
    if (timer) clearTimeout(timer);
    pending.current[kind] = setTimeout(() => {
      delete pending.current[kind];
      flush(kind, next, JSON.stringify(sanitizeAdEdits(nextDrafts)));
    }, SAVE_DELAY_MS);
  }

  /** Waits for typed changes to reach the server, so the files match the screen. */
  async function settle() {
    for (const kind of AD_KINDS) {
      const timer = pending.current[kind];
      if (!timer) continue;
      clearTimeout(timer);
      delete pending.current[kind];
      flush(kind, drafts[kind], editsKey);
    }
    await saving.current;
  }

  async function adFiles(): Promise<File[]> {
    await settle();
    return filesFor(editsKey);
  }

  async function download() {
    setBusy("download");
    setNotice(null);
    try {
      const files = await adFiles();
      const outcome = await saveAdFiles(files);
      if (outcome === "retry") {
        setNotice({ tone: "info", message: "Ya están listos. Toque Descargar otra vez." });
        return;
      }
      if (outcome === "cancelled") return;
      sendParaEvent(token, "ads_downloaded", { payload: { count: files.length, via: outcome } });
      setSaved(outcome);
    } catch {
      setNotice({ tone: "error", message: "No se pudieron descargar. Revise su conexión e intente de nuevo." });
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    setBusy("share");
    setNotice(null);
    try {
      const files = await adFiles();
      const outcome = await shareFiles(files);
      if (outcome === "unsupported") setNotice({ tone: "info", message: "Su teléfono no deja compartir desde aquí. Descárguelos y súbalos a su Estado." });
      if (outcome === "shared") sendParaEvent(token, "ads_shared", { payload: { count: files.length } });
    } catch {
      setNotice({ tone: "error", message: "No se pudieron compartir. Intente con Descargar." });
    } finally {
      setBusy(null);
    }
  }

  async function removeData() {
    setBusy("remove");
    try {
      await removeParaData(token);
      setRemoved(true);
    } catch (err) {
      setNotice({ tone: "error", message: err instanceof Error ? err.message : "No pudimos quitar sus datos." });
    } finally {
      setBusy(null);
    }
  }

  return {
    ads,
    selected,
    select: setSelected,
    selectedAd: ads.find((ad) => ad.kind === selected) ?? ads[0],
    values: drafts[selected],
    setField,
    download,
    share,
    removeData,
    busy,
    notice,
    clearNotice: () => setNotice(null),
    saved,
    removed,
  };
}
