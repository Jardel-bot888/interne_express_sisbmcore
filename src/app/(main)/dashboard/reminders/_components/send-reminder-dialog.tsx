"use client";

import { useEffect, useState } from "react";

import { Plus, X } from "lucide-react";
import { toast } from "sonner";

import { formatMoney } from "@/app/(main)/dashboard/_components/subscriptions/subscription-utils";
import { StatusBadge } from "@/components/status-badge";
import { reminderChannelLabels, reminderLevelMeta } from "@/components/status-labels";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useBillingContactEmail, useBillingContactPhone, useSendReminders } from "@/hooks/api/use-billing";
import { getErrorMessage } from "@/lib/axios";
import { type Invoice, REMINDER_CHANNELS, type ReminderChannel } from "@/types/billing";

/** Envoi d'une relance sur une ou plusieurs factures : chaque facture passe au niveau suivant. */
export function SendReminderDialog({
  invoices,
  onOpenChange,
  onSent,
}: {
  /** Liste vide = fermé. */
  invoices: Invoice[];
  onOpenChange: (open: boolean) => void;
  onSent?: () => void;
}) {
  const open = invoices.length > 0;
  const organizationId = invoices.length === 1 ? invoices[0].organizationId : undefined;
  const emailContact = useBillingContactEmail(organizationId);
  const phoneContact = useBillingContactPhone(organizationId);
  const [channels, setChannels] = useState<ReminderChannel[]>(["email"]);
  const [message, setMessage] = useState("");
  const [emailRecipients, setEmailRecipients] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState("");
  const [emailError, setEmailError] = useState("");
  const [smsTo, setSmsTo] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [smsTouched, setSmsTouched] = useState(false);
  const send = useSendReminders();

  useEffect(() => {
    if (open) {
      setChannels(["email"]);
      setMessage("");
      setEmailRecipients([]);
      setEmailInput("");
      setEmailError("");
      setSmsTo("");
      setEmailTouched(false);
      setSmsTouched(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || invoices.length !== 1) return;
    if (!emailTouched && emailContact.data) setEmailRecipients([emailContact.data]);
    if (!smsTouched && phoneContact.data) setSmsTo(phoneContact.data);
  }, [emailContact.data, emailTouched, invoices.length, open, phoneContact.data, smsTouched]);

  const total = invoices.reduce((sum, i) => sum + i.balance, 0);
  const currency = invoices[0]?.currency ?? "XOF";

  function toggle(channel: ReminderChannel, checked: boolean) {
    setChannels((prev) => (checked ? [...new Set([...prev, channel])] : prev.filter((c) => c !== channel)));
  }

  function parsePendingEmails(value: string) {
    return value
      .split(/[;,\s]+/)
      .map((recipient) => recipient.trim())
      .filter(Boolean);
  }

  function addEmails() {
    const pending = parsePendingEmails(emailInput);
    if (pending.length === 0) return;
    const invalid = pending.filter((recipient) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient));
    if (invalid.length > 0) {
      setEmailError(
        `Adresse${invalid.length > 1 ? "s" : ""} invalide${invalid.length > 1 ? "s" : ""} : ${invalid.join(", ")}`,
      );
      return;
    }
    setEmailRecipients((current) => [...new Set([...current, ...pending])]);
    setEmailTouched(true);
    setEmailInput("");
    setEmailError("");
  }

  const smsInvalid =
    channels.includes("sms") &&
    Boolean(smsTo.trim()) &&
    (!/^\+?[\d\s().-]{6,20}$/.test(smsTo.trim()) || (smsTo.match(/\d/g)?.length ?? 0) < 6);

  function submit() {
    const pendingEmails = parsePendingEmails(emailInput);
    const allEmailRecipients = [...new Set([...emailRecipients, ...pendingEmails])];
    const invalidEmail =
      channels.includes("email") &&
      (allEmailRecipients.length === 0
        ? false
        : allEmailRecipients.some((recipient) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)));
    if (invalidEmail || smsInvalid) {
      toast.error(invalidEmail ? "Adresse e-mail invalide" : "Numéro de téléphone invalide");
      if (invalidEmail) setEmailError("Ajoutez uniquement des adresses e-mail valides.");
      return;
    }
    send.mutate(
      {
        invoiceIds: invoices.map((i) => i.id),
        channels,
        emailTo: channels.includes("email") ? allEmailRecipients : undefined,
        smsTo: channels.includes("sms") ? smsTo.trim() || undefined : undefined,
        message,
      },
      {
        onSuccess: (sent) => {
          toast.success(`${sent.length} relance${sent.length > 1 ? "s" : ""} envoyée${sent.length > 1 ? "s" : ""}`, {
            description: `${invoices.length} facture${invoices.length > 1 ? "s" : ""} · ${channels
              .map((c) => reminderChannelLabels[c])
              .join(" + ")}`,
          });
          onSent?.();
          onOpenChange(false);
        },
        onError: (error) => toast.error("Envoi impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !send.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Relancer {invoices.length > 1 ? `${invoices.length} factures` : invoices[0]?.number}
          </DialogTitle>
          <DialogDescription>
            Reste à payer total : {formatMoney(total, currency)}. Chaque facture passe au niveau de relance suivant.
          </DialogDescription>
        </DialogHeader>

        <FieldGroup className="gap-4">
          <ul className="flex max-h-48 flex-col divide-y overflow-y-auto rounded-lg border text-sm">
            {invoices.map((i) => {
              const next = reminderLevelMeta(Math.min(3, i.reminderLevel + 1));
              return (
                <li key={i.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{i.organization.name}</span>
                    <span className="text-muted-foreground text-xs">
                      {i.number} · {formatMoney(i.balance, i.currency)} · {i.daysOverdue} j de retard
                    </span>
                  </div>
                  <StatusBadge tone={next.tone}>{next.label}</StatusBadge>
                </li>
              );
            })}
          </ul>

          <FieldSet>
            <FieldLegend variant="label">Canaux d'envoi</FieldLegend>
            <div className="flex flex-wrap gap-4">
              {REMINDER_CHANNELS.map((c) => (
                <Field key={c} orientation="horizontal" className="w-auto">
                  <Checkbox
                    id={`reminder-channel-${c}`}
                    checked={channels.includes(c)}
                    onCheckedChange={(v) => toggle(c, v === true)}
                  />
                  <FieldLabel htmlFor={`reminder-channel-${c}`} className="font-normal">
                    {reminderChannelLabels[c]}
                  </FieldLabel>
                </Field>
              ))}
            </div>
            {channels.length === 0 ? <FieldDescription>Choisissez au moins un canal.</FieldDescription> : null}
          </FieldSet>

          {channels.includes("email") ? (
            <Field className="gap-1.5" data-invalid={Boolean(emailError)}>
              <FieldLabel htmlFor="reminder-email-to">Adresses e-mail de relance</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="reminder-email-to"
                  type="text"
                  inputMode="email"
                  autoComplete="email"
                  value={emailInput}
                  onChange={(event) => {
                    setEmailInput(event.target.value);
                    setEmailTouched(true);
                    setEmailError("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === "," || event.key === ";") {
                      event.preventDefault();
                      addEmails();
                    }
                  }}
                  placeholder="comptabilite@client.ci"
                  aria-invalid={Boolean(emailError)}
                />
                <Button type="button" variant="outline" onClick={addEmails} aria-label="Ajouter l’adresse e-mail">
                  <Plus data-icon="inline-start" />
                  Ajouter
                </Button>
              </div>
              {emailRecipients.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {emailRecipients.map((recipient) => (
                    <Badge key={recipient} variant="secondary" className="gap-1.5">
                      {recipient}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Retirer ${recipient}`}
                        onClick={() => {
                          setEmailTouched(true);
                          setEmailRecipients((current) => current.filter((value) => value !== recipient));
                        }}
                      >
                        <X />
                      </Button>
                    </Badge>
                  ))}
                </div>
              ) : null}
              {emailError ? <FieldError>{emailError}</FieldError> : null}
              <FieldDescription>
                {emailContact.data
                  ? "Le contact du client est ajouté par défaut. Ajoutez d’autres adresses ou retirez celles qui ne doivent pas recevoir la relance."
                  : "Ajoutez une ou plusieurs adresses. Laissez vide pour utiliser l’e-mail de contact de chaque client."}{" "}
                Vous pouvez les saisir une par une ou les séparer par une virgule ou un point-virgule.
              </FieldDescription>
            </Field>
          ) : null}

          {channels.includes("sms") ? (
            <Field className="gap-1.5" data-invalid={smsInvalid}>
              <FieldLabel htmlFor="reminder-sms-to">Numéro de téléphone de relance</FieldLabel>
              <Input
                id="reminder-sms-to"
                type="tel"
                autoComplete="tel"
                value={smsTo}
                onChange={(event) => {
                  setSmsTo(event.target.value);
                  setSmsTouched(true);
                }}
                placeholder="+225 07 00 00 00 00"
                aria-invalid={smsInvalid}
              />
              {smsInvalid ? <FieldError>Renseignez un numéro de téléphone valide.</FieldError> : null}
              <FieldDescription>
                {phoneContact.data
                  ? "Prérempli avec le téléphone de contact du client. Modifiez-le pour utiliser un autre numéro."
                  : "Laissez vide pour utiliser le téléphone de contact de chaque client."}
              </FieldDescription>
            </Field>
          ) : null}

          <Field className="gap-1.5">
            <FieldLabel htmlFor="reminder-message">Message personnalisé</FieldLabel>
            <Textarea
              id="reminder-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Laisser vide pour utiliser le modèle du niveau de relance (montant et échéance renseignés automatiquement)."
              rows={3}
            />
          </Field>
        </FieldGroup>

        <DialogFooter>
          <Button variant="outline" disabled={send.isPending} onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button disabled={send.isPending || channels.length === 0} onClick={submit}>
            {send.isPending ? <Spinner data-icon="inline-start" /> : null}
            Envoyer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
