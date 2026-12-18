"use client";

import { useState } from "react";

import Link from "next/link";

import { ArrowLeft, Building2, Link2, Pencil, RefreshCw, Truck, UsersRound } from "lucide-react";
import { toast } from "sonner";

import { DetailList } from "@/components/detail-list";
import { EmptyState } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import { driverStatusMeta } from "@/types/driver";

import { DEMO_VEHICLES } from "./driver-demo-data";
import { DriverDemoFormDialog } from "./driver-demo-form-dialog";
import { useDriverDemoStore } from "./driver-demo-store";
import { licenseState } from "./license-state";

const statusTones = {
  active: "success",
  inactive: "neutral",
  suspended: "danger",
} as const;

export function DriverDemoDetail({ id }: { id: string }) {
  const { drivers } = useDriverDemoStore();
  const [editOpen, setEditOpen] = useState(false);
  const driver = drivers.find((item) => item.id === id);

  if (!driver) {
    return (
      <div className="flex flex-col gap-4">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/dashboard/driver" prefetch={false}>
            <ArrowLeft data-icon="inline-start" />
            Conducteurs
          </Link>
        </Button>
        <Card>
          <CardContent>
            <EmptyState
              icon={<UsersRound />}
              title="Conducteur introuvable"
              description="Ce conducteur fictif n'existe pas dans la maquette actuelle."
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  const mainVehicle = DEMO_VEHICLES.find((item) => item.id === driver.mainVehicleId);
  const authorizedVehicles = DEMO_VEHICLES.filter((item) => driver.authorizedVehicleIds.includes(item.id));
  const permis = licenseState(driver.licenseExpiresOn);
  const initials = `${driver.firstName.slice(0, 1)}${driver.lastName.slice(0, 1)}`.toUpperCase();

  function mockAction(message: string) {
    toast.info(message, { description: "Action de maquette — aucune donnée n'est envoyée à l'API." });
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/dashboard/driver" prefetch={false}>
            <ArrowLeft data-icon="inline-start" />
            Conducteurs
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-14">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="font-medium text-2xl leading-none tracking-tight sm:text-3xl">
              {driver.firstName} {driver.lastName}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-sm">
              <span>Matricule {driver.employeeCode}</span>
              <StatusBadge tone={statusTones[driver.status]}>{driverStatusMeta[driver.status].label}</StatusBadge>
              <StatusBadge tone="info" dot={false}>
                {driver.organization}
              </StatusBadge>
              {permis ? (
                <StatusBadge tone={permis === "expired" ? "danger" : "warning"} dot={false}>
                  Permis {permis === "expired" ? "expiré" : "bientôt expiré"}
                </StatusBadge>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => mockAction("Fiche actualisée")}>
            <RefreshCw data-icon="inline-start" />
            Actualiser
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil data-icon="inline-start" />
            Modifier
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Informations</CardTitle>
              <CardDescription>Identité, coordonnées et permis de conduire.</CardDescription>
            </CardHeader>
            <CardContent>
              <DetailList
                items={[
                  { label: "Prénom", value: driver.firstName },
                  { label: "Nom", value: driver.lastName },
                  { label: "Matricule", value: driver.employeeCode },
                  { label: "Téléphone", value: driver.phone },
                  { label: "E-mail", value: driver.email || "—" },
                  { label: "N° de permis", value: driver.licenseNumber, mono: true },
                  { label: "Catégories", value: driver.licenseCategories.join(" · ") },
                  { label: "Permis valable jusqu'au", value: formatDate(driver.licenseExpiresOn) },
                  { label: "Adresse", value: driver.address || "—" },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>Équipes</CardTitle>
              <CardDescription>Équipes de conducteurs de son organisation.</CardDescription>
              <CardAction>
                <Button size="sm" onClick={() => mockAction("Ajout à une équipe")}>
                  <UsersRound data-icon="inline-start" />
                  Ajouter à des équipes
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              <EmptyState
                icon={<UsersRound />}
                title="Aucune équipe"
                description="Ce conducteur n'appartient à aucune équipe."
              />
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Organisation</CardTitle>
              <CardDescription>Le conducteur ne conduit que les véhicules de cette organisation.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Building2 />
                </div>
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-medium text-sm">{driver.organization}</span>
                  <span className="truncate text-muted-foreground text-xs">Client fictif</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>Véhicule</CardTitle>
              <CardDescription>Véhicule principal et véhicules autorisés.</CardDescription>
              <CardAction className="flex gap-2">
                {mainVehicle ? (
                  <Button size="sm" variant="outline" onClick={() => mockAction("Détachement du véhicule")}>
                    <Link2 data-icon="inline-start" />
                    Détacher
                  </Button>
                ) : null}
                <Button size="sm" variant="outline" onClick={() => mockAction("Changement de véhicule")}>
                  <Link2 data-icon="inline-start" />
                  {mainVehicle ? "Changer" : "Rattacher"}
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              {mainVehicle ? (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <Truck />
                    </div>
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-medium text-sm">{mainVehicle.registration}</span>
                      <span className="truncate text-muted-foreground text-xs">{mainVehicle.label}</span>
                    </div>
                  </div>
                  {authorizedVehicles.length > 0 ? (
                    <div className="border-t pt-3">
                      <p className="text-muted-foreground text-xs">Véhicules autorisés</p>
                      <p className="mt-1 text-sm">{authorizedVehicles.map((item) => item.registration).join(" · ")}</p>
                    </div>
                  ) : null}
                </div>
              ) : (
                <EmptyState
                  icon={<Truck />}
                  title="Aucun véhicule"
                  description="Ce conducteur n'est rattaché à aucun véhicule."
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <DriverDemoFormDialog driver={driver} open={editOpen} onOpenChange={setEditOpen} />
    </div>
  );
}
