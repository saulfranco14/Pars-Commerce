export interface BannerData {
  name: string;
  /** «Suadero y pastor, $18». */
  starLine: string | null;
  hoursLine: string | null;
  /** Hex panel color; Tlaco blue when the business has none. */
  color: string | null;
  /** What the QR opens. */
  url: string;
  /** What is printed under the QR for people who type it. */
  shortLink: string;
  photoJpeg: Uint8Array | null;
  logoPng: Uint8Array;
}
