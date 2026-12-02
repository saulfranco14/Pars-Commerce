import * as yup from "yup";

export const starProductSchema = yup.object({
  name: yup.string().trim().min(2, "Escriba cómo se llama.").max(80, "Máximo 80 letras.").required("Escriba cómo se llama."),
  price: yup
    .string()
    .required("Escriba su precio.")
    .test("price", "Escriba un precio mayor a cero.", (value) => Number(value) > 0 && Number(value) < 1_000_000),
});
