import { ImagePlus, LoaderCircle, Upload, X } from "lucide-react";


export default function ImageUpload({ label, value, busy, onFile, onRemove }: {
  label: string;
  value: string;
  busy: boolean;
  onFile: (file?: File) => void;
  onRemove: () => void;
}) {
  const inputId = `replace-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return <div className="upload-field">
    <span>{label}</span>
    {value ? <div className="upload-preview">
      <img src={value} alt={label} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      <button type="button" onClick={onRemove} aria-label={`Quitar ${label}`} disabled={busy}><X size={15} /></button>
    </div> : <label className={`upload-drop ${busy ? "is-busy" : ""}`}>
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => { onFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      <span className="upload-icon">{busy ? <LoaderCircle size={20} className="spin" /> : <ImagePlus size={20} />}</span>
      <b>{busy ? "Subiendo imagen..." : "Subir imagen"}</b>
      <small>JPG, PNG o WebP · Máximo 5 MB</small>
    </label>}
    {value && <button className="replace-image" type="button" disabled={busy} onClick={() => document.getElementById(inputId)?.click()}><Upload size={13} /> {busy ? "Subiendo..." : "Reemplazar"}</button>}
    {value && <input id={inputId} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => { onFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />}
  </div>;
}

