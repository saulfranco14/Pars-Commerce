import { redirect } from "next/navigation";

import { DOMICILIO_PATH } from "@/features/domicilio/constants/routes";

/** The short link printed on banners. */
export default function CercaPage() {
  redirect(DOMICILIO_PATH);
}
