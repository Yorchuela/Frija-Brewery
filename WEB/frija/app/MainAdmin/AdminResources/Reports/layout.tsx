import ReportesLayout from "./reportes_layout";

export const instant = false;

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ReportesLayout>{children}</ReportesLayout>;
}
