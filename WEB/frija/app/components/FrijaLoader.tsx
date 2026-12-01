import styles from "./FrijaLoader.module.css";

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
          ? styles.pantallaCompleta
          : styles.modulo
      }
    >
      <div className={styles.contenido}>
        <div className={styles.emblema} aria-hidden="true">
          <div className={styles.anilloBase} />
          <div className={styles.anillo} />

          <img
            src="/Images/login_logo.png"
            alt=""
            className={styles.logo}
          />
        </div>

        <p className={styles.marca}>
          FRIJA BREWERY
        </p>

        <p className={styles.titulo}>
          {titulo}
        </p>

        <p className={styles.mensaje}>
          {mensaje}
        </p>

        <div className={styles.barra} aria-hidden="true">
          <div className={styles.progreso} />
        </div>

        <p className={styles.pie}>
          Sistema de gestión y distribución
        </p>
      </div>
    </div>
  );
}