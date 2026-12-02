import RoleGuard from "../components/RoleGuard";

export default function MainClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleGuard roles={["CUSTOMER"]}>{children}</RoleGuard>
  );
}
