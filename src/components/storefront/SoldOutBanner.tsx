import Image from "next/image";
import { BRAND_NAME } from "@/lib/brand";

export default function SoldOutBanner({ imageUrl }: { imageUrl?: string | null }) {
  return <div className="soldout-banner">{imageUrl ? <Image src={imageUrl} alt="Evento agotado" fill unoptimized sizes="(max-width: 760px) 95vw, 1000px" /> : <div><strong>¡Evento agotado!</strong><span>Gracias por participar con {BRAND_NAME}. Muy pronto habrá un nuevo evento.</span></div>}</div>;
}
