import { DriverDemoDetail } from "../_components/driver-demo-detail";
import { DriverDetail } from "./_components/driver-detail";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id.startsWith("driver-") || id.startsWith("demo-")) {
    return <DriverDemoDetail id={id} />;
  }
  return <DriverDetail id={id} />;
}
