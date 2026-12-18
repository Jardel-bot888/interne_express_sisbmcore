"use client";

import { useState } from "react";

import { Gauge, Route, Timer, TriangleAlert } from "lucide-react";

import { MetricCard, metricGridClass } from "@/components/metric-card";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, formatNumber } from "@/lib/format";

import { DEMO_VEHICLES, INITIAL_DEMO_EVENTS, INITIAL_DEMO_TRIPS } from "./driver-demo-data";
import { useDriverDemoStore } from "./driver-demo-store";

const eventLabels = {
  speeding: "Excès de vitesse",
  hard_braking: "Freinage brusque",
  harsh_acceleration: "Accélération brusque",
  incident: "Incident",
} as const;

const severityTones = {
  low: "neutral",
  medium: "warning",
  high: "danger",
} as const;

const severityLabels = {
  low: "Faible",
  medium: "Modérée",
  high: "Élevée",
} as const;

export function DriverDemoActivity() {
  const { drivers } = useDriverDemoStore();
  const [driverId, setDriverId] = useState(drivers[0]?.id ?? "");
  const driver = drivers.find((item) => item.id === driverId);
  const trips = INITIAL_DEMO_TRIPS.filter((trip) => trip.driverId === driverId);
  const events = INITIAL_DEMO_EVENTS.filter((event) => event.driverId === driverId || event.driverId === null);
  const unattributedEvents = events.filter((event) => event.identificationConfidence === "uncertain").length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-semibold text-lg">Activité du conducteur</h2>
          <p className="text-muted-foreground text-sm">Trajets GPS et événements de conduite simulés.</p>
        </div>
        <Select value={driverId} onValueChange={setDriverId}>
          <SelectTrigger className="w-full sm:w-72" aria-label="Choisir le conducteur">
            <SelectValue placeholder="Sélectionner un conducteur" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {drivers.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.firstName} {item.lastName}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {driver ? (
        <div className={metricGridClass}>
          <MetricCard
            icon={Route}
            label="Trajets"
            value={formatNumber(driver.summary.trips)}
            hint="Période de démonstration."
          />
          <MetricCard
            icon={Gauge}
            label="Kilométrage"
            value={`${formatNumber(driver.summary.kilometers)} km`}
            hint="Distance cumulée simulée."
          />
          <MetricCard
            icon={Timer}
            label="Temps de conduite"
            value={`${driver.summary.drivingHours} h`}
            hint="Durée cumulée simulée."
          />
          <MetricCard
            icon={TriangleAlert}
            label="Incidents"
            value={driver.summary.incidents}
            hint="Événements liés à cette fiche."
          />
        </div>
      ) : null}

      {unattributedEvents > 0 ? (
        <Alert>
          <TriangleAlert />
          <AlertTitle>Identification à confirmer</AlertTitle>
          <AlertDescription>
            {unattributedEvents} événement{unattributedEvents > 1 ? "s" : ""} non attribué
            {unattributedEvents > 1 ? "s" : ""} : la fiabilité d'identification est insuffisante.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Trajets récents</CardTitle>
          <CardDescription>Extrait d'historique de trajets GPS fictifs.</CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          {trips.length === 0 ? (
            <p className="px-4 py-8 text-center text-muted-foreground text-sm">
              Aucun trajet fictif pour ce conducteur.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[48rem] **:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
                <TableHeader>
                  <TableRow>
                    <TableHead>Date et heure</TableHead>
                    <TableHead>Véhicule</TableHead>
                    <TableHead>Départ</TableHead>
                    <TableHead>Arrivée</TableHead>
                    <TableHead>Distance</TableHead>
                    <TableHead>Durée</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trips.map((trip) => (
                    <TableRow key={trip.id}>
                      <TableCell>{formatDateTime(trip.startedAt)}</TableCell>
                      <TableCell>
                        {DEMO_VEHICLES.find((vehicle) => vehicle.id === trip.vehicleId)?.registration ?? "—"}
                      </TableCell>
                      <TableCell>{trip.origin}</TableCell>
                      <TableCell>{trip.destination}</TableCell>
                      <TableCell>{trip.kilometers} km</TableCell>
                      <TableCell>{trip.durationMinutes} min</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Événements associés</CardTitle>
          <CardDescription>Les événements incertains restent non attribués au conducteur.</CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <div className="overflow-x-auto">
            <Table className="min-w-[52rem] **:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Événement</TableHead>
                  <TableHead>Lieu</TableHead>
                  <TableHead>Détail</TableHead>
                  <TableHead>Gravité</TableHead>
                  <TableHead>Identification</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {events.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell>{formatDateTime(event.occurredAt)}</TableCell>
                    <TableCell className="font-medium">{eventLabels[event.type]}</TableCell>
                    <TableCell>{event.location}</TableCell>
                    <TableCell className="max-w-72 whitespace-normal">{event.details}</TableCell>
                    <TableCell>
                      <StatusBadge tone={severityTones[event.severity]}>{severityLabels[event.severity]}</StatusBadge>
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        tone={event.identificationConfidence === "reliable" ? "success" : "warning"}
                        dot={false}
                      >
                        {event.identificationConfidence === "reliable" ? "Fiable" : "À confirmer"}
                      </StatusBadge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
