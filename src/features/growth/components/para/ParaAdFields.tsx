"use client";

import { FormInput } from "@/components/ui/FormInput";

import { AD_FIELDS } from "@/features/growth/constants/prospectAds";

import type { ParaAdFieldsProps } from "@/features/growth/interfaces/paraAds";

/** Text plus price (or address) of the selected ad; the ad redraws as they type. */
export function ParaAdFields({ page }: ParaAdFieldsProps) {
  const fields = AD_FIELDS[page.selected];
  return (
    <div className={`grid min-w-0 flex-1 gap-3 ${fields[1].numeric ? "grid-cols-[minmax(0,1fr)_7.5rem]" : "grid-cols-1 sm:grid-cols-2"}`}>
      {fields.map((spec) => (
        <FormInput
          key={`${page.selected}-${spec.field}`}
          label={spec.label}
          value={page.values[spec.field]}
          maxLength={spec.maxLength}
          inputMode={spec.numeric ? "numeric" : "text"}
          onChange={(event) => page.setField(spec.field, event.target.value)}
        />
      ))}
    </div>
  );
}
