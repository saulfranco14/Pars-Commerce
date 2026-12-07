"use client";

import useSWR from "swr";

import { useFingerprint } from "@/hooks/useFingerprint";
import { LIST_API } from "@/features/domicilio/constants/routes";
import { addToList, fetchList, removeFromList, setListQuantity } from "@/features/domicilio/services/neighborApi";

import type { ListLineInput, NeighborList } from "@/features/domicilio/interfaces/list";

const EMPTY: NeighborList = { businesses: [], count: 0, total: 0 };

/** The neighbor's list on this device. Every change answers with the whole list, so the bar and the page agree. */
export function useNeighborList() {
  const fingerprint = useFingerprint();
  const { data, error, isLoading, mutate } = useSWR(fingerprint ? [LIST_API, fingerprint] : null, ([, device]) => fetchList(device), {
    revalidateOnFocus: true,
  });
  const apply = async (change: Promise<NeighborList>) => {
    const list = await change;
    await mutate(list, { revalidate: false });
    return list;
  };

  return {
    list: data ?? EMPTY,
    ready: Boolean(fingerprint),
    isLoading: Boolean(fingerprint) && isLoading,
    error: error instanceof Error ? error.message : null,
    add: (input: ListLineInput) => apply(addToList(fingerprint, input)),
    setQuantity: (itemId: string, quantity: number) => apply(setListQuantity(fingerprint, itemId, quantity)),
    remove: (itemId: string) => apply(removeFromList(fingerprint, itemId)),
  };
}
