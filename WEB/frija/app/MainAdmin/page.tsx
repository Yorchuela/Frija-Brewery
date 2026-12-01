import Inicio from "./inicio";

// RoleGuard lee la sesión del navegador: esta página no se renderiza en el
// servidor, así que no se valida como navegación instantánea.
export const instant = false;

export default function InicioPage() {
  return <Inicio />;
}
