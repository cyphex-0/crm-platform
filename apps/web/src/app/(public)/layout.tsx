import type { ReactNode } from "react";
import { AuthNavbar } from "../../components/layout/public-navbar";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AuthNavbar />
      <main
        id="main-content"
        className="section-tint-wash flex flex-1 flex-col items-center justify-center px-4 py-10 sm:py-14"
      >
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
