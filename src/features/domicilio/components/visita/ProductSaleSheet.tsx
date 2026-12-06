"use client";

import { useState } from "react";
import { Package, Plus, Scale } from "lucide-react";

import { useProductSaleForm } from "@/features/domicilio/hooks/useProductSaleForm";
import { actionPair, adminActionButtonIcon, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { ImageUpload } from "@/components/ImageUpload";
import { SpecGroupEditor } from "@/features/domicilio/components/visita/SpecGroupEditor";
import { ToggleRow } from "@/features/domicilio/components/visita/ToggleRow";

import { KILO_GRAMS } from "@/features/domicilio/constants/deliveryGiros";
import { visitChip, visitLabel } from "@/features/domicilio/constants/visitClasses";
import { gramsLabel } from "@/features/domicilio/helpers/productSale";

import type { ProductSaleSheetProps } from "@/features/domicilio/interfaces/visitComponents";
import type { SoldBy } from "@/features/domicilio/interfaces/productSale";

const SOLD_BY: Array<{ value: SoldBy; label: string }> = [
  { value: "pieza", label: "Pieza" },
  { value: "kilo", label: "Kilo" },
  { value: "litro", label: "Litro" },
  { value: "paquete", label: "Paquete" },
];

/** A07: a product and how the neighbor orders it. */
export function ProductSaleSheet({ tenantId, product, isOpen, onClose, onSave }: ProductSaleSheetProps) {
  return (
    <FormSheet isOpen={isOpen} onClose={onClose} title={product ? product.name : "Nuevo producto"} icon={Package} maxWidth="max-w-xl">
      {isOpen ? <ProductSaleForm key={product?.id ?? "nuevo"} tenantId={tenantId} product={product} isOpen={isOpen} onClose={onClose} onSave={onSave} /> : null}
    </FormSheet>
  );
}

function ProductSaleForm({ tenantId, product, onClose, onSave }: ProductSaleSheetProps) {
  const editor = useProductSaleForm(product, async (values) => {
    await onSave(product?.id ?? null, values);
    onClose();
  });
  const { register, watch, setValue, formState } = editor.form;
  const { errors, isSubmitting } = formState;
  const { sale } = editor;
  const [question, setQuestion] = useState("");
  const kilo = sale.sold_by === "kilo";

  function addQuestion() {
    if (!question.trim()) return;
    editor.addGroup(question);
    setQuestion("");
  }

  return (
    <form noValidate onSubmit={editor.submit} className="grid gap-5">
      <ImageUpload tenantId={tenantId} productId={product?.id} currentUrl={watch("imageUrl")} onUploaded={(url) => setValue("imageUrl", url, { shouldDirty: true })} label="Foto del producto" />
      <FormInput label="Nombre" autoComplete="off" placeholder="Pechuga de pollo" error={errors.name?.message} {...register("name")} />

      <fieldset>
        <legend className={visitLabel}>Se vende por</legend>
        <div role="radiogroup" className="grid grid-cols-4 gap-2">
          {SOLD_BY.map((item) => (
            <button key={item.value} type="button" role="radio" aria-checked={sale.sold_by === item.value} onClick={() => editor.setSoldBy(item.value)} className={`${visitChip(sale.sold_by === item.value)} px-0`}>
              {item.label}
            </button>
          ))}
        </div>
      </fieldset>

      <FormInput label={kilo ? "Precio del kilo" : "Precio"} type="number" inputMode="decimal" step="0.5" min={0} placeholder="130" error={errors.price?.message} {...register("price", { valueAsNumber: true })} />

      {kilo ? (
        <>
          <fieldset>
            <legend className={visitLabel}>Cantidades que ofrece</legend>
            <div className="grid grid-cols-3 gap-2">
              {KILO_GRAMS.map((grams) => (
                <button key={grams} type="button" aria-pressed={sale.gram_options.includes(grams)} onClick={() => editor.toggleGrams(grams)} className={visitChip(sale.gram_options.includes(grams))}>
                  {gramsLabel(grams)}
                </button>
              ))}
            </div>
          </fieldset>
          <ToggleRow title="También por dinero" description="«$50 de pechuga»" checked={sale.by_money} onChange={(next) => editor.setSale({ by_money: next })} />
        </>
      ) : (
        <FormInput
          label="¿Cuánto pesa?"
          icon={Scale}
          optional
          type="number"
          inputMode="numeric"
          min={1}
          placeholder="Gramos"
          hint="Para saber quién lo puede llevar."
          value={sale.weight_g ?? ""}
          onChange={(event) => editor.setSale({ weight_g: event.target.value ? Math.round(Number(event.target.value)) : null })}
        />
      )}

      <div className="grid gap-3">
        <span className={visitLabel}>Qué le preguntamos al vecino</span>
        {sale.specs.map((group, index) => (
          <SpecGroupEditor
            key={`${group.label}-${index}`}
            label={group.label}
            choices={group.choices}
            multiple={group.multiple}
            onAddChoice={(choice) => editor.addChoice(index, choice)}
            onRemoveChoice={(choice) => editor.removeChoice(index, choice)}
            onToggleMultiple={() => editor.toggleMultiple(index)}
            onRemove={() => editor.removeGroup(index)}
          />
        ))}
        <div className="flex gap-2">
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              addQuestion();
            }}
            maxLength={40}
            placeholder="Corte, Piel, Término…"
            aria-label="Nueva pregunta"
            className="input-form min-h-11 min-w-0 flex-1 rounded-lg px-3 text-base text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/30"
          />
          <button type="button" onClick={addQuestion} aria-label="Agregar pregunta" className={adminActionButtonIcon}>
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="grid gap-1">
        <ToggleRow title="Nota del vecino" description="«Bien delgada», «para caldo»" checked={sale.allow_note} onChange={(next) => editor.setSale({ allow_note: next })} />
        <ToggleRow title="A la venta" description="Apágalo si no lo tiene." checked={watch("isPublic")} onChange={(next) => setValue("isPublic", next, { shouldDirty: true })} />
      </div>

      {errors.sale?.message ? <Notification tone="error" message={errors.sale.message} /> : null}
      {editor.error ? <Notification tone="error" message={editor.error} onDismiss={editor.clearError} /> : null}
      <div className={actionPair}>
        <button type="button" onClick={onClose} className={adminActionButtonSecondary}>
          Atrás
        </button>
        <button type="submit" disabled={isSubmitting} className={adminActionButtonPrimary}>
          {isSubmitting ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
