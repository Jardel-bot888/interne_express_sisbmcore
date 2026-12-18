"use client";

import { useMemo, useState } from "react";

import Link from "next/link";

import { CarFront, Contact, Download, Search, ShieldAlert, UserRoundCheck } from "lucide-react";

import { MetricCard, metricGridClass } from "@/components/metric-card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { downloadCsv, formatDate } from "@/lib/format";
import { driverStatusMeta } from "@/types/driver";

import type { DemoDriverStatus } from "./driver-demo-data";
import { DEMO_VEHICLES } from "./driver-demo-data";
import { useDriverDemoStore } from "./driver-demo-store";
import { licenseState } from "./license-state";

const ALL = "all";

const statusTones: Record<DemoDriverStatus, "success" | "neutral" | "danger"> = {
  active: "success",
  inactive: "neutral",
  suspended: "danger",
};

export function DriverDemoList() {
  const { drivers } = useDriverDemoStore();
  const [search, setSearch] = useState("");
  const [organization, setOrganization] = useState(ALL);
  const [status, setStatus] = useState<DemoDriverStatus | typeof ALL>(ALL);

  const organizations = [...new Set(drivers.map((driver) => driver.organization))].sort();
  const rows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return drivers.filter((driver) => {
      const matchesQuery =
        !query ||
        [driver.employeeCode, driver.firstName, driver.lastName, driver.phone, driver.licenseNumber]
          .join(" ")
          .toLocaleLowerCase()
          .includes(query);
      return (
        matchesQuery &&
        (organization === ALL || driver.organization === organization) &&
        (status === ALL || driver.status === status)
      );
    });
  }, [drivers, organization, search, status]);

  const activeCount = drivers.filter((driver) => driver.status === "active").length;
  const withoutVehicle = drivers.filter((driver) => !driver.mainVehicleId).length;
  const expiringLicenses = drivers.filter((driver) => licenseState(driver.licenseExpiresOn) !== null).length;

  function exportRows() {
    downloadCsv(
      `maquette-conducteurs-${new Date().toISOString().slice(0, 10)}.csv`,
      rows.map((driver) => ({
        matricule: driver.employeeCode,
        nom: driver.lastName,
        prenom: driver.firstName,
        client: driver.organization,
        telephone: driver.phone,
        permis: driver.licenseNumber,
        categories: driver.licenseCategories.join(" "),
        validite: driver.licenseExpiresOn,
        statut: driverStatusMeta[driver.status].label,
      })),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className={metricGridClass}>
        <MetricCard icon={Contact} label="Conducteurs" value={drivers.length} hint="Profils de démonstration." />
        <MetricCard icon={UserRoundCheck} label="Actifs" value={activeCount} hint="Statut actif." />
        <MetricCard icon={CarFront} label="Sans véhicule principal" value={withoutVehicle} hint="À affecter." />
        <MetricCard
          icon={ShieldAlert}
          label="Permis à surveiller"
          value={expiringLicenses}
          hint="Expirés ou arrivant à échéance sous 30 jours."
        />
      </div>

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <InputGroup className="md:max-w-lg">
          <InputGroupInput
            placeholder="Nom, matricule ou n° de permis…"
            aria-label="Rechercher un conducteur"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <div className="flex flex-1 flex-wrap items-center gap-2 xl:justify-end">
          <Select value={organization} onValueChange={setOrganization}>
            <SelectTrigger size="sm" aria-label="Filtrer par client">
              <span className="text-muted-foreground">Client :</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="end">
              <SelectGroup>
                <SelectItem value={ALL}>Tous</SelectItem>
                {organizations.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(value) => setStatus(value as DemoDriverStatus | typeof ALL)}>
            <SelectTrigger size="sm" aria-label="Filtrer par statut">
              <span className="text-muted-foreground">Statut :</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="end">
              <SelectGroup>
                <SelectItem value={ALL}>Tous</SelectItem>
                {Object.entries(driverStatusMeta).map(([key, meta]) => (
                  <SelectItem key={key} value={key}>
                    {meta.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={exportRows} disabled={rows.length === 0}>
            <Download data-icon="inline-start" />
            Exporter
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="px-0">
          {rows.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="font-medium">Aucun conducteur trouvé</p>
              <p className="mt-1 text-muted-foreground text-sm">Modifiez vos filtres ou votre recherche.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table className="min-w-[72rem] **:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Matricule</TableHead>
                      <TableHead>Nom</TableHead>
                      <TableHead>Prénom</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Téléphone</TableHead>
                      <TableHead>Permis</TableHead>
                      <TableHead>Date de validité</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Véhicule principal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((driver) => {
                      const licenseWarning = licenseState(driver.licenseExpiresOn);
                      const vehicle = DEMO_VEHICLES.find((item) => item.id === driver.mainVehicleId);
                      return (
                        <TableRow key={driver.id}>
                          <TableCell>
                            <Link
                              href={`/dashboard/driver/${driver.id}`}
                              prefetch={false}
                              className="font-medium text-primary underline-offset-4 hover:underline"
                            >
                              {driver.employeeCode}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Link
                              href={`/dashboard/driver/${driver.id}`}
                              prefetch={false}
                              className="text-primary underline-offset-4 hover:underline"
                            >
                              {driver.lastName}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Link
                              href={`/dashboard/driver/${driver.id}`}
                              prefetch={false}
                              className="font-medium text-primary underline-offset-4 hover:underline"
                            >
                              {driver.firstName}
                            </Link>
                          </TableCell>
                          <TableCell>{driver.organization}</TableCell>
                          <TableCell>{driver.phone}</TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <span>{driver.licenseCategories.join(" · ")}</span>
                              <span className="text-muted-foreground text-xs">{driver.licenseNumber}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <span>{formatDate(driver.licenseExpiresOn)}</span>
                              {licenseWarning ? (
                                <StatusBadge tone={licenseWarning === "expired" ? "danger" : "warning"} dot={false}>
                                  {licenseWarning === "expired" ? "Expiré" : "Expire bientôt"}
                                </StatusBadge>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell>
                            <StatusBadge tone={statusTones[driver.status]}>
                              {driverStatusMeta[driver.status].label}
                            </StatusBadge>
                          </TableCell>
                          <TableCell>
                            {vehicle ? (
                              <div className="flex flex-col">
                                <span className="font-medium">{vehicle.registration}</span>
                                <span className="text-muted-foreground text-xs">{vehicle.label}</span>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">Non affecté</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="border-t px-4 py-3 text-muted-foreground text-sm">
                {rows.length} conducteur{rows.length === 1 ? "" : "s"} affiché{rows.length === 1 ? "" : "s"} sur{" "}
                {drivers.length}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
