"use client";

import { useEffect, useRef, useState } from "react";

import type { LegalDocumentVersion } from "@/features/legal/interfaces/legalOpening";

// The package is the contract and its four annexes.
const PACKAGE_SIZE = 5;

/** Marks each document of the package as read when its end comes into view. */
export function useReviewedDocuments(documents: LegalDocumentVersion[] | null, reading: boolean) {
  const readerRef = useRef<HTMLDivElement | null>(null);
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!reading || !documents?.length || !readerRef.current) return;
    const markers = readerRef.current.querySelectorAll<HTMLElement>("[data-legal-document-end]");
    const observer = new IntersectionObserver(
      (entries) => {
        const reached = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => (entry.target as HTMLElement).dataset.legalDocumentEnd)
          .filter((id): id is string => Boolean(id));
        if (!reached.length) return;
        setReviewedIds((current) => {
          const next = new Set([...current, ...reached]);
          return next.size === current.size ? current : next;
        });
      },
      // The wizard's footer covers the bottom of the screen.
      { threshold: 0.65, rootMargin: "0px 0px -92px 0px" },
    );
    markers.forEach((marker) => observer.observe(marker));
    return () => observer.disconnect();
  }, [documents, reading]);

  const ready = Boolean(documents && documents.length >= PACKAGE_SIZE);
  return {
    readerRef,
    reviewedIds,
    ready,
    allReviewed: ready && documents!.every((document) => reviewedIds.has(document.id)),
    markAll: () => setReviewedIds(new Set((documents ?? []).map((document) => document.id))),
  };
}
