"use client";

import { useEffect, useState } from "react";

import { Plus, X } from "lucide-react";
import { toast } from "sonner";

import { formatMoney } from "@/app/(main)/dashboard/_components/subscriptions/subscription-utils";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useBillingContactEmail, useCancelInvoice, useEmailInvoice, useIssueInvoice } from "@/hooks/api/use-billing";
import { getErrorMessage } from "@/lib/axios";
import type { Invoice } from "@/types/billing";

/** Les dialogues reçoivent `invoice = null` quand ils sont fermés. */
type DialogProps = { invoice: Invoice | null; onOpenChange: (open: boolean) => void };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function IssueInvoiceDialog({ invoice, onOpenChange }: DialogProps) {
  const issue = useIssueInvoice();
  if (!invoice) return null;
  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title="Émettre la facture ?"
      description={`Un numéro définitif est attribué et la facture de ${formatMoney(invoice.amountTTC, invoice.currency)} TTC (${invoice.organization.name}, ${invoice.periodLabel}) ne pourra plus être modifiée. Toute correction nécessitera son annulation et la création d'une nouvelle facture.`}
      confirmLabel="Émettre"
      loading={issue.isPending}
      onConfirm={() =>
        issue.mutate(invoice.id, {
          onSuccess: (inv) => {
            toast.success("Facture émise", { description: inv.number ?? undefined });
            onOpenChange(false);
          },
          onError: (error) => toast.error("Émission impossible", { description: getErrorMessage(error) }),
        })
      }
    />
  );
}

/** Annulation selon les règles comptables : abandon d'un brouillon ou annulation d'une facture émise. */
export function CancelInvoiceDialog({ invoice, onOpenChange }: DialogProps) {
  const [reason, setReason] = useState("");
  const cancel = useCancelInvoice();

  useEffect(() => {
    if (invoice) setReason("");
  }, [invoice]);

  if (!invoice) return null;
  const draft = invoice.status === "draft";
  const blocked = !draft && invoice.paidAmount > 0;
  let description: string;
  if (draft) description = "Le brouillon est abandonné ; il reste consultable dans la liste, au statut « Annulée ».";
  else if (blocked) {
    description = `Des paiements (${formatMoney(invoice.paidAmount, invoice.currency)}) sont imputés sur cette facture. Annulez d'abord ces paiements avant d'annuler la facture.`;
  } else {
    description = `La facture ${invoice.number} sera annulée et conservée dans son historique. Son numéro ne sera jamais réutilisé.`;
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={draft ? "Abandonner le brouillon ?" : `Annuler la facture ${invoice.number} ?`}
      description={description}
      confirmLabel={draft ? "Abandonner" : "Annuler la facture"}
      destructive
      loading={cancel.isPending}
      onConfirm={() => {
        if (blocked) {
          onOpenChange(false);
          return;
        }
        if (reason.trim().length < 5) {
          toast.error("Motif obligatoire", { description: "5 caractères minimum." });
          return;
        }
        cancel.mutate(
          { id: invoice.id, reason: reason.trim() },
          {
            onSuccess: () => {
              toast.success(draft ? "Brouillon abandonné" : "Facture annulée");
              onOpenChange(false);
            },
            onError: (error) => toast.error("Annulation impossible", { description: getErrorMessage(error) }),
          },
        );
      }}
    >
      {blocked ? null : (
        <Field className="gap-1.5">
          <FieldLabel htmlFor="cancel-invoice-reason">Motif</FieldLabel>
          <Textarea
            id="cancel-invoice-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ex. : facture émise sur la mauvaise souscription…"
          />
          <FieldDescription>Enregistré dans l'historique de la facture.</FieldDescription>
        </Field>
      )}
    </ConfirmDialog>
  );
}

/** Envoi par e-mail (passerelle e-mail simulée). */
export function EmailInvoiceDialog({ invoice, onOpenChange }: DialogProps) {
  const [recipients, setRecipients] = useState<string[]>([]);
  const [recipientInput, setRecipientInput] = useState("");
  const [recipientError, setRecipientError] = useState("");
  const [recipientsTouched, setRecipientsTouched] = useState(false);
  const send = useEmailInvoice();
  const contact = useBillingContactEmail(invoice?.organizationId);

  useEffect(() => {
    if (!invoice) {
      setRecipientsTouched(false);
      return;
    }
    if (!recipientsTouched) {
      setRecipients(invoice.emailedTo ?? (contact.data ? [contact.data] : []));
      setRecipientInput("");
      setRecipientError("");
    }
  }, [invoice, contact.data, recipientsTouched]);

  if (!invoice) return null;
  const invoiceId = invoice.id;

  function parsePendingRecipients(value: string) {
    return value
      .split(/[;,\s]+/)
      .map((recipient) => recipient.trim())
      .filter(Boolean);
  }

  function addRecipients() {
    const pending = parsePendingRecipients(recipientInput);
    if (pending.length === 0) return;
    const invalid = pending.filter((recipient) => !EMAIL_PATTERN.test(recipient));
    if (invalid.length > 0) {
      setRecipientError(
        `Adresse${invalid.length > 1 ? "s" : ""} invalide${invalid.length > 1 ? "s" : ""} : ${invalid.join(", ")}`,
      );
      return;
    }
    setRecipients((current) => [...new Set([...current, ...pending])]);
    setRecipientsTouched(true);
    setRecipientInput("");
    setRecipientError("");
  }

  function submit() {
    const pending = parsePendingRecipients(recipientInput);
    const allRecipients = [...new Set([...recipients, ...pending])];
    if (allRecipients.length === 0 || allRecipients.some((recipient) => !EMAIL_PATTERN.test(recipient))) {
      setRecipientError("Ajoutez au moins une adresse e-mail valide.");
      return;
    }
    send.mutate(
      { id: invoiceId, recipients: allRecipients },
      {
        onSuccess: () => {
          toast.success("Facture envoyée", { description: allRecipients.join(", ") });
          onOpenChange(false);
        },
        onError: (error) => toast.error("Envoi impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={`Envoyer ${invoice.number} par e-mail`}
      description="La facture est envoyée en PDF aux destinataires. L'envoi est tracé dans l'historique."
      confirmLabel="Envoyer"
      loading={send.isPending}
      onConfirm={submit}
    >
      <FieldGroup className="gap-3">
        <Field className="gap-1.5" data-invalid={Boolean(recipientError)}>
          <FieldLabel htmlFor="invoice-email-to">Destinataires</FieldLabel>
          <div className="flex gap-2">
            <Input
              id="invoice-email-to"
              type="text"
              inputMode="email"
              autoComplete="email"
              value={recipientInput}
              onChange={(e) => {
                setRecipientInput(e.target.value);
                setRecipientError("");
                setRecipientsTouched(true);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === "," || event.key === ";") {
                  event.preventDefault();
                  addRecipients();
                }
              }}
              onBlur={addRecipients}
              placeholder="comptabilite@client.ci"
              aria-invalid={Boolean(recipientError)}
            />
            <Button type="button" variant="outline" onClick={addRecipients} aria-label="Ajouter le destinataire">
              <Plus data-icon="inline-start" />
              Ajouter
            </Button>
          </div>
          {recipients.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {recipients.map((recipient) => (
                <Badge key={recipient} variant="secondary" className="gap-1.5">
                  {recipient}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Retirer ${recipient}`}
                    onClick={() => {
                      setRecipientsTouched(true);
                      setRecipients((current) => current.filter((value) => value !== recipient));
                    }}
                  >
                    <X />
                  </Button>
                </Badge>
              ))}
            </div>
          ) : null}
          {recipientError ? <FieldError>{recipientError}</FieldError> : null}
          <FieldDescription>
            Saisissez une adresse puis appuyez sur Entrée ou Ajouter. Vous pouvez en ajouter plusieurs, séparées par une
            virgule ou un point-virgule.
            {contact.data ? " L'e-mail de contact du client est prérempli." : " Aucun e-mail de contact sur le client."}
          </FieldDescription>
        </Field>
      </FieldGroup>
    </ConfirmDialog>
  );
}
