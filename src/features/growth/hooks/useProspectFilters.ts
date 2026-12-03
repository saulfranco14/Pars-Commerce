import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { leadFiltersQuery, parseLeadFilters } from "@/features/growth/helpers/leadFiltersQuery";

import type { LeadFilters } from "@/features/growth/interfaces/lead";

/** The filters every Prospectos tab shares; they live in the URL so a reload or the back button keeps them. */
export function useProspectFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const filters = parseLeadFilters(useSearchParams());

  function navigate(next: LeadFilters) {
    const query = leadFiltersQuery(next);
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }


  return {
    filters,

    update: (patch: Partial<LeadFilters>) => navigate({ ...filters, ...patch, page: patch.page ?? 1 }),
    /** Filters off, staying on the same tab. */
    clear: () => navigate({ vista: filters.vista }),
  };
}
