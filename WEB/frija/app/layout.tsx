import type { Metadata } from "next";
import "./globals.css";
import ToastProvider from "./components/ToastProvider";

export const metadata: Metadata = {
  title: "FRIJA",
  description: "Distribution",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-[#202521] text-white">
        <ToastProvider>
        <main className="flex-1 flex flex-col">
          {children}
        </main>
        </ToastProvider>
      </body>
    </html>
  );
}