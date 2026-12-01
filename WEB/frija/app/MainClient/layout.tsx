import RoleGuard from "../components/RoleGuard";

// Este layout envuelve todas las páginas dentro de /MainClient.
export default function MainClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Solo el rol CUSTOMER puede abrir este panel.
    <RoleGuard roles={["CUSTOMER"]}>{children}</RoleGuard>
  );
}
