/** WhatsApp restricts a number that sends many cold messages in a short time: these keep each person under it. */
export const WHATSAPP_HOURLY_CAP = 10;
export const WHATSAPP_MIN_GAP_SECONDS = 60;
/** After a pause of a day or more, the daily cap comes back 5 at a time: 5, 10, 15… up to the person's goal. */
export const WHATSAPP_RETURN_STEP = 5;
export const WHATSAPP_LONG_PAUSE_HOURS = 20;
export const WHATSAPP_PAUSE_MAX_DAYS = 14;

export const WHATSAPP_PAUSE_OPTIONS = [
  { value: "hour", label: "Una hora" },
  { value: "tomorrow", label: "Hasta mañana" },
  { value: "3days", label: "Tres días" },
  { value: "week", label: "Una semana" },
] as const;
