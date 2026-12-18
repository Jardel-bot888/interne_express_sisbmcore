"use client";

import { useState } from "react";

import Link from "next/link";

import {
  ArrowLeft,
  ArrowUpCircle,
  CircleCheck,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Pause,
  Play,
  RotateCcw,
  UserPlus,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";

import { PersonSelect } from "@/app/(main)/dashboard/_components/alerting/person-select";
import {
  alertStatusMeta,
  eventTypeLabels,
  incidentCategoryLabels,
  incidentEventLabels,
  incidentSourceLabels,
  incidentStatusMeta,
  incidentTypeLabels,
  severityMeta,
} from "@/components/alerting-labels";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DetailList } from "@/components/detail-list";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { APP_CONFIG } from "@/config/app-config";
import { useAlerts } from "@/hooks/api/use-alerting";
import { useOrganizations } from "@/hooks/api/use-organizations";
import { useUsers } from "@/hooks/api/use-users";
import {
  useAddIncidentAction,
  useAddIncidentAttachment,
  useAddIncidentComment,
  useAssignIncident,
  useCloseIncident,
  useEscalateIncident,
  useIncident,
  useQualifyIncident,
  useRecordIncidentIntervention,
  useReopenIncident,
  useResolveIncident,
  useSetIncidentPriority,
  useSetIncidentStatus,
} from "@/hooks/api/use-incidents";
import { getErrorMessage } from "@/lib/axios";
import { formatDateTime } from "@/lib/format";
import { type PersonRef, SEVERITIES, type Severity } from "@/types/alerting";
import {
  CLIENT_INCIDENT_NATURES,
  INCIDENT_EVENT_CATEGORIES,
  INCIDENT_EVENTS_BY_CATEGORY,
  INCIDENT_TYPES,
  type Incident,
  type IncidentEvent,
  type IncidentEventCategory,
  type IncidentStatus,
  type IncidentType,
  isIncidentAwaitingQualification,
  isIncidentQualified,
} from "@/types/incident";

type Dialog =
  | { kind: "qualify" }
  | { kind: "assign" }
  | { kind: "priority" }
  | { kind: "escalate" }
  | { kind: "reopen" }
  | { kind: "intervention" }
  | { kind: "resolve" }
  | { kind: "close" }
  | { kind: "status"; status: IncidentStatus }
  | null;

const STATUS_COPY: Partial<
  Record<IncidentStatus, { title: string; label: string; needsReason?: boolean; reasonLabel?: string }>
> = {
  qualification: { title: "Commencer la qualification", label: "Commencer" },
  waiting_info: {
    title: "Demander un complément",
    label: "Demander un complément",
    needsReason: true,
    reasonLabel: "Précisez les informations attendues",
  },
  in_progress: { title: "Démarrer / reprendre le traitement", label: "Passer en cours" },
  waiting_intervention: { title: "Mettre en attente d'intervention", label: "Mettre en attente" },
  not_confirmed: {
    title: "Classer sans suite",
    label: "Confirmer le rejet",
    needsReason: true,
    reasonLabel: "Motif obligatoire (5 caractères minimum)",
  },
};

/** Écran 4 — détail d'un incident (§V.2), avec le cycle de vie §V.3. */
export function IncidentDetail({ id }: { id: string }) {
  const incident = useIncident(id);
  const [dialog, setDialog] = useState<Dialog>(null);

  if (incident.isPending) return <LoadingRows rows={8} />;
  if (incident.isError) return <ErrorState error={incident.error} onRetry={() => incident.refetch()} />;
  const inc = incident.data;
  const terminal = inc.status === "closed" || inc.status === "not_confirmed";
  const qualified = isIncidentQualified(inc);
  const declarationNature = inc.declaration
    ? CLIENT_INCIDENT_NATURES.find((item) => item.value === inc.declaration?.nature)?.label
    : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/dashboard/incidents" prefetch={false}>
            <ArrowLeft data-icon="inline-start" />
            Incidents
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-extrabold font-mono text-2xl tracking-tight">{inc.reference}</h1>
            <StatusBadge tone={incidentStatusMeta[inc.status].tone}>{incidentStatusMeta[inc.status].label}</StatusBadge>
            {qualified ? (
              <StatusBadge tone={severityMeta[inc.priority].tone}>
                Priorité {severityMeta[inc.priority].label.toLowerCase()}
              </StatusBadge>
            ) : (
              <StatusBadge tone={isIncidentAwaitingQualification(inc) ? "warning" : "neutral"}>
                {isIncidentAwaitingQualification(inc) ? "À qualifier" : "Non qualifié"}
              </StatusBadge>
            )}
            {inc.escalationLevel > 0 ? (
              <StatusBadge tone="orange">Escaladé niveau {inc.escalationLevel}</StatusBadge>
            ) : null}
          </div>
          <p className="text-muted-foreground text-sm">
            {qualified
              ? `${inc.incidentName ?? incidentEventLabels[inc.event]} · ${incidentCategoryLabels[inc.eventCategory]} · ${incidentTypeLabels[inc.incidentType]}`
              : declarationNature ??
                (isIncidentAwaitingQualification(inc) ? "Déclaration à qualifier" : "Déclaration non qualifiée")}{" "}
            · {inc.organization.name}
            {inc.vehicle ? ` · ${inc.vehicle.registration}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {terminal || inc.status === "resolved" ? (
            <Button onClick={() => (terminal ? setDialog({ kind: "reopen" }) : setDialog({ kind: "close" }))}>
              {terminal ? <RotateCcw data-icon="inline-start" /> : <Lock data-icon="inline-start" />}
              {terminal ? "Rouvrir l'incident" : "Clôturer l'incident"}
            </Button>
          ) : null}
          {["new", "qualification", "waiting_info"].includes(inc.status) ? (
            <Button onClick={() => setDialog({ kind: "qualify" })}>
              <CircleCheck data-icon="inline-start" />
              Qualifier l'incident
            </Button>
          ) : null}
          {inc.status === "qualified" ? (
            <Button onClick={() => setDialog({ kind: "assign" })}>
              <UserPlus data-icon="inline-start" />
              Affecter l'incident
            </Button>
          ) : null}
          {inc.status === "assigned" ? (
            <Button onClick={() => setDialog({ kind: "status", status: "in_progress" })}>
              <Play data-icon="inline-start" />
              Démarrer le traitement
            </Button>
          ) : null}
          {inc.status === "in_progress" || inc.status === "waiting_intervention" ? (
            <Button onClick={() => setDialog({ kind: "resolve" })}>
              <CircleCheck data-icon="inline-start" />
              Résoudre l'incident
            </Button>
          ) : null}

          {!terminal ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <MoreHorizontal data-icon="inline-start" />
                  Autres actions
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Actions complémentaires</DropdownMenuLabel>
                {inc.status === "new" ? (
                  <DropdownMenuItem onClick={() => setDialog({ kind: "status", status: "qualification" })}>
                    <Play />
                    Commencer la qualification
                  </DropdownMenuItem>
                ) : null}
                {["new", "qualification", "waiting_info"].includes(inc.status) ? (
                  <>
                    {inc.status !== "waiting_info" ? (
                      <DropdownMenuItem onClick={() => setDialog({ kind: "status", status: "waiting_info" })}>
                        Demander un complément
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem onClick={() => setDialog({ kind: "status", status: "not_confirmed" })}>
                      Classer sans suite
                    </DropdownMenuItem>
                  </>
                ) : null}
                {inc.status === "assigned" ? (
                  <>
                    <DropdownMenuItem onClick={() => setDialog({ kind: "assign" })}>
                      <UserPlus />
                      Modifier l'affectation
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setDialog({ kind: "intervention" })}>
                      <Wrench />
                      Enregistrer une intervention
                    </DropdownMenuItem>
                  </>
                ) : null}
                {inc.status === "in_progress" || inc.status === "waiting_intervention" ? (
                  <>
                    <DropdownMenuItem onClick={() => setDialog({ kind: "intervention" })}>
                      <Wrench />
                      Enregistrer une intervention
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        setDialog({
                          kind: "status",
                          status: inc.status === "in_progress" ? "waiting_intervention" : "in_progress",
                        })
                      }
                    >
                      {inc.status === "in_progress" ? <Pause /> : <Play />}
                      {inc.status === "in_progress" ? "Mettre en attente" : "Reprendre le traitement"}
                    </DropdownMenuItem>
                  </>
                ) : null}
                {inc.status === "resolved" ? (
                  <DropdownMenuItem onClick={() => setDialog({ kind: "reopen" })}>
                    <RotateCcw />
                    Rouvrir l'incident
                  </DropdownMenuItem>
                ) : null}
                {["qualified", "assigned", "in_progress", "waiting_intervention"].includes(inc.status) ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setDialog({ kind: "priority" })}>Modifier la priorité</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setDialog({ kind: "escalate" })}>
                      <ArrowUpCircle />
                      Escalader
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>

      {inc.status === "closed" ? (
        <Alert>
          <Lock />
          <AlertTitle>Incident clôturé le {formatDateTime(inc.closedAt)}</AlertTitle>
          <AlertDescription>
            Il n'est plus modifiable. Une réouverture (motif obligatoire) est tracée dans l'historique.
          </AlertDescription>
        </Alert>
      ) : null}

      <Tabs defaultValue="summary" className="gap-4">
        <div className="overflow-x-auto">
          <TabsList className="h-auto w-max min-w-full justify-start">
            <TabsTrigger value="summary">Résumé</TabsTrigger>
            <TabsTrigger value="activity">Suivi ({inc.actions.length + inc.comments.length})</TabsTrigger>
            <TabsTrigger value="records">Pièces &amp; historique</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="summary" className="flex flex-col gap-4">
          <Card>
            <CardContent className="flex flex-col gap-5">
              <DetailList
                items={[
                  { label: "Client", value: inc.organization.name },
                  {
                    label: "Véhicule",
                    value: inc.vehicle ? (
                      <Link
                        className="font-mono hover:underline"
                        href={`/dashboard/vehicles/${inc.vehicle.id}`}
                        prefetch={false}
                      >
                        {inc.vehicle.registration}
                      </Link>
                    ) : (
                      "—"
                    ),
                  },
                  { label: "Conducteur", value: inc.driver?.name ?? "—" },
                  ...(!qualified
                    ? [
                        {
                          label: "Qualification technique",
                          value: isIncidentAwaitingQualification(inc) ? "À effectuer" : "Non effectuée",
                        },
                      ]
                    : [
                        { label: "Catégorie d'événement", value: incidentCategoryLabels[inc.eventCategory] },
                        { label: "Événement", value: incidentEventLabels[inc.event] },
                        { label: "Type d'incident", value: incidentTypeLabels[inc.incidentType] },
                        { label: "Priorité", value: severityMeta[inc.priority].label },
                      ]),
                  { label: "Source", value: incidentSourceLabels[inc.source] },
                  ...(inc.declaration
                    ? [
                        {
                          label:
                            inc.source === "client_report"
                              ? "Nature déclarée par le client"
                              : "Nature déclarée par l'équipe SISBM",
                          value:
                            CLIENT_INCIDENT_NATURES.find((item) => item.value === inc.declaration?.nature)?.label ??
                            "Autre problème",
                        },
                        { label: "Déclarant", value: inc.declaration.reporterName },
                        { label: "Coordonnées", value: inc.declaration.reporterContact },
                      ]
                    : []),
                  { label: "Date de l'incident", value: formatDateTime(inc.occurredAt) },
                  { label: "Responsable", value: inc.assignee?.name ?? "—" },
                  { label: "File d'affectation", value: inc.queue ?? "—" },
                  { label: "Date d'analyse", value: inc.analyzedAt ? formatDateTime(inc.analyzedAt) : "—" },
                  { label: "Date d'affectation", value: inc.assignedAt ? formatDateTime(inc.assignedAt) : "—" },
                  { label: "Délai cible", value: inc.targetAt ? formatDateTime(inc.targetAt) : "—" },
                  { label: "Date de résolution", value: inc.resolvedAt ? formatDateTime(inc.resolvedAt) : "—" },
                  { label: "Ressources nécessaires", value: inc.resourcesNeeded ?? "—" },
                  { label: "Cause identifiée", value: inc.rootCause ?? "—" },
                  { label: "Mesure préventive", value: inc.preventiveMeasure ?? "—" },
                  { label: "Motif de clôture", value: inc.closureReason ?? "—" },
                  { label: "Localisation", value: inc.location?.address ?? "—" },
                  { label: "Créé le", value: formatDateTime(inc.createdAt) },
                  { label: "Dernière mise à jour", value: formatDateTime(inc.updatedAt) },
                ]}
              />
              <div>
                <p className="mb-1 text-muted-foreground text-xs">Description</p>
                <p className="whitespace-pre-line text-sm">{inc.description}</p>
              </div>
              {inc.resolutionReport ? (
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="mb-1 font-medium text-sm">Compte rendu</p>
                  <p className="whitespace-pre-line text-sm">{inc.resolutionReport}</p>
                </div>
              ) : null}
              {inc.status === "closed" && inc.clientSummary ? (
                <Alert>
                  <Lock />
                  <AlertTitle>Résumé communiqué au client</AlertTitle>
                  <AlertDescription className="whitespace-pre-line">{inc.clientSummary}</AlertDescription>
                </Alert>
              ) : null}
            </CardContent>
          </Card>
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-base">Événements associés</h2>
            <LinkedAlerts incident={inc} mode="events" />
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-base">Alertes associées ({inc.alertIds.length})</h2>
            <LinkedAlerts incident={inc} mode="alerts" />
          </section>
        </TabsContent>

        <TabsContent value="activity" className="flex flex-col gap-4">
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-base">Actions réalisées ({inc.actions.length})</h2>
            <Entries
              incident={inc}
              kind="action"
              items={inc.actions.map((a) => ({
                id: a.id,
                at: a.at,
                author: a.author,
                text: a.text,
                result: a.result,
              }))}
            />
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-base">Commentaires ({inc.comments.length})</h2>
            <Entries
              incident={inc}
              kind="comment"
              items={inc.comments.map((c) => ({
                id: c.id,
                at: c.at,
                author: c.author,
                text: c.text,
                visibility: c.visibility,
              }))}
            />
          </section>
        </TabsContent>

        <TabsContent value="records" className="flex flex-col gap-4">
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-base">Pièces jointes ({inc.attachments.length})</h2>
            <Attachments incident={inc} />
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-base">Historique</h2>
            <Card>
              <CardContent>
                <ol className="flex flex-col gap-3 border-l pl-4">
                  {[...inc.history].reverse().map((h) => (
                    <li key={h.id} className="text-sm">
                      <p className="font-medium">{h.action}</p>
                      <p>{h.description}</p>
                      <p className="text-muted-foreground text-xs">
                        {formatDateTime(h.at)} · {h.actor}
                      </p>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          </section>
        </TabsContent>
      </Tabs>

      <IncidentDialogs
        key={dialog ? `${inc.id}-${dialog.kind}` : inc.id}
        incident={inc}
        dialog={dialog}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}

/** Alertes rattachées (onglet Alertes) et leurs événements, à plat (onglet Événements). */
function LinkedAlerts({ incident, mode }: { incident: Incident; mode: "alerts" | "events" }) {
  const alerts = useAlerts({ organizationId: incident.organizationId, perPage: 100 });
  if (alerts.isPending) return <LoadingRows rows={3} />;
  const linked = (alerts.data?.data ?? []).filter((a) => incident.alertIds.includes(a.id));
  if (linked.length === 0) {
    return <EmptyState title={mode === "alerts" ? "Aucune alerte associée" : "Aucun événement associé"} />;
  }
  if (mode === "events") {
    const events = linked
      .flatMap((a) => a.history.map((h) => ({ ...h, ref: a.reference })))
      .sort((x, y) => y.at.localeCompare(x.at));
    return (
      <Card>
        <CardContent>
          <ol className="flex flex-col gap-3 border-l pl-4">
            {events.map((e) => (
              <li key={e.id} className="text-sm">
                <p className="font-medium">
                  {e.action} <span className="font-mono text-muted-foreground text-xs">{e.ref}</span>
                </p>
                <p>{e.description}</p>
                <p className="text-muted-foreground text-xs">
                  {formatDateTime(e.at)} · {e.actor}
                </p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardContent className="flex flex-col divide-y">
        {linked.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <div>
              <p className="font-medium text-sm">{eventTypeLabels[a.eventType]}</p>
              <p className="text-muted-foreground text-xs">
                {a.reference} · {formatDateTime(a.occurredAt)} · {a.location?.address ?? "—"}
              </p>
            </div>
            <div className="flex gap-1.5">
              <StatusBadge tone={severityMeta[a.severity].tone}>{severityMeta[a.severity].label}</StatusBadge>
              <StatusBadge tone={alertStatusMeta[a.status].tone}>{alertStatusMeta[a.status].label}</StatusBadge>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function Entries({
  incident,
  kind,
  items,
}: {
  incident: Incident;
  kind: "action" | "comment";
  items: Array<{ id: string; at: string; author: string; text: string; result?: string; visibility?: "internal" | "client" }>;
}) {
  const [text, setText] = useState("");
  const [visibility, setVisibility] = useState<"internal" | "client">("internal");
  const addAction = useAddIncidentAction();
  const addComment = useAddIncidentComment();
  const isPending = kind === "action" ? addAction.isPending : addComment.isPending;
  const terminal = incident.status === "closed" || incident.status === "not_confirmed";
  const onSuccess = () => {
    setText("");
    setVisibility("internal");
    toast.success(kind === "action" ? "Action enregistrée" : "Commentaire ajouté");
  };
  const onError = (error: unknown) =>
    toast.error("Ajout impossible", { description: getErrorMessage(error) });

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        {items.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {kind === "action" ? "Aucune action réalisée pour l'instant." : "Aucun commentaire."}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((i) => (
              <li key={i.id} className="rounded-lg border p-3 text-sm">
                <p className="flex items-center gap-1.5 text-muted-foreground text-xs">
                  {kind === "action" ? <Wrench className="size-3" /> : <MessageSquare className="size-3" />}
                  {i.author} · {formatDateTime(i.at)}
                  {kind === "comment" ? ` · ${i.visibility === "client" ? "Communicable au client" : "Interne"}` : ""}
                </p>
                <p className="mt-1 whitespace-pre-line">{i.text}</p>
                {i.result ? <p className="mt-1 text-muted-foreground">Résultat : {i.result}</p> : null}
              </li>
            ))}
          </ul>
        )}
        {terminal ? null : (
          <div className="flex flex-col gap-2">
            {kind === "comment" ? (
              <Field className="max-w-sm gap-1.5">
                <FieldLabel htmlFor="incident-comment-visibility">Visibilité du commentaire</FieldLabel>
                <Select value={visibility} onValueChange={(value) => setVisibility(value as typeof visibility)}>
                  <SelectTrigger id="incident-comment-visibility" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectGroup>
                      <SelectItem value="internal">Interne SISBM</SelectItem>
                      <SelectItem value="client">Communicable au client</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            ) : null}
            <Textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                kind === "action" ? "Ex. : technicien envoyé sur site, client rappelé…" : "Ajouter un commentaire…"
              }
              aria-label={kind === "action" ? "Nouvelle action" : "Nouveau commentaire"}
            />
            <Button
              size="sm"
              className="w-fit"
              disabled={!text.trim() || isPending}
              onClick={() => {
                if (kind === "action") {
                  addAction.mutate({ id: incident.id, text }, { onSuccess, onError });
                } else {
                  addComment.mutate({ id: incident.id, text, visibility }, { onSuccess, onError });
                }
              }}
            >
              {kind === "action" ? "Enregistrer l'action" : "Commenter"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Attachments({ incident }: { incident: Incident }) {
  const add = useAddIncidentAttachment();
  const [visibility, setVisibility] = useState<"internal" | "client">("internal");
  const terminal = incident.status === "closed" || incident.status === "not_confirmed";
  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        {incident.attachments.length === 0 ? (
          <p className="text-muted-foreground text-sm">Aucune pièce jointe.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {incident.attachments.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                <Paperclip className="size-4 text-muted-foreground" />
                <span className="flex-1 truncate">{f.name}</span>
                <span className="text-muted-foreground text-xs">
                  {f.visibility === "client" ? "Communicable au client" : "Interne"}
                </span>
                <span className="text-muted-foreground text-xs">{f.sizeKb} Ko</span>
              </li>
            ))}
          </ul>
        )}
        {terminal ? null : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field className="max-w-sm gap-1.5">
              <FieldLabel htmlFor="incident-attachment-visibility">Visibilité de la pièce jointe</FieldLabel>
              <Select value={visibility} onValueChange={(value) => setVisibility(value as typeof visibility)}>
                <SelectTrigger id="incident-attachment-visibility" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectGroup>
                    <SelectItem value="internal">Interne SISBM</SelectItem>
                    <SelectItem value="client">Communicable au client</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Input
              type="file"
              accept="image/*,.pdf"
              aria-label="Ajouter une pièce jointe"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                add.mutate(
                  {
                    id: incident.id,
                    file: {
                      name: f.name,
                      sizeKb: Math.ceil(f.size / 1024),
                      type: f.type || "fichier",
                      visibility,
                    },
                  },
                  {
                    onSuccess: () => toast.success("Pièce jointe ajoutée", { description: f.name }),
                    onError: (err) => toast.error("Ajout impossible", { description: getErrorMessage(err) }),
                  },
                );
                e.target.value = "";
              }}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function IncidentDialogs({ incident, dialog, onClose }: { incident: Incident; dialog: Dialog; onClose: () => void }) {
  const [text, setText] = useState("");
  const [owner, setOwner] = useState<{ assignee: PersonRef | null; queue: string | null }>({
    assignee: incident.assignee,
    queue: incident.queue,
  });
  const [priority, setPriority] = useState<Severity>(incident.priority);
  const [category, setCategory] = useState<IncidentEventCategory>(incident.eventCategory);
  const [event, setEvent] = useState<IncidentEvent>(incident.event);
  const [incidentType, setIncidentType] = useState<IncidentType>(incident.incidentType);
  const [incidentName, setIncidentName] = useState(incident.incidentName ?? incidentEventLabels[incident.event]);
  const [description, setDescription] = useState(incident.description);
  const [analyzedAt, setAnalyzedAt] = useState(() => localDateTime());
  const [assignedAt, setAssignedAt] = useState(() => localDateTime());
  const [targetAt, setTargetAt] = useState(() => localDateTime(Date.now() + 72 * 60 * 60 * 1000));
  const [interventionAt, setInterventionAt] = useState(() => localDateTime());
  const [interventionText, setInterventionText] = useState("");
  const [interventionResult, setInterventionResult] = useState("");
  const [resourcesNeeded, setResourcesNeeded] = useState(incident.resourcesNeeded ?? "");
  const [solutionApplied, setSolutionApplied] = useState(incident.solutionApplied ?? "");
  const [resolvedAt, setResolvedAt] = useState(() => localDateTime());
  const [testResults, setTestResults] = useState(incident.testResults ?? "");
  const [rootCause, setRootCause] = useState(incident.rootCause ?? "");
  const [preventiveMeasure, setPreventiveMeasure] = useState(incident.preventiveMeasure ?? "");
  const [closureReason, setClosureReason] = useState("");
  const [clientSummary, setClientSummary] = useState("");
  const assign = useAssignIncident();
  const qualify = useQualifyIncident();
  const recordIntervention = useRecordIncidentIntervention();
  const resolveIncident = useResolveIncident();
  const closeIncident = useCloseIncident();
  const setPrio = useSetIncidentPriority();
  const setStatus = useSetIncidentStatus();
  const reopen = useReopenIncident();
  const escalate = useEscalateIncident();
  const organizations = useOrganizations({ search: APP_CONFIG.platformOrganizationCode, perPage: 10 });
  const platformOrganizationId = organizations.data?.data.find(
    (organization) => organization.code === APP_CONFIG.platformOrganizationCode,
  )?.id;
  const staff = useUsers(
    { organizationId: platformOrganizationId, perPage: 100, status: "active" },
    { enabled: Boolean(platformOrganizationId) },
  );
  let staffDescription = "Seuls les collaborateurs actifs de l'organisation SISBM sont proposés.";
  if (organizations.isError) {
    staffDescription = "Impossible de charger l'organisation SISBM.";
  } else if (organizations.isPending) {
    staffDescription = "Chargement de l'organisation SISBM…";
  } else if (!platformOrganizationId) {
    staffDescription = "L'organisation SISBM est introuvable.";
  } else if (staff.isError) {
    staffDescription = "Impossible de charger les collaborateurs SISBM.";
  } else if (staff.isPending) {
    staffDescription = "Chargement des collaborateurs SISBM…";
  }
  if (!dialog) return null;

  const done = (msg: string) => ({
    onSuccess: () => {
      toast.success(msg, { description: incident.reference });
      setText("");
      onClose();
    },
    onError: (e: unknown) => toast.error("Action impossible", { description: getErrorMessage(e) }),
  });
  const close = (o: boolean) => {
    if (!o) {
      setText("");
      onClose();
    }
  };

  if (dialog.kind === "qualify") {
    return (
      <ConfirmDialog
        open
        onOpenChange={close}
        title="Qualifier l'incident"
        description="Confirmez la nature du constat et complétez l'analyse avant de l'affecter."
        confirmLabel="Valider la qualification"
        loading={qualify.isPending}
        onConfirm={() =>
          qualify.mutate(
            {
              id: incident.id,
              payload: {
                incidentName,
                eventCategory: category,
                event,
                incidentType,
                priority,
                description,
                analyzedAt,
              },
            },
            done("Incident qualifié"),
          )
        }
      >
        <FieldGroup className="grid gap-3 md:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="incident-qualify-name">Nom de l'incident</FieldLabel>
            <Input id="incident-qualify-name" value={incidentName} onChange={(e) => setIncidentName(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-qualify-date">Date de l'analyse</FieldLabel>
            <Input
              id="incident-qualify-date"
              type="datetime-local"
              value={analyzedAt}
              onChange={(e) => setAnalyzedAt(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-qualify-category">Catégorie d'événement</FieldLabel>
            <Select
              value={category}
              onValueChange={(value) => {
                const nextCategory = value as IncidentEventCategory;
                setCategory(nextCategory);
                setEvent(INCIDENT_EVENTS_BY_CATEGORY[nextCategory][0]);
              }}
            >
              <SelectTrigger id="incident-qualify-category" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  {INCIDENT_EVENT_CATEGORIES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {incidentCategoryLabels[item]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-qualify-event">Événement</FieldLabel>
            <Select value={event} onValueChange={(value) => setEvent(value as IncidentEvent)}>
              <SelectTrigger id="incident-qualify-event" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" className="max-h-72">
                <SelectGroup>
                  {INCIDENT_EVENTS_BY_CATEGORY[category].map((item) => (
                    <SelectItem key={item} value={item}>
                      {incidentEventLabels[item]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-qualify-type">Type d'incident</FieldLabel>
            <Select value={incidentType} onValueChange={(value) => setIncidentType(value as IncidentType)}>
              <SelectTrigger id="incident-qualify-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  {INCIDENT_TYPES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {incidentTypeLabels[item]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-qualify-priority">Priorité</FieldLabel>
            <Select value={priority} onValueChange={(value) => setPriority(value as Severity)}>
              <SelectTrigger id="incident-qualify-priority" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  {SEVERITIES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {severityMeta[item].label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field className="md:col-span-2">
            <FieldLabel htmlFor="incident-qualify-description">Description technique</FieldLabel>
            <Textarea
              id="incident-qualify-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
        </FieldGroup>
      </ConfirmDialog>
    );
  }

  if (dialog.kind === "assign") {
    return (
      <ConfirmDialog
        open
        onOpenChange={close}
        title="Affecter l'incident"
        description="Choisissez un collaborateur SISBM ou une file, puis définissez le délai cible."
        confirmLabel="Enregistrer l'affectation"
        loading={assign.isPending}
        onConfirm={() => {
          if (!platformOrganizationId) {
            toast.error("Affectation impossible", { description: "L'organisation SISBM est introuvable." });
            return;
          }
          if (owner.assignee && !staff.data?.data.some((user) => user.id === owner.assignee?.id)) {
            toast.error("Affectation impossible", { description: "Choisissez un collaborateur SISBM actif." });
            return;
          }
          assign.mutate(
            {
              id: incident.id,
              payload: {
                ...owner,
                assignedAt,
                targetAt,
                priority,
              },
            },
            done("Incident affecté"),
          );
        }}
      >
        <FieldGroup className="grid gap-3 md:grid-cols-2">
          <Field className="md:col-span-2">
            <FieldLabel htmlFor="inc-assign">Responsable ou file</FieldLabel>
            <PersonSelect
              id="inc-assign"
              allowQueues
              organizationId={platformOrganizationId}
              enabled={Boolean(platformOrganizationId)}
              value={owner}
              onChange={setOwner}
            />
            <FieldDescription role={organizations.isError || staff.isError ? "alert" : undefined}>
              {staffDescription}
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="inc-assigned-at">Date d'affectation</FieldLabel>
            <Input
              id="inc-assigned-at"
              type="datetime-local"
              value={assignedAt}
              onChange={(e) => setAssignedAt(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="inc-target-at">Délai cible</FieldLabel>
            <Input
              id="inc-target-at"
              type="datetime-local"
              value={targetAt}
              onChange={(e) => setTargetAt(e.target.value)}
            />
          </Field>
          <Field className="md:col-span-2">
            <FieldLabel htmlFor="inc-assign-priority">Priorité</FieldLabel>
            <Select value={priority} onValueChange={(value) => setPriority(value as Severity)}>
              <SelectTrigger id="inc-assign-priority" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  {SEVERITIES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {severityMeta[item].label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>
      </ConfirmDialog>
    );
  }
  if (dialog.kind === "intervention") {
    return (
      <ConfirmDialog
        open
        onOpenChange={close}
        title="Enregistrer une intervention"
        description="Consignez l'action menée et son résultat."
        confirmLabel="Enregistrer l'intervention"
        loading={recordIntervention.isPending}
        onConfirm={() =>
          recordIntervention.mutate(
            {
              id: incident.id,
              payload: {
                at: interventionAt,
                text: interventionText,
                result: interventionResult,
                resourcesNeeded,
              },
            },
            done("Intervention enregistrée"),
          )
        }
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="incident-intervention-at">Date de l'intervention</FieldLabel>
            <Input
              id="incident-intervention-at"
              type="datetime-local"
              value={interventionAt}
              onChange={(e) => setInterventionAt(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-intervention-text">Action réalisée</FieldLabel>
            <Textarea
              id="incident-intervention-text"
              rows={3}
              value={interventionText}
              onChange={(e) => setInterventionText(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-intervention-result">Résultat</FieldLabel>
            <Textarea
              id="incident-intervention-result"
              rows={3}
              value={interventionResult}
              onChange={(e) => setInterventionResult(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-resources-needed">Ressources nécessaires</FieldLabel>
            <Textarea
              id="incident-resources-needed"
              rows={2}
              value={resourcesNeeded}
              onChange={(e) => setResourcesNeeded(e.target.value)}
            />
          </Field>
        </FieldGroup>
      </ConfirmDialog>
    );
  }
  if (dialog.kind === "resolve") {
    return (
      <ConfirmDialog
        open
        onOpenChange={close}
        title="Résoudre l'incident"
        description="La solution appliquée, les tests, la cause et la date de résolution sont obligatoires."
        confirmLabel="Enregistrer la résolution"
        loading={resolveIncident.isPending}
        onConfirm={() =>
          resolveIncident.mutate(
            {
              id: incident.id,
              payload: {
                solutionApplied,
                resolvedAt,
                testResults,
                rootCause,
                preventiveMeasure,
              },
            },
            done("Incident résolu"),
          )
        }
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="incident-resolved-at">Date de résolution</FieldLabel>
            <Input
              id="incident-resolved-at"
              type="datetime-local"
              value={resolvedAt}
              onChange={(e) => setResolvedAt(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-solution">Solution appliquée</FieldLabel>
            <Textarea
              id="incident-solution"
              rows={3}
              value={solutionApplied}
              onChange={(e) => setSolutionApplied(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-tests">Résultats des tests</FieldLabel>
            <Textarea
              id="incident-tests"
              rows={3}
              value={testResults}
              onChange={(e) => setTestResults(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-root-cause">Cause identifiée</FieldLabel>
            <Textarea
              id="incident-root-cause"
              rows={3}
              value={rootCause}
              onChange={(e) => setRootCause(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-prevention">Mesure préventive (facultative)</FieldLabel>
            <Textarea
              id="incident-prevention"
              rows={2}
              value={preventiveMeasure}
              onChange={(e) => setPreventiveMeasure(e.target.value)}
            />
          </Field>
        </FieldGroup>
      </ConfirmDialog>
    );
  }
  if (dialog.kind === "close") {
    return (
      <ConfirmDialog
        open
        onOpenChange={close}
        title="Clôturer l'incident"
        description="Le motif de clôture et le résumé destiné au client sont obligatoires."
        confirmLabel="Clôturer"
        loading={closeIncident.isPending}
        onConfirm={() =>
          closeIncident.mutate(
            { id: incident.id, payload: { reason: closureReason, clientSummary } },
            done("Incident clôturé"),
          )
        }
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="incident-closure-reason">Motif de clôture</FieldLabel>
            <Textarea
              id="incident-closure-reason"
              rows={2}
              value={closureReason}
              onChange={(e) => setClosureReason(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="incident-client-summary">Résumé communicable au client</FieldLabel>
            <Textarea
              id="incident-client-summary"
              rows={4}
              value={clientSummary}
              onChange={(e) => setClientSummary(e.target.value)}
            />
          </Field>
        </FieldGroup>
      </ConfirmDialog>
    );
  }
  if (dialog.kind === "priority") {
    return (
      <ConfirmDialog
        open
        onOpenChange={close}
        title="Changer la priorité"
        confirmLabel="Enregistrer"
        loading={setPrio.isPending}
        onConfirm={() => setPrio.mutate({ id: incident.id, priority }, done("Priorité modifiée"))}
      >
        <Select value={priority} onValueChange={(v) => setPriority(v as Severity)}>
          <SelectTrigger className="w-full" aria-label="Priorité">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectGroup>
              {SEVERITIES.map((s) => (
                <SelectItem key={s} value={s}>
                  {severityMeta[s].label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </ConfirmDialog>
    );
  }
  const textual = {
    escalate: {
      title: "Escalader l'incident",
      description: "L'incident passe au niveau supérieur (Sécurité / SOC, puis Direction des opérations).",
      label: "Escalader",
      placeholder: "Motif de l'escalade",
      run: () => escalate.mutate({ id: incident.id, reason: text }, done("Incident escaladé")),
      loading: escalate.isPending,
    },
    reopen: {
      title: "Rouvrir l'incident",
      description: "La réouverture est tracée ; le motif est obligatoire.",
      label: "Rouvrir",
      placeholder: "Motif de la réouverture",
      run: () => reopen.mutate({ id: incident.id, reason: text }, done("Incident rouvert")),
      loading: reopen.isPending,
    },
  };
  if (dialog.kind === "escalate" || dialog.kind === "reopen") {
    const t = textual[dialog.kind];
    return (
      <ConfirmDialog
        open
        onOpenChange={close}
        title={t.title}
        description={t.description}
        confirmLabel={t.label}
        loading={t.loading}
        onConfirm={t.run}
      >
        <Textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.placeholder}
          aria-label={t.placeholder}
        />
      </ConfirmDialog>
    );
  }
  const copy = STATUS_COPY[dialog.status];
  if (!copy) return null;
  return (
    <ConfirmDialog
      open
      onOpenChange={close}
      title={copy.title}
      description={copy.needsReason ? "Un motif est obligatoire." : undefined}
      confirmLabel={copy.label}
      loading={setStatus.isPending}
      onConfirm={() =>
        setStatus.mutate(
          { id: incident.id, status: dialog.status, note: text || undefined },
          done(`Incident : ${incidentStatusMeta[dialog.status].label.toLowerCase()}`),
        )
      }
    >
      <Textarea
        rows={copy.needsReason ? 4 : 2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={copy.reasonLabel ?? "Note (facultative)"}
        aria-label={copy.reasonLabel ?? "Note"}
      />
    </ConfirmDialog>
  );
}

function localDateTime(timestamp = Date.now()): string {
  const date = new Date(timestamp);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
