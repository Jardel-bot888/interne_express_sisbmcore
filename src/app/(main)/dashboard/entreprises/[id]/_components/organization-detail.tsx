"use client";

import { useState } from "react";

import Link from "next/link";

import { ArrowLeft, LayoutDashboard, Pencil, RefreshCw } from "lucide-react";

import { DetailList } from "@/components/detail-list";
import { ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useOrganization } from "@/hooks/api/use-organizations";
import { formatDateTime, formatNumber } from "@/lib/format";

import { AuditLogPanel } from "../../../_components/audit/audit-log-panel";
import { OrganizationFormDialog } from "../../_components/organization-form-dialog";
import { OrganizationRowActions } from "../../_components/organization-row-actions";
import { ClientProfileCard } from "./client-profile-card";
import { OrganizationBillingCard, OrganizationClientOffersCard } from "./organization-billing-cards";
import { OrganizationRolesCard } from "./organization-roles-card";
import { OrganizationSubscriptionsCard } from "./organization-subscriptions-card";
import { OrganizationTeamsCard } from "./organization-teams-card";
import { OrganizationUsersCard } from "./organization-users-card";
import { OrganizationVehiclesCard } from "./organization-vehicles-card";

/**
 * Fiche client (§III.1 et §III.3) : identité commerciale, souscriptions, véhicules, facturation,
 * comptes et offres attribuées, rôles, journal ; accès direct aux rubriques de son espace.
 */
export function OrganizationDetail({ id }: { id: string }) {
  const organization = useOrganization(id);
  const [editOpen, setEditOpen] = useState(false);

  if (organization.isPending) return <LoadingRows rows={8} />;
  if (organization.isError) {
    return (
      <ErrorState error={organization.error} onRetry={() => organization.refetch()} title="Organisation indisponible" />
    );
  }

  const data = organization.data;
  const maxVehicles = data.settings?.maxVehicles;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/dashboard/entreprises" prefetch={false}>
            <ArrowLeft data-icon="inline-start" />
            Gestion des clients
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="font-medium text-2xl leading-none tracking-tight sm:text-3xl">{data.name}</h1>
          <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-sm">
            <span className="font-mono text-xs">{data.code}</span>
            {data.isActive ? (
              <StatusBadge tone="success">Active</StatusBadge>
            ) : (
              <StatusBadge tone="orange">Désactivée</StatusBadge>
            )}
            <span>
              {data.countryCode ?? "—"} · {data.timezone}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" asChild>
            <Link href={`/dashboard/entreprises/${data.id}/espace-client`} prefetch={false}>
              <LayoutDashboard data-icon="inline-start" />
              Espace client
            </Link>
          </Button>
          <Button size="sm" variant="outline" onClick={() => organization.refetch()} disabled={organization.isFetching}>
            <RefreshCw className={organization.isFetching ? "animate-spin" : undefined} />
            <span className="sr-only">Actualiser</span>
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil data-icon="inline-start" />
            Modifier
          </Button>
          <OrganizationRowActions organization={data} showView={false} />
        </div>
      </div>

      <ClientProfileCard
        organization={data}
        title="Informations"
        description="Identité, coordonnées et suivi commercial du client."
      />

      <OrganizationTeamsCard organizationId={data.id} organizationName={data.name} />

      <Card>
        <CardHeader className="border-b">
          <CardTitle>Organisation</CardTitle>
          <CardDescription>Coordonnées, accès et paramètres régionaux enregistrés pour ce client.</CardDescription>
        </CardHeader>
        <CardContent>
          <DetailList
            items={[
              { label: "Raison sociale", value: data.name },
              { label: "Code client", value: data.code, mono: true },
              { label: "E-mail de contact", value: data.contactEmail ?? "—" },
              { label: "Téléphone", value: data.contactPhone ?? "—" },
              { label: "Pays", value: data.countryCode ?? "—" },
              { label: "Fuseau horaire", value: data.timezone },
              { label: "Plafond de véhicules", value: typeof maxVehicles === "number" ? maxVehicles : "—" },
              { label: "Comptes rattachés", value: formatNumber(data.stats.users) },
              { label: "Véhicules rattachés", value: formatNumber(data.stats.vehicles) },
              { label: "Créée le", value: formatDateTime(data.createdAt) },
              { label: "Modifiée le", value: formatDateTime(data.updatedAt) },
            ]}
          />
        </CardContent>
      </Card>

      <OrganizationVehiclesCard organizationId={data.id} />

      <Card>
        <CardHeader className="border-b">
          <CardTitle>Informations complémentaires</CardTitle>
          <CardDescription>
            Souscriptions, facturation, comptes, offres attribuées, rôles et journal du client.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="subscriptions">
            <TabsList className="!h-auto flex-wrap justify-start">
              <TabsTrigger value="subscriptions">Souscriptions</TabsTrigger>
              <TabsTrigger value="billing">Facturation</TabsTrigger>
              <TabsTrigger value="users">Comptes</TabsTrigger>
              <TabsTrigger value="offers">Offres attribuées</TabsTrigger>
              <TabsTrigger value="roles">Rôles</TabsTrigger>
              <TabsTrigger value="audit">Journal</TabsTrigger>
            </TabsList>

            <TabsContent value="subscriptions" className="pt-4">
              <OrganizationSubscriptionsCard organizationId={data.id} />
            </TabsContent>
            <TabsContent value="billing" className="pt-4">
              <OrganizationBillingCard organizationId={data.id} />
            </TabsContent>
            <TabsContent value="users" className="pt-4">
              <OrganizationUsersCard organizationId={data.id} organizationName={data.name} />
            </TabsContent>
            <TabsContent value="offers" className="pt-4">
              <OrganizationClientOffersCard organizationId={data.id} />
            </TabsContent>
            <TabsContent value="roles" className="pt-4">
              <OrganizationRolesCard organizationId={data.id} />
            </TabsContent>
            <TabsContent value="audit" className="pt-4">
              <AuditLogPanel
                source={{ scope: "organization", organizationId: data.id }}
                title="Journal de l'organisation"
                description="Actes tracés pour cette organisation, tous périmètres confondus."
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <OrganizationFormDialog organization={data} open={editOpen} onOpenChange={setEditOpen} />
    </div>
  );
}
