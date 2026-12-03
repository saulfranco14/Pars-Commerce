import { QRCodeSVG } from "qrcode.react";

/** The counter sign with their name and their store's QR, in their color. */
export function StoreSign({ name, url, className = "" }: { name: string; url: string; className?: string }) {
  return (
    <div className={`flex flex-col items-center justify-between gap-4 rounded-xl bg-(--shop) px-4.5 py-5 text-center text-white ${className}`}>
      <p className={`${name.length > 22 ? "text-xl" : "text-[27px]"} font-extrabold leading-none tracking-[-0.03em] text-balance wrap-anywhere`}>{name}</p>
      <span className="rounded-lg bg-white p-2.5 leading-none">
        <QRCodeSVG value={url} size={138} level="M" marginSize={0} fgColor="#1d1d1f" title={`Código QR de la tienda de ${name}`} />
      </span>
      <p className="text-[17px] font-extrabold leading-tight">Pida desde su celular</p>
    </div>
  );
}
