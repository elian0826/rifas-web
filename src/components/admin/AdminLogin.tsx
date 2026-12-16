import { ArrowLeft, ArrowUpRight, CircleAlert, LoaderCircle, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { BRAND_FULL, BRAND_NAME } from "@/lib/brand";

export default function AdminLogin({
  email,
  password,
  loading,
  error,
  onEmailChange,
  onPasswordChange,
  onSubmit,
}: {
  email: string;
  password: string;
  loading: boolean;
  error: string;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return <main className="admin-auth-page">
    <Link className="admin-back" href="/"><ArrowLeft size={15} /> Volver a la página</Link>
    <section className="admin-auth-box">
      <span className="admin-brand-mark auri-3d-logo">AA</span><p className="admin-eyebrow">PANEL PRIVADO</p><h1>Todo bajo<br />control<span>.</span></h1>
      <p>Entra para gestionar los eventos y reservas de {BRAND_NAME}.</p>
      {error && <div className="admin-notice error" role="alert"><CircleAlert size={15} />{error}</div>}
      <form className="admin-login-form" onSubmit={onSubmit}>
        <label>Correo electrónico<input type="email" required autoComplete="username" value={email} onChange={(event) => onEmailChange(event.target.value)} placeholder="admin@tudominio.com" /></label>
        <label>Contraseña<input type="password" required autoComplete="current-password" value={password} onChange={(event) => onPasswordChange(event.target.value)} placeholder="Tu contraseña" /></label>
        <button type="submit" className="admin-primary-button" disabled={loading}>{loading ? <><LoaderCircle size={16} className="spin" /> Entrando...</> : <>Iniciar sesión <ArrowUpRight size={16} /></>}</button>
      </form>
      <div className="auth-footnote"><ShieldCheck size={14} /> Acceso protegido con Supabase Auth</div>
    </section>
    <span className="auth-side-note">{BRAND_FULL} · COLOMBIA</span>
  </main>;
}
