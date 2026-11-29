"use client";

import { useId } from "react";
import { Save, Wallet } from "lucide-react";

import { useExpensesForm } from "@/features/ventas/hooks/useExpensesForm";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { SchemaFormFields } from "@/lib/forms/SchemaFormFields";

import { expensesFields } from "@/features/ventas/validations/expensesFields";

interface ExpensesSheetProps {
  tenantId: string;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

/** «Gastos del mes» for the daily minimum. */
export function ExpensesSheet({ tenantId, isOpen, onClose, onSaved }: ExpensesSheetProps) {
  const formId = useId();
  const form = useExpensesForm(tenantId, isOpen, () => {
    onSaved();
    onClose();
  });

  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      icon={Wallet}
      title="Gastos del mes"
      description="Con esto calculamos lo mínimo que tiene que vender al día para no perder. Solo lo ve su equipo."
      footer={
        <div className={actionPair}>
          <button type="button" onClick={onClose} className={adminActionButtonSecondary}>Cancelar</button>
          <button type="submit" form={formId} disabled={form.submitting || !form.isValid} className={adminActionButtonPrimary}>
            <Save className="h-4 w-4" aria-hidden />
            {form.submitting ? "Guardando…" : "Guardar"}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={form.handleSubmit(form.submit)} noValidate className="space-y-4">
        <SchemaFormFields fields={expensesFields} register={form.register} errors={form.errors} watch={form.watch} setValue={form.setValue} control={form.control} />
        {form.submitError ? <Notification tone="error" message={form.submitError} /> : null}
      </form>
    </FormSheet>
  );
}
