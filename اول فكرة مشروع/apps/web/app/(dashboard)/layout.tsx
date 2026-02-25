import { ReactNode } from "react";
import { Topbar } from "../../components/topbar";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-black via-zinc-950 to-purple-950">
      <Topbar />
      <div className="flex-1 px-4 pb-4 pt-2 md:px-6 md:pb-6">
        {children}
      </div>
    </div>
  );
}

