/** Share image of a solution page: its photo with the Tlaco wordmark, built by scripts/brand/buildBrandAssets.ts. */
export const SOLUTION_SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

export function solutionShareImage(path: string): string {
  return `/og/soluciones/${path}.jpg`;
}
