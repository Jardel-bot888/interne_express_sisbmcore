"use client";

import { useEffect, useState } from "react";

import { useQueries } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";

import { OrganizationSelect } from "@/app/(main)/dashboard/_components/organization/organization-select";
import { channelLabels, eventTypeLabels, severityMeta, weekDayLabels } from "@/components/alerting-labels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { useNotificationTemplates, useSaveNotificationConfig } from "@/hooks/api/use-alerting";
import { useRules } from "@/hooks/api/use-client-rules";
import { useVehicles } from "@/hooks/api/use-vehicles";
import { queryKeys } from "@/hooks/api/query-keys";
import { getErrorMessage } from "@/lib/axios";
import { vehicleGroupService } from "@/services/group.service";
import {
  type NotificationChannel,
  type NotificationConfig,
  type NotificationConfigPayload,
  type Recipient,
  SEVERITIES,
} from "@/types/alerting";
import { getRuleNotificationChannels, RULE_EDITOR_EVENT_TYPES, type Rule } from "@/types/client-rules";

const CONFIGURABLE_NOTIFICATION_CHANNELS: readonly NotificationChannel[] = ["sms", "email"];
const NO_RULE = "__none__";

function getNotificationChannelsForRule(rule: Rule): NotificationChannel[] {
  const configuredChannels = rule.actions
    .filter((action) => action.type === "notify")
    .flatMap((action) => getRuleNotificationChannels(rule.trigger, action.channels));
  return CONFIGURABLE_NOTIFICATION_CHANNELS.filter((channel) => configuredChannels.includes(channel));
}

function getRuleVehicleScope(rule: Rule, fleetMembers: ReadonlyMap<string, readonly string[]>) {
  const restrictions = rule.conditions
    .map((condition) => condition.target ?? { type: "all" as const })
    .filter((target) => target.type !== "all");
  if (restrictions.length === 0) return { vehicleIds: [] as string[], restricted: false };

  const targetSets = restrictions.map(
    (target) =>
      new Set(
        target.type === "vehicle" ? [target.id] : (fleetMembers.get(target.id) ?? []),
      ),
  );
  const firstSet = targetSets[0];
  return {
    vehicleIds: firstSet ? [...firstSet].filter((id) => targetSets.every((targetSet) => targetSet.has(id))) : [],
    restricted: true,
  };
}

const EMPTY: NotificationConfigPayload = {
  name: "",
  ruleId: null,
  trigger: "overspeed",
  organizationId: null,
  vehicleIds: [],
  recipients: [],
  channels: [],
  templateId: null,
  priority: "medium",
  window: { always: true, days: [1, 2, 3, 4, 5, 6, 7], from: "00:00", to: "23:59" },
  cooldownMinutes: 15,
  active: true,
};

/** Écran 2 — création / modification d'une configuration de notification (§IV.2). */
export function NotificationConfigDialog({
  open,
  onOpenChange,
  config,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config?: NotificationConfig | null;
}) {
  const [form, setForm] = useState<NotificationConfigPayload>(EMPTY);
  const [draft, setDraft] = useState("");
  const save = useSaveNotificationConfig();
  const templates = useNotificationTemplates();
  const rules = useRules(form.organizationId ?? undefined);
  const vehicles = useVehicles(
    { organizationId: form.organizationId ?? undefined, page: 1, perPage: 100 },
    { enabled: open && Boolean(form.organizationId) },
  );
  const selectedRule = rules.data?.find((rule) => rule.id === form.ruleId);
  const targetFleetIds = selectedRule
    ? [...new Set(
        selectedRule.conditions.flatMap((condition) =>
          condition.target?.type === "fleet" ? [condition.target.id] : [],
        ),
      )]
    : [];
  const fleetQueries = useQueries({
    queries: targetFleetIds.map((id) => ({
      queryKey: queryKeys.groups.detail("vehicle_group", id),
      queryFn: () => vehicleGroupService.get(id),
      enabled: open && Boolean(form.ruleId),
      retry: false,
    })),
  });
  const fleetQueryError = fleetQueries.find((query) => query.isError)?.error;
  const fleetQueriesReady = fleetQueries.every((query) => query.data !== undefined);
  const fleetMembers = new Map<string, string[]>();
  for (const [index, id] of targetFleetIds.entries()) {
    const members = fleetQueries[index]?.data?.members;
    if (members) fleetMembers.set(id, members.map((member) => member.id));
  }
  const ruleVehicleScope =
    selectedRule && fleetQueriesReady && !fleetQueryError ? getRuleVehicleScope(selectedRule, fleetMembers) : null;
  const ruleChannels = selectedRule ? getNotificationChannelsForRule(selectedRule) : [];
  const eligibleRules = (rules.data ?? []).filter(
    (rule) =>
      rule.active &&
      RULE_EDITOR_EVENT_TYPES.some((event) => event === rule.trigger) &&
      getNotificationChannelsForRule(rule).length > 0,
  );
  const ruleOptions =
    selectedRule && !eligibleRules.some((rule) => rule.id === selectedRule.id)
      ? [selectedRule, ...eligibleRules]
      : eligibleRules;
  const ruleScopeError = rules.isError ? getErrorMessage(rules.error) : null;
  const fleetScopeError = fleetQueryError ? getErrorMessage(fleetQueryError) : null;
  const ruleDataError = ruleScopeError ?? fleetScopeError;
  const ruleScopePending =
    Boolean(form.ruleId) && !ruleDataError && (!selectedRule || !fleetQueriesReady);
  const ruleScopeHasNoVehicles = Boolean(
    ruleVehicleScope?.restricted && ruleVehicleScope.vehicleIds.length === 0,
  );
  const invalidLinkedRule = Boolean(
    form.ruleId &&
      (!selectedRule ||
        !ruleVehicleScope ||
        !ruleChannels.length ||
        ruleDataError !== null ||
        ruleScopeHasNoVehicles),
  );
  const submitDisabled = save.isPending || (!config && !form.ruleId) || invalidLinkedRule;

  useEffect(() => {
    if (!open) return;
    if (config) {
      const { id: _id, organization: _org, updatedAt: _u, ...rest } = config;
      setForm({
        ...rest,
        ruleId: rest.ruleId ?? null,
        channels: rest.channels.filter((channel) => CONFIGURABLE_NOTIFICATION_CHANNELS.includes(channel)),
      });
    } else setForm(EMPTY);
    setDraft("");
  }, [open, config]);

  const set = <K extends keyof NotificationConfigPayload>(k: K, v: NotificationConfigPayload[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  function chooseRule(value: string) {
    if (value === NO_RULE) {
      set("ruleId", null);
      return;
    }
    const rule = rules.data?.find((item) => item.id === value);
    if (!rule) return;
    setForm((current) => ({
      ...current,
      ruleId: rule.id,
      trigger: rule.trigger,
      organizationId: rule.organizationId,
      vehicleIds: [],
      channels: getNotificationChannelsForRule(rule),
      priority: rule.severity,
    }));
  }

  function addRecipient() {
    const v = draft.trim();
    if (!v) return;
    const r: Recipient = { kind: v.includes("@") ? "email" : "phone", value: v, label: v };
    set("recipients", [...form.recipients, r]);
    setDraft("");
  }

  function submit() {
    let submitError: string | null = null;
    if (!form.ruleId && !config) submitError = "Choisissez une règle active du moteur.";
    else if (form.ruleId && rules.isError) submitError = getErrorMessage(rules.error);
    else if (form.ruleId && !selectedRule) submitError = "La règle sélectionnée n'est plus disponible.";
    else if (form.ruleId && fleetQueryError) submitError = getErrorMessage(fleetQueryError);
    else if (form.ruleId && !ruleVehicleScope) {
      submitError = "La portée des véhicules de la règle n'est pas encore disponible.";
    } else if (form.ruleId && ruleScopeHasNoVehicles) {
      submitError = "Les conditions de cette règle ne partagent aucun véhicule.";
    } else if (form.ruleId && ruleChannels.length === 0) {
      submitError = "La règle doit inclure une action SMS ou e-mail.";
    }
    if (submitError) {
      toast.error("Configuration impossible", { description: submitError });
      return;
    }
    const payload =
      selectedRule && ruleVehicleScope
        ? {
            ...form,
            ruleId: selectedRule.id,
            trigger: selectedRule.trigger,
            organizationId: selectedRule.organizationId,
            vehicleIds: ruleVehicleScope.vehicleIds,
            channels: ruleChannels,
            priority: selectedRule.severity,
          }
        : form;
    save.mutate(
      { payload, id: config?.id },
      {
        onSuccess: () => {
          toast.success(config ? "Configuration modifiée" : "Configuration créée", { description: form.name });
          onOpenChange(false);
        },
        onError: (e) => toast.error("Enregistrement impossible", { description: getErrorMessage(e) }),
      },
    );
  }

  const usableTemplates = (templates.data ?? []).filter(
    (t) =>
      (selectedRule ? ruleChannels : form.channels).includes(t.channel) &&
      (t.type === "general" || t.type === (selectedRule?.trigger ?? form.trigger)),
  );
  let displayedChannels = form.channels;
  if (form.ruleId) displayedChannels = selectedRule ? ruleChannels : [];
  const displayedVehicleIds = form.ruleId ? (ruleVehicleScope?.vehicleIds ?? []) : form.vehicleIds;
  let ruleSelectDescription: string;
  if (rules.isError) ruleSelectDescription = getErrorMessage(rules.error);
  else if (rules.isPending) ruleSelectDescription = "Chargement des règles…";
  else if (eligibleRules.length === 0) {
    ruleSelectDescription = "Aucune règle active avec un canal SMS ou e-mail configuré.";
  } else ruleSelectDescription = "La règle choisie détermine l'événement, les véhicules et les canaux.";

  let vehiclePlaceholder: string;
  if (form.ruleId) {
    if (ruleDataError) vehiclePlaceholder = "Portée indisponible";
    else if (ruleScopePending) vehiclePlaceholder = "Calcul de la portée de la règle…";
    else if (ruleScopeHasNoVehicles) vehiclePlaceholder = "Aucun véhicule dans la portée";
    else if (ruleVehicleScope?.restricted) vehiclePlaceholder = `${displayedVehicleIds.length} véhicule(s)`;
    else vehiclePlaceholder = "Tous les véhicules de la règle";
  } else if (!form.organizationId) vehiclePlaceholder = "Tous (choisir un client pour restreindre)";
  else if (form.vehicleIds.length) vehiclePlaceholder = `${form.vehicleIds.length} véhicule(s)`;
  else vehiclePlaceholder = "Tous les véhicules du client";

  let vehicleScopeDescription: string | null = null;
  if (form.ruleId) {
    if (ruleDataError) vehicleScopeDescription = `Impossible de charger la portée de la règle : ${ruleDataError}`;
    else if (ruleScopePending) vehicleScopeDescription = "Calcul de la portée de la règle…";
    else if (ruleScopeHasNoVehicles) vehicleScopeDescription = "Les conditions de cette règle ne partagent aucun véhicule.";
    else if (ruleVehicleScope?.restricted) {
      vehicleScopeDescription = "Portée verrouillée : véhicules communs à toutes les conditions de la règle.";
    } else vehicleScopeDescription = "Portée verrouillée : tous les véhicules de l'organisation.";
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{config ? "Modifier la configuration" : "Nouvelle configuration de notification"}</DialogTitle>
          <DialogDescription>
            Quand l'événement survient, qui est prévenu, par quel canal et à quelles heures.
          </DialogDescription>
        </DialogHeader>

        <FieldGroup className="gap-4">
          <Field className="gap-1.5">
            <FieldLabel htmlFor="nc-name">Nom de la configuration</FieldLabel>
            <Input
              id="nc-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex. : Excès de vitesse — direction"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field className="gap-1.5">
              <FieldLabel htmlFor="nc-client">Organisation</FieldLabel>
              <OrganizationSelect
                id="nc-client"
                className="w-full"
                allowAll
                placeholder="Toutes les organisations"
                value={form.organizationId ?? undefined}
                onChange={(id) =>
                  setForm((f) => ({
                    ...f,
                    organizationId: id ?? null,
                    ruleId: null,
                    vehicleIds: [],
                    channels: [],
                  }))
                }
              />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="nc-trigger">Règle déclencheur</FieldLabel>
              <Select value={form.ruleId ?? NO_RULE} onValueChange={chooseRule}>
                <SelectTrigger id="nc-trigger" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-72">
                  <SelectGroup>
                    <SelectItem value={NO_RULE}>
                      {config && !form.ruleId
                        ? `Sans règle liée (${eventTypeLabels[form.trigger]})`
                        : "Choisir une règle"}
                    </SelectItem>
                    {form.ruleId && !selectedRule && !rules.isPending ? (
                      <SelectItem value={form.ruleId}>Règle indisponible</SelectItem>
                    ) : null}
                    {ruleOptions.map((rule) => (
                      <SelectItem key={rule.id} value={rule.id}>
                        {rule.name} · {eventTypeLabels[rule.trigger]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription role={rules.isError ? "alert" : undefined}>
                {ruleSelectDescription}
              </FieldDescription>
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="nc-priority">Priorité</FieldLabel>
              <Select value={selectedRule?.severity ?? ""} disabled>
                <SelectTrigger id="nc-priority" className="w-full">
                  <SelectValue placeholder="Définie par la règle déclencheur" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectGroup>
                    {SEVERITIES.map((severity) => (
                      <SelectItem key={severity} value={severity}>
                        {severityMeta[severity].label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>La priorité est reprise de la règle sélectionnée.</FieldDescription>
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="nc-vehicles">Véhicules concernés</FieldLabel>
              <Select
                value=""
                onValueChange={(v) => !form.vehicleIds.includes(v) && set("vehicleIds", [...form.vehicleIds, v])}
                disabled={!form.organizationId || Boolean(form.ruleId)}
              >
                <SelectTrigger id="nc-vehicles" className="w-full">
                  <SelectValue placeholder={vehiclePlaceholder} />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-72">
                  <SelectGroup>
                    {(vehicles.data?.data ?? []).map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.registration}
                        {v.label ? ` — ${v.label}` : ""}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {displayedVehicleIds.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {displayedVehicleIds.map((id) => (
                    <Badge key={id} variant="secondary" className="gap-1 font-mono">
                      {vehicles.data?.data.find((v) => v.id === id)?.registration ?? "…"}
                      {form.ruleId ? null : (
                        <button
                          type="button"
                          aria-label="Retirer"
                          onClick={() =>
                            set(
                              "vehicleIds",
                              form.vehicleIds.filter((x) => x !== id),
                            )
                          }
                        >
                          <X className="size-3" />
                        </button>
                      )}
                    </Badge>
                  ))}
                </div>
              ) : null}
              {form.ruleId && vehicleScopeDescription ? (
                <FieldDescription role={ruleDataError || ruleScopeHasNoVehicles ? "alert" : undefined}>
                  {vehicleScopeDescription}
                </FieldDescription>
              ) : null}
            </Field>
          </div>

          <FieldSet>
            <FieldLegend variant="label">Canaux</FieldLegend>
            <div className="flex flex-wrap gap-4">
              {CONFIGURABLE_NOTIFICATION_CHANNELS.map((c) => (
                <Field key={c} orientation="horizontal" className="w-auto">
                  <Checkbox
                    id={`nc-ch-${c}`}
                    checked={displayedChannels.includes(c)}
                    disabled
                  />
                  <FieldLabel htmlFor={`nc-ch-${c}`} className="font-normal">
                    {channelLabels[c]}
                  </FieldLabel>
                </Field>
              ))}
            </div>
            <FieldDescription>
              {form.ruleId
                ? "Les canaux sont repris de la règle sélectionnée."
                : "Choisissez une règle déclencheur pour définir les canaux."}
            </FieldDescription>
          </FieldSet>

          <Field className="gap-1.5">
            <FieldLabel htmlFor="nc-recipient">Destinataires</FieldLabel>
            <div className="flex gap-2">
              <Input
                id="nc-recipient"
                value={draft}
                placeholder="+225 07 00 00 00 00 ou contact@client.ci"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addRecipient();
                  }
                }}
              />
              <Button type="button" variant="outline" size="icon" aria-label="Ajouter" onClick={addRecipient}>
                <Plus />
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {form.recipients.map((r, i) => (
                <Badge key={`${r.value}-${i}`} variant="secondary" className="gap-1">
                  {r.label}
                  <button
                    type="button"
                    aria-label={`Retirer ${r.label}`}
                    onClick={() =>
                      set(
                        "recipients",
                        form.recipients.filter((_, j) => j !== i),
                      )
                    }
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </Field>

          <Field className="gap-1.5">
            <FieldLabel htmlFor="nc-template">Modèle de message</FieldLabel>
            <Select value={form.templateId ?? "none"} onValueChange={(v) => set("templateId", v === "none" ? null : v)}>
              <SelectTrigger id="nc-template" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectItem value="none">Message par défaut</SelectItem>
                  {usableTemplates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name} ({channelLabels[t.channel]})
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <FieldSet>
            <FieldLegend variant="label">Horaires d'envoi</FieldLegend>
            <Field orientation="horizontal">
              <Switch
                id="nc-always"
                checked={form.window.always}
                onCheckedChange={(v) => set("window", { ...form.window, always: v })}
              />
              <FieldLabel htmlFor="nc-always" className="font-normal">
                24 h/24, 7 j/7
              </FieldLabel>
            </Field>
            {form.window.always ? null : (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-1">
                  {weekDayLabels.map((d, i) => {
                    const day = i + 1;
                    const on = form.window.days.includes(day);
                    return (
                      <Button
                        key={d}
                        type="button"
                        size="sm"
                        variant={on ? "default" : "outline"}
                        aria-pressed={on}
                        onClick={() =>
                          set("window", {
                            ...form.window,
                            days: on ? form.window.days.filter((x) => x !== day) : [...form.window.days, day].sort(),
                          })
                        }
                      >
                        {d}
                      </Button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 text-sm">
                  De
                  <Input
                    type="time"
                    className="w-32"
                    value={form.window.from}
                    onChange={(e) => set("window", { ...form.window, from: e.target.value })}
                  />
                  à
                  <Input
                    type="time"
                    className="w-32"
                    value={form.window.to}
                    onChange={(e) => set("window", { ...form.window, to: e.target.value })}
                  />
                </div>
              </div>
            )}
          </FieldSet>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field className="gap-1.5">
              <FieldLabel htmlFor="nc-cooldown">Délai anti-répétition (minutes)</FieldLabel>
              <Input
                id="nc-cooldown"
                type="number"
                min={0}
                value={form.cooldownMinutes}
                onChange={(e) => set("cooldownMinutes", Math.max(0, Number(e.target.value) || 0))}
              />
              <FieldDescription>
                Pas deux envois pour le même véhicule et le même événement dans ce délai.
              </FieldDescription>
            </Field>
            <Field orientation="horizontal" className="self-center">
              <Switch id="nc-active" checked={form.active} onCheckedChange={(v) => set("active", v)} />
              <FieldLabel htmlFor="nc-active" className="font-normal">
                Configuration active
              </FieldLabel>
            </Field>
          </div>
          {form.ruleId ? (
            <FieldDescription>Canaux repris de la règle sélectionnée et non modifiables ici.</FieldDescription>
          ) : null}
        </FieldGroup>

        <DialogFooter>
          <Button variant="outline" disabled={save.isPending} onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button disabled={submitDisabled} onClick={submit}>
            {save.isPending ? <Spinner data-icon="inline-start" /> : null}
            Enregistrer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
