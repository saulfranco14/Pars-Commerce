// The prospect's pages share these; their color comes from `--shop` (the business's) or Tlaco's blue.

/** One phone-wide column; on a computer it floats as a card. */
export const paraColumn = "mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-white text-[#1d1d1f] sm:my-8 sm:min-h-0 sm:overflow-hidden sm:rounded-4xl sm:shadow-xl";

export const paraPage = "min-h-dvh bg-white sm:bg-[#e9eef5]";

const pill = "inline-flex cursor-pointer items-center justify-center rounded-full text-center font-extrabold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-offset-3";

/** The one main button of each page. */
export const paraMain = `${pill} min-h-15 w-full px-6 text-lg`;

/** Two buttons side by side, or a smaller one inside a block. */
export const paraSmall = `${pill} min-h-12 px-6 text-base`;

export const paraLink = "inline-flex min-h-12 cursor-pointer items-center justify-center text-base font-bold underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-3";

export const paraLabel = "grid gap-2 text-base font-bold";

export const paraInput = "min-h-13 w-full rounded-2xl border border-[#b9b9c0] bg-white px-4 text-[17px] font-medium text-[#1d1d1f] placeholder:text-[#75757d] focus:border-[#2465d3] focus:outline-none focus:ring-3 focus:ring-[#2465d3]/25";

export const PARA_BLUE = "bg-[#2465d3] text-white focus-visible:outline-[#2465d3]";
export const PARA_INK = "bg-[#0f1c33] text-white focus-visible:outline-[#0f1c33]";
export const PARA_SHOP = "bg-(--shop) text-white focus-visible:outline-(--shop)";

/** Where the giro photos keep their subject: the shop's to the right, the product's near the top. */
export const PARA_PHOTO_POSITION = { shop: "object-cover object-[78%_40%]", product: "object-cover object-[70%_20%]" };
export const PARA_PHOTO_SHADE = "bg-linear-to-b from-[#140c08]/0 from-30% to-[#140c08]/88";
