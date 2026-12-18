import type { ReactNode } from "react";

import { DriverDemoProvider } from "./_components/driver-demo-store";

export default function DriverLayout({ children }: { children: ReactNode }) {
  return <DriverDemoProvider>{children}</DriverDemoProvider>;
}
