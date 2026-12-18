"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";

import { CarFront, History, UserRoundX } from "lucide-react";
import { toast } from "sonner";

import { MetricCard, metricGridClass } from "@/components/metric-card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";

import { DEMO_VEHICLES, type DemoAssignmentType } from "./driver-demo-data";
import { useDriverDemoStore } from "./driver-demo-store";

const assignmentLabels: Record<DemoAssignmentType, string> = {
  principal: "Principale",
  authorized: "Autorisée",
  temporary: "Remplacement",
};

function isCurrent(endDate: string | null) {
  return !endDate || endDate >= new Date().toISOString().slice(0, 10);
}

export function DriverDemoAssignments() {
  const { drivers, assignments } = useDriverDemoStore();
  const [dialogOpen, setDialogOpen] = useState(false);
  const currentAssignments = assignments.filter((assignment) => isCurrent(assignment.endDate));
  const historicalAssignments = assignments.filter((assignment) => !isCurrent(assignment.endDate));

  const rows = useMemo(
    () =>
      [...assignments]
        .sort((a, b) => b.startDate.localeCompare(a.startDate))
        .map((assignment) => {
          const driver = drivers.find((item) => item.id === assignment.driverId);
          const vehicle = DEMO_VEHICLES.find((item) => item.id === assignment.vehicleId);
          return { assignment, driver, vehicle };
        }),
    [assignments, drivers],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className={metricGridClass}>
        <MetricCard
          icon={CarFront}
          label="Affectations en cours"
          value={currentAssignments.length}
          hint="Tous types confondus."
        />
        <MetricCard
          icon={History}
          label="Historique"
          value={historicalAssignments.length}
          hint="Affectations clôturées."
        />
        <MetricCard
          icon={UserRoundX}
          label="Conducteurs sans véhicule principal"
          value={drivers.filter((driver) => !driver.mainVehicleId).length}
          hint="À affecter."
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Affectations et historique</CardTitle>
          <CardDescription>
            Un conducteur peut avoir un véhicule principal et plusieurs véhicules autorisés. Les lignes sont fictives.
          </CardDescription>
          <CardAction>
            <Button onClick={() => setDialogOpen(true)}>Nouvelle affectation</Button>
          </CardAction>
        </CardHeader>
        <CardContent className="px-0">
          {rows.length === 0 ? (
            <p className="px-4 py-8 text-center text-muted-foreground text-sm">Aucune affectation dans la maquette.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[58rem] **:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
                <TableHeader>
                  <TableRow>
                    <TableHead>Conducteur</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Véhicule</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Date de début</TableHead>
                    <TableHead>Date de fin</TableHead>
                    <TableHead>État</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ assignment, driver, vehicle }) => {
                    if (!driver || !vehicle) return null;
                    const current = isCurrent(assignment.endDate);
                    return (
                      <TableRow key={assignment.id}>
                        <TableCell className="font-medium">
                          {driver.firstName} {driver.lastName}
                          <span className="block text-muted-foreground text-xs">{driver.employeeCode}</span>
                        </TableCell>
                        <TableCell>{driver.organization}</TableCell>
                        <TableCell>
                          {vehicle.registration}
                          <span className="block text-muted-foreground text-xs">{vehicle.label}</span>
                        </TableCell>
                        <TableCell>{assignmentLabels[assignment.type]}</TableCell>
                        <TableCell>{formatDate(assignment.startDate)}</TableCell>
                        <TableCell>{assignment.endDate ? formatDate(assignment.endDate) : "—"}</TableCell>
                        <TableCell>
                          <StatusBadge tone={current ? "success" : "neutral"}>
                            {current ? "En cours" : "Terminée"}
                          </StatusBadge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <AssignmentDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}

function AssignmentDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { drivers, addAssignment } = useDriverDemoStore();
  const [driverId, setDriverId] = useState(drivers[0]?.id ?? "");
  const [primaryVehicleId, setPrimaryVehicleId] = useState("");
  const [authorizedVehicleIds, setAuthorizedVehicleIds] = useState<string[]>([]);
  const [type, setType] = useState<DemoAssignmentType>("principal");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    if (!open) return;
    setDriverId(drivers[0]?.id ?? "");
    setPrimaryVehicleId("");
    setAuthorizedVehicleIds([]);
    setType("principal");
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate("");
  }, [open, drivers]);

  const driver = drivers.find((item) => item.id === driverId);
  const availableVehicles = DEMO_VEHICLES.filter((vehicle) => vehicle.organization === driver?.organization);

  function toggleAuthorizedVehicle(vehicleId: string, checked: boolean | "indeterminate") {
    setAuthorizedVehicleIds((current) => {
      if (checked) return current.includes(vehicleId) ? current : [...current, vehicleId];
      return current.filter((id) => id !== vehicleId);
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!driverId || (!primaryVehicleId && authorizedVehicleIds.length === 0)) {
      toast.error("Complétez l'affectation", { description: "Choisissez un conducteur et au moins un véhicule." });
      return;
    }

    const newAssignments = [
      ...(primaryVehicleId
        ? [
            {
              id: `demo-assignment-${Date.now()}`,
              driverId,
              vehicleId: primaryVehicleId,
              type,
              startDate,
              endDate: endDate || null,
            },
          ]
        : []),
      ...authorizedVehicleIds
        .filter((vehicleId) => vehicleId !== primaryVehicleId)
        .map((vehicleId, index) => ({
          id: `demo-assignment-${Date.now()}-${index}`,
          driverId,
          vehicleId,
          type: "authorized" as const,
          startDate,
          endDate: endDate || null,
        })),
    ];

    for (const assignment of newAssignments) addAssignment(assignment);
    toast.success("Affectation ajoutée à la maquette", { description: "Aucune donnée envoyée à l'API." });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nouvelle affectation</DialogTitle>
          <DialogDescription>Ajoutez un véhicule principal et/ou des véhicules autorisés.</DialogDescription>
        </DialogHeader>

        <form id="driver-demo-assignment-form" onSubmit={submit}>
          <FieldGroup>
            <FieldSet>
              <FieldLegend>Conducteur et véhicules</FieldLegend>
              <Field>
                <FieldLabel htmlFor="demo-assignment-driver">Conducteur</FieldLabel>
                <Select
                  value={driverId}
                  onValueChange={(value) => {
                    setDriverId(value);
                    setPrimaryVehicleId("");
                    setAuthorizedVehicleIds([]);
                  }}
                >
                  <SelectTrigger id="demo-assignment-driver" className="w-full">
                    <SelectValue placeholder="Sélectionner un conducteur" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {drivers.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.firstName} {item.lastName} · {item.organization}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="demo-assignment-primary-vehicle">Véhicule principal</FieldLabel>
                  <Select value={primaryVehicleId} onValueChange={setPrimaryVehicleId}>
                    <SelectTrigger id="demo-assignment-primary-vehicle" className="w-full">
                      <SelectValue placeholder="Aucun véhicule principal" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {availableVehicles.map((vehicle) => (
                          <SelectItem key={vehicle.id} value={vehicle.id}>
                            {vehicle.registration} · {vehicle.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-assignment-type">Type d'affectation principale</FieldLabel>
                  <Select value={type} onValueChange={(value) => setType(value as DemoAssignmentType)}>
                    <SelectTrigger id="demo-assignment-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="principal">Principale</SelectItem>
                        <SelectItem value="temporary">Remplacement temporaire</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <FieldSet>
                <FieldLegend variant="label">Véhicules autorisés</FieldLegend>
                <FieldDescription>Le conducteur pourra également être identifié sur ces véhicules.</FieldDescription>
                <div className="grid gap-2 sm:grid-cols-2">
                  {availableVehicles.map((vehicle) => (
                    <FieldLabel key={vehicle.id} className="flex flex-row items-center gap-2 rounded-md border p-3">
                      <Checkbox
                        checked={authorizedVehicleIds.includes(vehicle.id)}
                        onCheckedChange={(checked) => toggleAuthorizedVehicle(vehicle.id, checked)}
                      />
                      <span>
                        {vehicle.registration} <span className="text-muted-foreground">· {vehicle.label}</span>
                      </span>
                    </FieldLabel>
                  ))}
                </div>
              </FieldSet>
            </FieldSet>

            <FieldSet>
              <FieldLegend>Période</FieldLegend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="demo-assignment-start">Date de début</FieldLabel>
                  <Input
                    id="demo-assignment-start"
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-assignment-end">Date de fin</FieldLabel>
                  <Input
                    id="demo-assignment-end"
                    type="date"
                    value={endDate}
                    onChange={(event) => setEndDate(event.target.value)}
                    min={startDate}
                  />
                </Field>
              </div>
            </FieldSet>
          </FieldGroup>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button type="submit" form="driver-demo-assignment-form">
            Enregistrer l'affectation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
