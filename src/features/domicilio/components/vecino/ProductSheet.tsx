"use client";

import { Check, ChevronLeft, Loader2, Minus, PencilLine, Plus, Scale } from "lucide-react";

import { useProductPick } from "@/features/domicilio/hooks/useProductPick";
import { NeighborPhoto } from "@/features/domicilio/components/vecino/NeighborPhoto";
import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { adminActionButtonIcon, adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";

import { MONEY_PRESETS } from "@/features/domicilio/constants/neighbor";
import { neighborChip, roundOnPhoto } from "@/features/domicilio/constants/neighborClasses";
import { priceTag } from "@/features/domicilio/helpers/listLine";
import { gramsForMoney, gramsLabel, priceForGrams } from "@/features/domicilio/helpers/productSale";
import { formatPesos } from "@/features/qr/helpers/format";

import type { ProductPickProps, ProductSheetProps } from "@/features/domicilio/interfaces/neighborComponents";

const groupLabel = "text-sm font-bold text-foreground";
const amountChip = (on: boolean) => `${neighborChip(on)} min-h-14 flex-col gap-0 rounded-2xl`;

/** V33/V34: how much, how it is wanted and a note, priced before it goes to the list. */
export function ProductSheet({ picked, onClose }: ProductSheetProps) {
  return picked ? <ProductPick key={picked.product.id} picked={picked} onClose={onClose} /> : null;
}

function ProductPick({ picked, onClose }: ProductPickProps) {
  const { product, businessName } = picked;
  const pick = useProductPick(product, onClose);
  const { sale } = product;

  return (
    <FormSheet
      isOpen
      onClose={onClose}
      title={product.name}
      hideHeader
      dismissible={!pick.saving}
      footer={
        <div className="grid gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className={`min-w-0 truncate text-sm ${pick.complete ? "text-muted-foreground" : "font-semibold text-amber-700"}`}>{pick.summary}</p>
            {pick.total !== null ? <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">{formatPesos(pick.total)}</p> : null}
          </div>
          <button type="button" onClick={() => void pick.add()} disabled={!pick.complete || pick.saving} className={`${adminActionButtonPrimary} min-h-12 w-full rounded-2xl text-base`}>
            {pick.saving ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
            {pick.saving ? "Agregando…" : "Agregar"}
          </button>
        </div>
      }
    >
      <div className="grid gap-5">
        <div className="relative -mx-5 aspect-16/10 bg-border-soft md:-mx-6">
          {product.imageUrl ? <NeighborPhoto src={product.imageUrl} alt={product.name} sizes="(max-width: 768px) 100vw, 512px" priority /> : null}
          <button type="button" onClick={onClose} aria-label="Cerrar" className={`${roundOnPhoto} absolute left-3 top-3`}>
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="grid gap-1">
          <h2 id="form-sheet-title" className="text-2xl font-bold tracking-tight text-foreground">
            {product.name}
          </h2>
          <p className="text-sm text-muted-foreground">
            {businessName} · <span className="font-bold text-foreground">{priceTag(product.price, sale)}</span>
          </p>
          {product.description ? <p className="text-sm text-muted-foreground">{product.description}</p> : null}
        </div>

        {pick.byKilo ? (
          <section className="grid gap-3" aria-label="¿Cuánto?">
            <p className={groupLabel}>¿Cuánto?</p>
            {sale.by_money ? (
              <div role="radiogroup" aria-label="Cómo lo pides" className="grid grid-cols-2 gap-1 rounded-2xl bg-border-soft/70 p-1">
                {(["peso", "dinero"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={pick.mode === mode}
                    onClick={() => pick.setMode(mode)}
                    className={`min-h-11 cursor-pointer rounded-xl text-sm font-semibold transition-colors ${pick.mode === mode ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground"}`}
                  >
                    {mode === "peso" ? "Por peso" : "Por dinero"}
                  </button>
                ))}
              </div>
            ) : null}

            {pick.mode === "peso" || !sale.by_money ? (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {sale.gram_options.map((grams) => {
                    const on = pick.otherGrams === null && pick.grams === grams;
                    return (
                      <button key={grams} type="button" aria-pressed={on} onClick={() => pick.pickGrams(grams)} className={amountChip(on)}>
                        <span>{gramsLabel(grams)}</span>
                        <span className="text-xs font-normal text-muted-foreground tabular-nums">{formatPesos(priceForGrams(product.price, grams))}</span>
                      </button>
                    );
                  })}
                  <button type="button" aria-pressed={pick.otherGrams !== null} onClick={() => pick.setOtherGrams(pick.otherGrams ?? "")} className={amountChip(pick.otherGrams !== null)}>
                    <span>Otro</span>
                    <span className="text-xs font-normal text-muted-foreground">en gramos</span>
                  </button>
                </div>
                {pick.otherGrams !== null ? (
                  <FormInput label="Gramos" icon={Scale} type="number" inputMode="numeric" min={50} max={20000} step={50} value={pick.otherGrams} onChange={(event) => pick.setOtherGrams(event.target.value)} autoFocus />
                ) : null}
              </>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {MONEY_PRESETS.map((money) => {
                    const on = pick.otherMoney === null && pick.money === money;
                    return (
                      <button key={money} type="button" aria-pressed={on} onClick={() => pick.pickMoney(money)} className={amountChip(on)}>
                        <span className="tabular-nums">{formatPesos(money)}</span>
                        <span className="text-xs font-normal text-muted-foreground">{gramsLabel(gramsForMoney(product.price, money))}</span>
                      </button>
                    );
                  })}
                  <button type="button" aria-pressed={pick.otherMoney !== null} onClick={() => pick.setOtherMoney(pick.otherMoney ?? "")} className={amountChip(pick.otherMoney !== null)}>
                    <span>Otro</span>
                    <span className="text-xs font-normal text-muted-foreground">en pesos</span>
                  </button>
                </div>
                {pick.otherMoney !== null ? (
                  <FormInput label="Pesos" icon={Scale} type="number" inputMode="decimal" min={1} max={5000} value={pick.otherMoney} onChange={(event) => pick.setOtherMoney(event.target.value)} autoFocus />
                ) : null}
              </>
            )}
          </section>
        ) : (
          <section className="flex items-center justify-between gap-3" aria-label="¿Cuántos?">
            <p className={groupLabel}>¿Cuántos?</p>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => pick.setPieces(pick.pieces - 1)} disabled={pick.pieces <= 1} aria-label="Uno menos" className={`${adminActionButtonIcon} rounded-full`}>
                <Minus className="h-4 w-4" aria-hidden />
              </button>
              <span className="min-w-8 text-center text-xl font-bold tabular-nums" aria-live="polite">
                {pick.pieces}
              </span>
              <button type="button" onClick={() => pick.setPieces(pick.pieces + 1)} aria-label="Uno más" className={`${adminActionButtonIcon} rounded-full`}>
                <Plus className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </section>
        )}

        {sale.specs.map((group) => (
          <section key={group.label} className="grid gap-2" aria-label={group.label}>
            <div className="flex items-baseline justify-between gap-2">
              <p className={groupLabel}>{group.label}</p>
              <span className="text-xs font-semibold text-muted-foreground">{group.multiple ? "Opcional" : "Elige uno"}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {group.choices.map((choice) => {
                const on = pick.isChosen(group.label, choice);
                return (
                  <button key={choice} type="button" aria-pressed={on} onClick={() => pick.toggle(group.label, choice, group.multiple)} className={neighborChip(on)}>
                    {on ? <Check className="h-4 w-4" aria-hidden /> : null}
                    {choice}
                  </button>
                );
              })}
            </div>
          </section>
        ))}

        {sale.allow_note ? (
          <FormInput label="Algo más" optional icon={PencilLine} maxLength={200} placeholder="Bien delgada, para milanesa" value={pick.note} onChange={(event) => pick.setNote(event.target.value)} />
        ) : null}

        {pick.limit !== null ? (
          <Notification tone="info" message={`Si pesa un poco más, pagas hasta 10% más: ${formatPesos(pick.limit)} como máximo. Si pasa de eso, te preguntamos antes.`} />
        ) : null}
        {pick.byKilo && pick.mode === "dinero" && pick.total !== null ? (
          <Notification tone="info" message={`Pagas exactamente ${formatPesos(pick.total)}. El peso es aproximado, como en el mostrador.`} />
        ) : null}
        {pick.error ? <Notification tone="error" message={pick.error} /> : null}
      </div>
    </FormSheet>
  );
}
