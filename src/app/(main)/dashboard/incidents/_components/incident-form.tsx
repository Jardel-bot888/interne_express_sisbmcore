"use client";

import { useEffect, useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";

import { OrganizationSelect } from "@/app/(main)/dashboard/_components/organization/organization-select";
import { eventTypeLabels } from "@/components/alerting-labels";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAlert } from "@/hooks/api/use-alerting";
import { useCurrentUser } from "@/hooks/api/use-auth";
import { useCreateIncident } from "@/hooks/api/use-incidents";
import { useVehicles } from "@/hooks/api/use-vehicles";
import { getErrorMessage } from "@/lib/axios";
import { CLIENT_INCIDENT_NATURES, type ClientIncidentNature } from "@/types/incident";

const NONE = "__none__";

function localNow(): string {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Déclaration simple SISBM ; la qualification et l'affectation se font ensuite dans le suivi. */
export function IncidentForm({ alertId }: { alertId?: string }) {
  const router = useRouter();
  const alert = useAlert(alertId);
  const currentUser = useCurrentUser();
  const [organizationId, setOrganizationId] = useState<string | undefined>();
  const [vehicleId, setVehicleId] = useState(NONE);
  const [occurredAt, setOccurredAt] = useState(localNow());
  const [nature, setNature] = useState<ClientIncidentNature | "">("");
  const [description, setDescription] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterContact, setReporterContact] = useState("");
  const [alertIds, setAlertIds] = useState<string[]>([]);
  const create = useCreateIncident();
  const vehicles = useVehicles({ organizationId, perPage: 100 }, { enabled: Boolean(organizationId) });

  useEffect(() => {
    const user = currentUser.data;
    if (!user) return;
    setReporterName((name) => name || user.fullName);
    setReporterContact((contact) => contact || user.email);
  }, [currentUser.data]);

  useEffect(() => {
    const linkedAlert = alert.data;
    if (!linkedAlert) return;
    setOrganizationId(linkedAlert.organizationId);
    setVehicleId(linkedAlert.vehicleId ?? NONE);
    setOccurredAt(
      new Date(new Date(linkedAlert.occurredAt).getTime() - new Date().getTimezoneOffset() * 60_000)
        .toISOString()
        .slice(0, 16),
    );
    setAlertIds([linkedAlert.id]);
    setDescription(
      `${eventTypeLabels[linkedAlert.eventType]} sur ${linkedAlert.vehicle?.registration ?? "le véhicule"} (alerte ${linkedAlert.reference}).`,
    );
  }, [alert.data]);

  function submit() {
    if (!organizationId) {
      toast.error("Choisissez le client");
      return;
    }
    if (vehicleId === NONE) {
      toast.error("Choisissez le véhicule concerné");
      return;
    }
    if (!nature) {
      toast.error("Choisissez la nature du constat");
      return;
    }
    if (!description.trim()) {
      toast.error("Décrivez le constat");
      return;
    }
    if (description.trim().length > 2000) {
      toast.error("Description trop longue", { description: "La description ne peut pas dépasser 2 000 caractères." });
      return;
    }
    if (!reporterName.trim() || !reporterContact.trim()) {
      toast.error("Renseignez le nom et les coordonnées du déclarant");
      return;
    }
    const occurredDate = new Date(occurredAt);
    if (!occurredAt || !Number.isFinite(occurredDate.getTime()) || occurredDate.getTime() > Date.now()) {
      toast.error("Date invalide", { description: "La date du constat doit être valide et ne pas être future." });
      return;
    }

    create.mutate(
      {
        organizationId,
        vehicleId,
        occurredAt: occurredDate.toISOString(),
        description: description.trim(),
        source: "sisbm_report",
        declaration: {
          nature,
          reporterName: reporterName.trim(),
          reporterContact: reporterContact.trim(),
        },
        alertIds,
        attachments: [],
      },
      {
        onSuccess: (incident) => {
          toast.success("Déclaration créée", { description: incident.reference });
          router.push(`/dashboard/incidents/${incident.id}`);
        },
        onError: (error) => toast.error("Création impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Déclaration d'incident"
        description={
          alert.data
            ? `Décrivez le constat à partir de l'alerte ${alert.data.reference}. La qualification sera effectuée ensuite.`
            : "Décrivez le constat. La qualification technique et l'affectation seront effectuées ensuite."
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/dashboard/incidents" prefetch={false}>
                <ArrowLeft data-icon="inline-start" />
                Retour
              </Link>
            </Button>
            <Button disabled={create.isPending} onClick={submit}>
              {create.isPending ? <Spinner data-icon="inline-start" /> : <Save data-icon="inline-start" />}
              Enregistrer la déclaration
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Constat initial</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field className="gap-1.5">
              <FieldLabel htmlFor="inc-client">Client</FieldLabel>
              <OrganizationSelect
                id="inc-client"
                className="w-full"
                value={organizationId}
                onChange={(id) => {
                  if (id !== organizationId) {
                    setVehicleId(NONE);
                    setAlertIds([]);
                  }
                  setOrganizationId(id);
                }}
              />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="inc-vehicle">Véhicule concerné</FieldLabel>
              <Select
                value={vehicleId}
                onValueChange={(id) => {
                  setVehicleId(id);
                  if (alert.data && id !== alert.data.vehicleId) setAlertIds([]);
                }}
                disabled={!organizationId}
              >
                <SelectTrigger id="inc-vehicle" className="w-full">
                  <SelectValue placeholder="Choisir un véhicule" />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-72">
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
              <FieldDescription>Seuls les véhicules du client sélectionné sont proposés.</FieldDescription>
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="inc-date">Date et heure du constat</FieldLabel>
              <Input
                id="inc-date"
                type="datetime-local"
                max={localNow()}
                value={occurredAt}
                onChange={(event) => setOccurredAt(event.target.value)}
              />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="inc-nature">Nature du constat</FieldLabel>
              <Select
                value={nature || NONE}
                onValueChange={(value) => {
                  setNature(CLIENT_INCIDENT_NATURES.find((item) => item.value === value)?.value ?? "");
                }}
              >
                <SelectTrigger id="inc-nature" className="w-full">
                  <SelectValue placeholder="Choisir une nature" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectGroup>
                    <SelectItem value={NONE}>Choisir une nature</SelectItem>
                    {CLIENT_INCIDENT_NATURES.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field className="gap-1.5 sm:col-span-2">
              <FieldLabel htmlFor="inc-description">Description du constat</FieldLabel>
              <Textarea
                id="inc-description"
                rows={5}
                maxLength={2000}
                placeholder="Décrivez ce qui a été observé, avec vos propres mots."
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
              <FieldDescription>{description.length}/2 000 caractères</FieldDescription>
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="inc-reporter">Nom du déclarant</FieldLabel>
              <Input
                id="inc-reporter"
                value={reporterName}
                onChange={(event) => setReporterName(event.target.value)}
                autoComplete="name"
              />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="inc-contact">Coordonnées du déclarant</FieldLabel>
              <Input
                id="inc-contact"
                value={reporterContact}
                onChange={(event) => setReporterContact(event.target.value)}
                placeholder="Téléphone ou adresse e-mail"
                autoComplete="email"
              />
            </Field>
          </FieldGroup>
          {alert.data && alertIds.includes(alert.data.id) && (
            <p className="mt-4 text-muted-foreground text-sm">
              Alerte associée : {alert.data.reference}. Les informations techniques seront vérifiées pendant la
              qualification.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
