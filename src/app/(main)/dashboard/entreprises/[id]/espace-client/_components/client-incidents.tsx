"use client";

import { type FormEvent, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Send, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { queryKeys } from "@/hooks/api/query-keys";
import { useVehicles } from "@/hooks/api/use-vehicles";
import { getErrorMessage } from "@/lib/axios";
import { formatDateTime } from "@/lib/format";

import {
  CLIENT_INCIDENT_NATURES,
  type ClientIncidentNature,
  type ClientIncidentReport,
  type ClientIncidentStatus,
  type CreateClientIncidentPayload,
  clientIncidentService,
} from "./client-incident.service";

const NONE = "__none__";
const MAX_DESCRIPTION_LENGTH = 2000;

type ClientIncidentField = "vehicleId" | "occurredAt" | "nature" | "description" | "reporterName" | "reporterContact";
type ClientIncidentFormErrors = Partial<Record<ClientIncidentField, string>>;

const statusDisplay: Record<ClientIncidentStatus, { label: string; tone: "info" | "warning" | "success" }> = {
  analysis: { label: "En cours d’analyse", tone: "info" },
  processing: { label: "En cours de traitement", tone: "warning" },
  treated: { label: "Traité", tone: "success" },
};

function localNow(): string {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function natureLabel(nature: ClientIncidentNature): string {
  return CLIENT_INCIDENT_NATURES.find((item) => item.value === nature)?.label ?? "Autre problème";
}

export function ClientIncidents({ organizationId }: { organizationId: string }) {
  const vehicles = useVehicles({ organizationId, perPage: 100 }, { enabled: Boolean(organizationId) });
  const queryClient = useQueryClient();
  const reportsQueryKey = queryKeys.clientIncidents.history(organizationId);
  const reportsQuery = useQuery({
    queryKey: reportsQueryKey,
    queryFn: () => clientIncidentService.list(organizationId),
  });
  const createReport = useMutation({
    mutationFn: (payload: CreateClientIncidentPayload) => clientIncidentService.create(payload),
    onSuccess: (report) => {
      queryClient.setQueryData<ClientIncidentReport[]>(reportsQueryKey, (reports) => [report, ...(reports ?? [])]);
    },
  });
  const reports = reportsQuery.data ?? [];
  const latestOccurredAt = localNow();
  const [formOpen, setFormOpen] = useState(false);
  const [vehicleId, setVehicleId] = useState("");
  const [occurredAt, setOccurredAt] = useState(() => localNow());
  const [nature, setNature] = useState<ClientIncidentNature | "">("");
  const [description, setDescription] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterContact, setReporterContact] = useState("");
  const [formErrors, setFormErrors] = useState<ClientIncidentFormErrors>({});

  function resetForm() {
    setVehicleId("");
    setOccurredAt(localNow());
    setNature("");
    setDescription("");
    setReporterName("");
    setReporterContact("");
    setFormErrors({});
  }

  function clearFieldError(field: ClientIncidentField) {
    setFormErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const vehicle = vehicles.data?.data.find((item) => item.id === vehicleId);
    const occurredDate = new Date(occurredAt);

    const errors: ClientIncidentFormErrors = {};
    if (!vehicle) errors.vehicleId = "Choisissez un véhicule de ce client.";
    if (!Number.isFinite(occurredDate.getTime())) {
      errors.occurredAt = "Renseignez une date et une heure valides.";
    } else if (occurredDate.getTime() > Date.now()) {
      errors.occurredAt = "La date et l’heure du constat ne peuvent pas être dans le futur.";
    }
    if (!nature) errors.nature = "Choisissez la nature du constat.";
    if (!description.trim()) errors.description = "Décrivez le problème constaté.";
    if (!reporterName.trim()) errors.reporterName = "Renseignez le nom du déclarant.";
    if (!reporterContact.trim()) errors.reporterContact = "Renseignez ses coordonnées.";
    setFormErrors(errors);

    if (Object.keys(errors).length > 0 || !vehicle || !nature) {
      toast.error("Vérifiez les champs signalés.");
      return;
    }

    try {
      const report = await createReport.mutateAsync({
        organizationId,
        vehicleId: vehicle.id,
        vehicleRegistration: vehicle.registration,
        occurredAt: occurredDate.toISOString(),
        nature,
        description,
        reporterName,
        reporterContact,
      });
      setFormOpen(false);
      resetForm();
      toast.success("Déclaration reçue", { description: report.reference });
    } catch (error) {
      toast.error("Envoi impossible", { description: getErrorMessage(error) });
    }
  }

  let vehicleHelpText = "La liste est limitée aux véhicules de ce client.";
  if (vehicles.isPending) {
    vehicleHelpText = "Chargement des véhicules…";
  } else if (vehicles.isError) {
    vehicleHelpText = "Impossible de charger les véhicules de ce client.";
  } else if ((vehicles.data?.data.length ?? 0) === 0) {
    vehicleHelpText = "Aucun véhicule n’est rattaché à ce client.";
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Incidents"
        description="Déclarez un problème constaté sur un véhicule et suivez son traitement par l’équipe SISBM."
        actions={
          <Button
            variant={formOpen ? "outline" : "default"}
            disabled={createReport.isPending}
            onClick={() => {
              if (formOpen) resetForm();
              setFormOpen((open) => !open);
            }}
          >
            {formOpen ? <X data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
            {formOpen ? "Annuler" : "Nouvelle déclaration"}
          </Button>
        }
      />

      <p className="text-muted-foreground text-sm">
        Seuls les statuts de suivi sont affichés ici. L’analyse technique et les informations internes restent réservées
        à l’équipe SISBM.
      </p>

      {formOpen ? (
        <Card>
          <CardHeader>
            <CardTitle>Nouvelle déclaration de constat</CardTitle>
            <CardDescription>
              Décrivez ce que vous avez observé. Vous n’avez pas à identifier la cause technique.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} noValidate>
              <FieldGroup className="grid gap-4 md:grid-cols-2">
                <Field data-invalid={Boolean(formErrors.vehicleId)}>
                  <FieldLabel htmlFor="client-incident-vehicle">Véhicule concerné</FieldLabel>
                  <Select
                    value={vehicleId || NONE}
                    onValueChange={(value) => {
                      setVehicleId(value === NONE ? "" : value);
                      clearFieldError("vehicleId");
                    }}
                    disabled={vehicles.isPending || vehicles.isError || (vehicles.data?.data.length ?? 0) === 0}
                  >
                    <SelectTrigger
                      id="client-incident-vehicle"
                      className="w-full"
                      aria-invalid={Boolean(formErrors.vehicleId)}
                    >
                      <SelectValue placeholder="Choisir un véhicule" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectGroup>
                        <SelectItem value={NONE}>Choisir un véhicule</SelectItem>
                        {(vehicles.data?.data ?? []).map((vehicle) => (
                          <SelectItem key={vehicle.id} value={vehicle.id}>
                            {vehicle.registration}
                            {vehicle.label ? ` — ${vehicle.label}` : ""}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldDescription role={vehicles.isError ? "alert" : undefined}>{vehicleHelpText}</FieldDescription>
                  {formErrors.vehicleId ? (
                    <FieldDescription role="alert">{formErrors.vehicleId}</FieldDescription>
                  ) : null}
                </Field>

                <Field data-invalid={Boolean(formErrors.occurredAt)}>
                  <FieldLabel htmlFor="client-incident-occurred-at">Date et heure du constat</FieldLabel>
                  <Input
                    id="client-incident-occurred-at"
                    type="datetime-local"
                    max={latestOccurredAt}
                    value={occurredAt}
                    onChange={(event) => {
                      setOccurredAt(event.target.value);
                      clearFieldError("occurredAt");
                    }}
                    aria-invalid={Boolean(formErrors.occurredAt)}
                  />
                  {formErrors.occurredAt ? (
                    <FieldDescription role="alert">{formErrors.occurredAt}</FieldDescription>
                  ) : null}
                </Field>

                <Field data-invalid={Boolean(formErrors.nature)}>
                  <FieldLabel htmlFor="client-incident-nature">Nature du constat</FieldLabel>
                  <Select
                    value={nature || NONE}
                    onValueChange={(value) => {
                      setNature(CLIENT_INCIDENT_NATURES.find((item) => item.value === value)?.value ?? "");
                      clearFieldError("nature");
                    }}
                  >
                    <SelectTrigger
                      id="client-incident-nature"
                      className="w-full"
                      aria-invalid={Boolean(formErrors.nature)}
                    >
                      <SelectValue placeholder="Choisir une situation" />
                    </SelectTrigger>
                    <SelectContent position="popper" className="max-h-72">
                      <SelectGroup>
                        <SelectItem value={NONE}>Choisir une situation</SelectItem>
                        {CLIENT_INCIDENT_NATURES.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {formErrors.nature ? <FieldDescription role="alert">{formErrors.nature}</FieldDescription> : null}
                </Field>

                <Field data-invalid={Boolean(formErrors.reporterName)}>
                  <FieldLabel htmlFor="client-incident-reporter">Nom du déclarant</FieldLabel>
                  <Input
                    id="client-incident-reporter"
                    autoComplete="name"
                    maxLength={120}
                    value={reporterName}
                    onChange={(event) => {
                      setReporterName(event.target.value);
                      clearFieldError("reporterName");
                    }}
                    aria-invalid={Boolean(formErrors.reporterName)}
                  />
                  {formErrors.reporterName ? (
                    <FieldDescription role="alert">{formErrors.reporterName}</FieldDescription>
                  ) : null}
                </Field>

                <Field data-invalid={Boolean(formErrors.reporterContact)}>
                  <FieldLabel htmlFor="client-incident-contact">Coordonnées du déclarant</FieldLabel>
                  <Input
                    id="client-incident-contact"
                    autoComplete="tel"
                    maxLength={160}
                    placeholder="Téléphone ou adresse e-mail"
                    value={reporterContact}
                    onChange={(event) => {
                      setReporterContact(event.target.value);
                      clearFieldError("reporterContact");
                    }}
                    aria-invalid={Boolean(formErrors.reporterContact)}
                  />
                  {formErrors.reporterContact ? (
                    <FieldDescription role="alert">{formErrors.reporterContact}</FieldDescription>
                  ) : null}
                </Field>

                <Field className="md:col-span-2" data-invalid={Boolean(formErrors.description)}>
                  <FieldLabel htmlFor="client-incident-description">Description du problème</FieldLabel>
                  <Textarea
                    id="client-incident-description"
                    maxLength={MAX_DESCRIPTION_LENGTH}
                    rows={4}
                    value={description}
                    onChange={(event) => {
                      setDescription(event.target.value);
                      clearFieldError("description");
                    }}
                    aria-invalid={Boolean(formErrors.description)}
                  />
                  {formErrors.description ? (
                    <FieldDescription role="alert">{formErrors.description}</FieldDescription>
                  ) : null}
                  <FieldDescription>
                    {description.length}/{MAX_DESCRIPTION_LENGTH} caractères
                  </FieldDescription>
                </Field>
              </FieldGroup>

              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    resetForm();
                    setFormOpen(false);
                  }}
                  disabled={createReport.isPending}
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={
                    createReport.isPending ||
                    vehicles.isPending ||
                    vehicles.isError ||
                    (vehicles.data?.data.length ?? 0) === 0
                  }
                >
                  <Send data-icon="inline-start" />
                  {createReport.isPending ? "Envoi…" : "Soumettre la déclaration"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Historique de mes déclarations</CardTitle>
          <CardDescription>
            Référence, véhicule, date de déclaration et statut de suivi. En mode démonstration, les déclarations sont
            conservées en mémoire et réinitialisées au rechargement.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {reportsQuery.isPending && <LoadingRows rows={3} className="flex flex-col gap-2" />}
          {reportsQuery.isError && (
            <ErrorState
              error={reportsQuery.error}
              onRetry={() => reportsQuery.refetch()}
              title="Impossible de charger les déclarations"
            />
          )}
          {reportsQuery.isSuccess && reports.length === 0 && (
            <EmptyState
              icon={<TriangleAlert />}
              title="Aucune déclaration pour le moment"
              description="Une déclaration envoyée apparaîtra ici avec sa référence et son statut de suivi."
              action={
                <Button onClick={() => setFormOpen(true)}>
                  <Plus data-icon="inline-start" />
                  Nouvelle déclaration
                </Button>
              }
            />
          )}
          {reportsQuery.isSuccess && reports.length > 0 && (
            <div className="flex flex-col gap-3">
              {reports.map((report) => {
                const status = statusDisplay[report.status];
                return (
                  <article
                    key={report.id}
                    className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <p className="font-medium font-mono text-sm">{report.reference}</p>
                      <p className="text-muted-foreground text-sm">
                        {report.vehicleRegistration} · Déclaré le {formatDateTime(report.submittedAt)}
                      </p>
                      <p className="text-sm">{natureLabel(report.nature)}</p>
                      <p className="text-muted-foreground text-sm">{report.description}</p>
                      {(report.clientUpdates?.length ?? 0) > 0 ? (
                        <div className="flex flex-col gap-1 rounded-md bg-muted/40 p-2">
                          <p className="font-medium text-xs">Messages de SISBM</p>
                          {report.clientUpdates?.map((update) => (
                            <p key={update.id} className="text-sm">
                              <span className="text-muted-foreground">{formatDateTime(update.at)} — </span>
                              {update.text}
                            </p>
                          ))}
                        </div>
                      ) : null}
                      {report.clientSummary ? (
                        <p className="text-sm">
                          <span className="font-medium">Retour de SISBM :</span> {report.clientSummary}
                        </p>
                      ) : null}
                    </div>
                    <StatusBadge tone={status.tone} className="w-fit">
                      {status.label}
                    </StatusBadge>
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
