"use client";

import { useState } from "react";

import Link from "next/link";

import {
  CircleCheck,
  Download,
  FlaskConical,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";

import {
  OrganizationCell,
  OrganizationFilter,
} from "@/app/(main)/dashboard/_components/organization/organization-select";
import {
  incidentCategoryLabels,
  incidentEventLabels,
  incidentSourceLabels,
  incidentStatusMeta,
  incidentTypeLabels,
  severityMeta,
} from "@/components/alerting-labels";
import { PageHeader } from "@/components/page-header";
import { PaginationBar } from "@/components/pagination-bar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge, type StatusTone } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { APP_CONFIG } from "@/config/app-config";
import { useIncidentStats, useIncidents } from "@/hooks/api/use-incidents";
import { useOrganizations } from "@/hooks/api/use-organizations";
import { useUsers } from "@/hooks/api/use-users";
import { useVehicles } from "@/hooks/api/use-vehicles";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { downloadCsv, formatDateTime } from "@/lib/format";
import { SEVERITIES, type Severity } from "@/types/alerting";
import {
  CLIENT_INCIDENT_NATURES,
  INCIDENT_EVENT_CATEGORIES,
  INCIDENT_STATUSES,
  type Incident,
  type IncidentEventCategory,
  type IncidentPanel,
  type IncidentSource,
  type IncidentStatus,
  isIncidentAwaitingQualification,
  isIncidentQualified,
} from "@/types/incident";

const ALL = "all";
type IncidentSourceFilter = IncidentSource | typeof ALL;
type IncidentStatusFilter = IncidentStatus | "open" | typeof ALL;
const statusOptions: Array<[string, string]> = [
  ["open", "Ouverts"],
  ...INCIDENT_STATUSES.map((status): [string, string] => [status, incidentStatusMeta[status].label]),
];
const eventCategoryOptions = INCIDENT_EVENT_CATEGORIES.map((category): [string, string] => [
  category,
  incidentCategoryLabels[category],
]);
const sourceTones = {
  alert_center: "neutral",
  client_report: "info",
  sisbm_report: "orange",
} as const;

function qualificationState(incident: Incident): {
  label: string;
  description: string;
  tone: StatusTone;
} {
  if (isIncidentQualified(incident)) {
    return {
      label: "Qualifié",
      description: `${incidentCategoryLabels[incident.eventCategory]} · ${incidentTypeLabels[incident.incidentType]}`,
      tone: "success",
    };
  }
  if (isIncidentAwaitingQualification(incident)) {
    return { label: "À qualifier", description: "Qualification technique à compléter", tone: "warning" };
  }
  return { label: "Non qualifié", description: "Incident terminé sans qualification", tone: "neutral" };
}

/** Écrans 1 et 2 — tableau de bord et liste des incidents (§V.2). */
export function Incidents() {
  const [search, setSearch] = useState("");
  const [organizationId, setOrganizationId] = useState<string | undefined>();
  const [status, setStatus] = useState<IncidentStatusFilter>(ALL);
  const [priority, setPriority] = useState<Severity | typeof ALL>(ALL);
  const [eventCategory, setEventCategory] = useState<IncidentEventCategory | typeof ALL>(ALL);
  const [activeSource, setActiveSource] = useState<IncidentSourceFilter>("client_report");
  const [panel, setPanel] = useState<IncidentPanel>("all");
  const [vehicleId, setVehicleId] = useState(ALL);
  const [assigneeId, setAssigneeId] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const debounced = useDebouncedValue(search.trim());
  const stats = useIncidentStats(organizationId);
  const vehicles = useVehicles({ organizationId, perPage: 100 });
  const platformOrganizations = useOrganizations({ search: APP_CONFIG.platformOrganizationCode, perPage: 10 });
  const platformOrganizationId = platformOrganizations.data?.data.find(
    (organization) => organization.code === APP_CONFIG.platformOrganizationCode,
  )?.id;
  const assignees = useUsers(
    { organizationId: platformOrganizationId, perPage: 100, status: "active" },
    { enabled: Boolean(platformOrganizationId) },
  );
  const incidents = useIncidents({
    page,
    perPage,
    search: debounced || undefined,
    organizationId,
    status: status === ALL ? undefined : status,
    priority: priority === ALL ? undefined : priority,
    eventCategory: eventCategory === ALL ? undefined : eventCategory,
    source: activeSource === ALL ? undefined : activeSource,
    panel,
    vehicleId: vehicleId === ALL ? undefined : vehicleId,
    assigneeId: assigneeId === ALL ? undefined : assigneeId,
    from: from || undefined,
    to: to || undefined,
  });
  const rows = incidents.data?.data ?? [];
  const s = stats.data;
  const reset = () => setPage(1);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Gestion des incidents"
        description="Anomalies et situations qui demandent une intervention, de l'ouverture à la clôture."
        actions={
          <>
            <Button
              variant="outline"
              disabled={rows.length === 0}
              onClick={() =>
                downloadCsv(
                  `incidents-${new Date().toISOString().slice(0, 10)}.csv`,
                  rows.map((i) => ({
                      qualification: qualificationState(i).label,
                      reference: i.reference,
                    client: i.organization.name,
                    vehicule: i.vehicle?.registration ?? "",
                    origine: incidentSourceLabels[i.source],
                    categorie_evenement: isIncidentQualified(i) ? incidentCategoryLabels[i.eventCategory] : "",
                    evenement: isIncidentQualified(i) ? incidentEventLabels[i.event] : "",
                    type_incident: isIncidentQualified(i) ? incidentTypeLabels[i.incidentType] : "",
                    priorite: isIncidentQualified(i) ? severityMeta[i.priority].label : "",
                    creation: formatDateTime(i.createdAt),
                    responsable: i.assignee?.name ?? i.queue ?? "",
                    statut: incidentStatusMeta[i.status].label,
                  })),
                )
              }
            >
              <Download data-icon="inline-start" />
              Exporter
            </Button>
            <Button asChild>
              <Link href="/dashboard/incidents/new" prefetch={false}>
                <Plus data-icon="inline-start" />
                Nouvel incident
              </Link>
            </Button>
          </>
        }
      />
      <Alert>
        <FlaskConical />
        <AlertTitle>Données de démonstration</AlertTitle>
        <AlertDescription>Incidents simulés en attendant l'API ; ils sont perdus au rechargement.</AlertDescription>
      </Alert>

      <Tabs
        value={activeSource}
        onValueChange={(value) => {
          setActiveSource(value as IncidentSourceFilter);
          reset();
        }}
      >
        <TabsList className="grid min-h-16 w-full grid-cols-2 sm:min-h-8 sm:grid-cols-4">
          <TabsTrigger
            value="client_report"
            className="min-w-0 gap-2 px-2 text-center text-xs leading-tight sm:text-sm"
          >
            <span className="sm:hidden">Clients</span>
            <span className="hidden sm:inline">Déclarés par les clients</span>
            <Badge variant="secondary">
              {s?.sourceCounts.client_report.total ?? "—"}
            </Badge>
          </TabsTrigger>
          <TabsTrigger
            value="sisbm_report"
            className="min-w-0 gap-2 px-2 text-center text-xs leading-tight sm:text-sm"
          >
            <span className="sm:hidden">SuperAdmin</span>
            <span className="hidden sm:inline">Créés par le SuperAdmin</span>
            <Badge variant="secondary">
              {s?.sourceCounts.sisbm_report.total ?? "—"}
            </Badge>
          </TabsTrigger>
          <TabsTrigger
            value="alert_center"
            className="min-w-0 gap-2 px-2 text-center text-xs leading-tight sm:text-sm"
          >
            <span className="sm:hidden">Alertes auto</span>
            <span className="hidden sm:inline">Alertes automatiques</span>
            <Badge variant="secondary">
              {s?.sourceCounts.alert_center.total ?? "—"}
            </Badge>
          </TabsTrigger>
          <TabsTrigger
            value="all"
            className="min-w-0 gap-2 px-2 text-center text-xs leading-tight sm:text-sm"
          >
            Tous les incidents
            <Badge variant="secondary">{s?.total ?? "—"}</Badge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground text-xs">Qualification et suivi</p>
        <Tabs
          value={panel}
          className="w-full"
          onValueChange={(value) => {
            setPanel(value as IncidentPanel);
            reset();
          }}
        >
          <TabsList variant="line" className="h-auto w-max min-w-full justify-start">
            <TabsTrigger value="unqualified" className="gap-2 px-3">
              À qualifier
              <Badge variant="secondary">
                {activeSource === ALL ? (s?.unqualified ?? "—") : (s?.sourceCounts[activeSource].unqualified ?? "—")}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="processing" className="gap-2 px-3">
              En traitement
              <Badge variant="secondary">
                {activeSource === ALL
                  ? (s?.processing ?? "—")
                  : (s?.sourceCounts[activeSource].processing ?? "—")}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="completed" className="gap-2 px-3">
              Terminés
              <Badge variant="secondary">
                {activeSource === ALL ? (s?.completed ?? "—") : (s?.sourceCounts[activeSource].completed ?? "—")}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="all" className="gap-2 px-3">
              Tous
              <Badge variant="secondary">
                {activeSource === ALL ? (s?.total ?? "—") : (s?.sourceCounts[activeSource].total ?? "—")}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <Card size="sm">
        <CardContent className="grid gap-3 xl:grid-cols-[minmax(18rem,0.85fr)_minmax(0,2fr)]">
          <InputGroup className="min-w-0 self-start">
            <InputGroupInput
              placeholder="Référence, client, immatriculation…"
              aria-label="Rechercher un incident"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                reset();
              }}
            />
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
          </InputGroup>
          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            <OrganizationFilter
              className="col-span-full w-full min-w-0 xl:col-span-1"
              value={organizationId}
              onChange={(id) => {
                setOrganizationId(id);
                setVehicleId(ALL);
                reset();
              }}
            />
            <Filter
              label="Statut"
              value={status}
              onChange={(v) => {
                setStatus(v as IncidentStatusFilter);
                reset();
              }}
              options={statusOptions}
              className="w-full min-w-0"
            />
            <Filter
              label="Priorité"
              value={priority}
              onChange={(v) => {
                setPriority(v as Severity | typeof ALL);
                reset();
              }}
              options={SEVERITIES.map((x) => [x, severityMeta[x].label])}
              className="w-full min-w-0"
            />
            <Filter
              label="Catégorie d'événement"
              value={eventCategory}
              onChange={(v) => {
                setEventCategory(v as IncidentEventCategory | typeof ALL);
                reset();
              }}
              options={eventCategoryOptions}
              className="w-full min-w-0"
            />
            <Select
              value={vehicleId}
              onValueChange={(value) => {
                setVehicleId(value);
                reset();
              }}
            >
              <SelectTrigger size="sm" className="w-full min-w-0" aria-label="Filtrer par véhicule">
                <span className="text-muted-foreground">Véhicule :</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end" className="max-h-72">
                <SelectGroup>
                  <SelectItem value={ALL}>Tous</SelectItem>
                  {(vehicles.data?.data ?? []).map((vehicle) => (
                    <SelectItem key={vehicle.id} value={vehicle.id}>
                      {vehicle.registration} · {vehicle.organization?.name ?? "Client"}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select
              value={assigneeId}
              onValueChange={(value) => {
                setAssigneeId(value);
                reset();
              }}
            >
              <SelectTrigger size="sm" className="w-full min-w-0" aria-label="Filtrer par responsable">
                <span className="text-muted-foreground">Responsable :</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end" className="max-h-72">
                <SelectGroup>
                  <SelectItem value={ALL}>Tous</SelectItem>
                  {(assignees.data?.data ?? []).map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.fullName}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <FieldSet className="col-span-full gap-2 xl:col-span-2">
              <FieldLegend variant="label" className="mb-0 text-muted-foreground">
                Période
              </FieldLegend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Field className="gap-1">
                  <FieldLabel htmlFor="incident-filter-from" className="text-muted-foreground text-xs">
                    Du
                  </FieldLabel>
                  <Input
                    id="incident-filter-from"
                    aria-label="Date de début du filtre"
                    type="date"
                    value={from}
                    onChange={(event) => {
                      setFrom(event.target.value);
                      reset();
                    }}
                  />
                </Field>
                <Field className="gap-1">
                  <FieldLabel htmlFor="incident-filter-to" className="text-muted-foreground text-xs">
                    Au
                  </FieldLabel>
                  <Input
                    id="incident-filter-to"
                    aria-label="Date de fin du filtre"
                    type="date"
                    value={to}
                    onChange={(event) => {
                      setTo(event.target.value);
                      reset();
                    }}
                  />
                </Field>
              </div>
            </FieldSet>
            <div className="col-span-full flex items-end justify-end xl:col-span-1">
              <Button variant="outline" size="sm" onClick={() => incidents.refetch()} disabled={incidents.isFetching}>
                <RefreshCw data-icon="inline-start" className={incidents.isFetching ? "animate-spin" : undefined} />
                Actualiser
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="px-0">
          {incidents.isPending ? (
            <LoadingRows rows={6} />
          ) : incidents.isError ? (
            <div className="px-4">
              <ErrorState error={incidents.error} onRetry={() => incidents.refetch()} />
            </div>
          ) : rows.length === 0 ? (
            <div className="px-4">
              <EmptyState
                icon={<CircleCheck />}
                title="Aucun incident"
                description="Aucun incident pour ces filtres."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="**:data-[slot='table-cell']:px-3 **:data-[slot='table-head']:px-3">
                <TableHeader>
                  <TableRow>
                    <TableHead>Référence</TableHead>
                    <TableHead className="hidden md:table-cell">Client</TableHead>
                    <TableHead className="hidden sm:table-cell">Véhicule</TableHead>
                    <TableHead>Origine</TableHead>
                    <TableHead>Qualification</TableHead>
                    <TableHead>Priorité</TableHead>
                    <TableHead className="hidden lg:table-cell">Création</TableHead>
                    <TableHead className="hidden lg:table-cell">Responsable</TableHead>
                    <TableHead>Statut</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((i) => (
                    <TableRow key={i.id}>
                      <TableCell>
                        <Link
                          href={`/dashboard/incidents/${i.id}`}
                          prefetch={false}
                          className="font-mono text-xs hover:underline"
                        >
                          {i.reference}
                        </Link>
                        {i.escalationLevel > 0 ? (
                          <span className="block text-orange-600 text-xs dark:text-orange-400">
                            Escaladé N{i.escalationLevel}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="hidden max-w-44 md:table-cell">
                        <OrganizationCell organization={i.organization} />
                      </TableCell>
                      <TableCell className="hidden font-mono text-xs sm:table-cell">
                        {i.vehicle?.registration ?? "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={sourceTones[i.source]}>{incidentSourceLabels[i.source]}</StatusBadge>
                      </TableCell>
                      <TableCell className="max-w-64">
                        <span className="font-medium">
                          {i.incidentName ??
                            (i.declaration
                              ? CLIENT_INCIDENT_NATURES.find((nature) => nature.value === i.declaration?.nature)?.label
                              : incidentEventLabels[i.event])}
                        </span>
                        <span className="block text-muted-foreground text-xs">
                          {qualificationState(i).description}
                        </span>
                        <span className="block text-xs">
                          <StatusBadge tone={qualificationState(i).tone}>{qualificationState(i).label}</StatusBadge>
                        </span>
                      </TableCell>
                      <TableCell>
                        {!isIncidentQualified(i) ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <StatusBadge tone={severityMeta[i.priority].tone}>
                            {severityMeta[i.priority].label}
                          </StatusBadge>
                        )}
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                        {formatDateTime(i.createdAt)}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {i.assignee?.name ?? <span className="text-muted-foreground">File : {i.queue}</span>}
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={incidentStatusMeta[i.status].tone}>
                          {incidentStatusMeta[i.status].label}
                        </StatusBadge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {rows.length > 0 ? (
            <PaginationBar
              meta={incidents.data?.meta}
              perPage={perPage}
              label="incidents"
              onPageChange={setPage}
              onPerPageChange={(n) => {
                setPerPage(n);
                reset();
              }}
            />
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

function Filter({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<[string, string]>;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" className={className}>
        <span className="text-muted-foreground">{label} :</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="end" className="max-h-72">
        <SelectGroup>
          <SelectItem value={ALL}>Tous</SelectItem>
          {options.map(([v, l]) => (
            <SelectItem key={v} value={v}>
              {l}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
