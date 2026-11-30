/** Tlaco's own prospecting workspace, seeded by 20261031000001_growth_workspaces. */
export const TLACO_WORKSPACE_ID = "00000000-0000-4000-8000-000000000001";

/** Which workspace the browser is working on: "tlaco" or a business's tenant id. The server checks access. */
export const GROWTH_WORKSPACE_COOKIE = "growth_ws";

/** Where «Prueba de prospecto» lives: no members, no Telegram chats, so its leads never reach lists, stats or alerts. */
export const TEST_WORKSPACE_ID = "00000000-0000-4000-8000-000000000002";

/** A real spot in Nezahualcóyotl, so the test page shows a real neighborhood around it. */
export const TEST_PROSPECT_PLACE = { municipio: "Nezahualcóyotl", colonia: "Benito Juárez", lat: 19.40061, lng: -99.01483 };
