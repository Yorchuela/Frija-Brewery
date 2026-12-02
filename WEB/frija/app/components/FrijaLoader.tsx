
import "./FrijaLoader.css";

interface FrijaLoaderProps {
  titulo?: string;
  mensaje?: string;
  pantallaCompleta?: boolean;
}

export default function FrijaLoader({
  titulo = "Cargando información...",
  mensaje = "Preparando tu espacio de trabajo",
  pantallaCompleta = false,
}: FrijaLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={
        pantallaCompleta
          ? "frija-loader-pantalla"
          : "frija-loader-modulo"
      }
    >
      <div className="frija-loader-contenido">

        <div className="frija-loader-emblema">
          <div className="frija-loader-anillo" />
          <img
            src="/Images/login_logo.png"
            alt=""
            className="frija-loader-logo"
          />
        </div>

        <p className="frija-loader-marca">
          FRIJA BREWERY
        </p>

        <p className="frija-loader-titulo">
          {titulo}
        </p>

        <p className="frija-loader-mensaje">
          {mensaje}
        </p>

        <div className="frija-loader-barra" aria-hidden="true">
          <div className="frija-loader-progreso" />
        </div>

      </div>
    </div>
  );
}
