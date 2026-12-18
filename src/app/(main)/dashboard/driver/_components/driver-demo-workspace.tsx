"use client";

import { useState } from "react";

import { useRouter } from "next/navigation";

import { Activity, CarFront, Gauge, Plus, UsersRound } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { DriverDemoActivity } from "./driver-demo-activity";
import { DriverDemoAssignments } from "./driver-demo-assignments";
import { DriverDemoFormDialog } from "./driver-demo-form-dialog";
import { DriverDemoList } from "./driver-demo-list";
import { DriverDemoPerformance } from "./driver-demo-performance";

export type DriverDemoView = "list" | "assignments" | "activity" | "performance";

const views: Array<{ value: DriverDemoView; label: string; href: string; icon: typeof UsersRound }> = [
  { value: "list", label: "Conducteurs", href: "/dashboard/driver", icon: UsersRound },
  { value: "assignments", label: "Affectations", href: "/dashboard/driver/assignments", icon: CarFront },
  { value: "activity", label: "Activité & événements", href: "/dashboard/driver/activity", icon: Activity },
  { value: "performance", label: "Performance", href: "/dashboard/driver/performance", icon: Gauge },
];

export function DriverDemoWorkspace({ view }: { view: DriverDemoView }) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Gestion des conducteurs"
        description="Profils, affectations, activité de conduite et performance des conducteurs."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus data-icon="inline-start" />
            Nouveau conducteur
          </Button>
        }
      />

      <Alert>
        <UsersRound />
        <AlertTitle>Maquette — données fictives</AlertTitle>
        <AlertDescription>
          Les profils, affectations, trajets, événements et scores sont simulés. Les modifications restent temporaires
          dans cette session et aucune API n'est appelée.
        </AlertDescription>
      </Alert>

      <Tabs
        value={view}
        onValueChange={(value) => {
          const next = views.find((item) => item.value === value);
          if (next) router.push(next.href, { scroll: false });
        }}
      >
        <TabsList className="grid h-auto w-full grid-cols-2 sm:grid-cols-4">
          {views.map(({ value, label, icon: Icon }) => (
            <TabsTrigger key={value} value={value} className="h-auto min-w-0 gap-2 whitespace-normal px-2 py-2">
              <Icon data-icon="inline-start" />
              <span>{label}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {view === "list" ? <DriverDemoList /> : null}
      {view === "assignments" ? <DriverDemoAssignments /> : null}
      {view === "activity" ? <DriverDemoActivity /> : null}
      {view === "performance" ? <DriverDemoPerformance /> : null}

      <DriverDemoFormDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
