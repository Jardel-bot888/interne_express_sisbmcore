"use client";

import { useMemo, useState } from "react";

import {
  CalendarClock,
  CircleCheck,
  CircleX,
  Download,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Pause,
  Play,
  Search,
} from "lucide-react";
import { toast } from "sonner";

import { MetricCard, metricGridClass } from "@/components/metric-card";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAdminReportDashboard, useReportCatalog, useSetAdminScheduledReportStatus } from "@/hooks/api/use-reports";
import { downloadCsv, formatDate, formatDateTime, formatNumber } from "@/lib/format";
import type { ReportStatus, ScheduledFrequency } from "@/types/report";

const ALL = "all";

const reportStatusMeta: Record<ReportStatus, { label: string; tone: "success" | "info" | "danger" }> = {
  completed: { label: "Terminé", tone: "success" },
  generating: { label: "En cours", tone: "info" },
  failed: { label: "Échoué", tone: "danger" },
};

const frequencyLabels: Record<ScheduledFrequency, string> = {
  daily: "Quotidienne",
  weekly: "Hebdomadaire",
  monthly: "Mensuelle",
};

type ReportTab = "history" | "models" | "schedules" | "catalog";

export function SuperAdminReports() {
  const [activeTab, setActiveTab] = useState<ReportTab>("history");
  const [search, setSearch] = useState("");
  const [organizationId, setOrganizationId] = useState(ALL);
  const [status, setStatus] = useState<ReportStatus | typeof ALL>(ALL);
  const dashboard = useAdminReportDashboard();
  const catalog = useReportCatalog();
  const setScheduleStatus = useSetAdminScheduledReportStatus();

  const history = dashboard.data?.history ?? [];
  const models = dashboard.data?.models ?? [];
  const schedules = dashboard.data?.schedules ?? [];
  const searchTerm = search.trim().toLocaleLowerCase("fr");

  const filteredHistory = useMemo(
    () =>
      history.filter(
        (entry) =>
          (organizationId === ALL || entry.organizationId === organizationId) &&
          (status === ALL || entry.status === status) &&
          (!searchTerm ||
            [entry.reference, entry.name, entry.organizationName, entry.organizationCode, entry.requester]
              .join(" ")
              .toLocaleLowerCase("fr")
              .includes(searchTerm)),
      ),
    [history, organizationId, searchTerm, status],
  );
  const filteredModels = useMemo(
    () =>
      models.filter(
        (model) =>
          (organizationId === ALL || model.organizationId === organizationId) &&
          (!searchTerm ||
            [model.name, model.description, model.organizationName, model.organizationCode]
              .join(" ")
              .toLocaleLowerCase("fr")
              .includes(searchTerm)),
      ),
    [models, organizationId, searchTerm],
  );
  const filteredSchedules = useMemo(
    () =>
      schedules.filter(
        (schedule) =>
          (organizationId === ALL || schedule.organizationId === organizationId) &&
          (!searchTerm ||
            [schedule.name, schedule.organizationName, schedule.organizationCode, ...schedule.recipients]
              .join(" ")
              .toLocaleLowerCase("fr")
              .includes(searchTerm)),
      ),
    [organizationId, schedules, searchTerm],
  );

  const activeSchedules = schedules.filter((schedule) => schedule.status === "active").length;
  const completedReports = history.filter((entry) => entry.status === "completed").length;
  const failedReports = history.filter((entry) => entry.status === "failed").length;

  function exportHistory() {
    downloadCsv(
      `rapports-clients-${new Date().toISOString().slice(0, 10)}.csv`,
      filteredHistory.map((entry) => ({
        reference: entry.reference,
        client: entry.organizationName,
        code_client: entry.organizationCode,
        rapport: entry.name,
        statut: reportStatusMeta[entry.status].label,
        demandeur: entry.requester,
        genere_le: formatDateTime(entry.generatedAt),
        periode_debut: entry.periodStart,
        periode_fin: entry.periodEnd,
        format: entry.format === "pdf" ? "PDF" : "Excel",
      })),
    );
  }

  function toggleSchedule(id: string, nextStatus: "active" | "suspended") {
    setScheduleStatus.mutate(
      { id, status: nextStatus },
      {
        onSuccess: () => toast.success(nextStatus === "active" ? "Programmation réactivée" : "Programmation suspendue"),
        onError: (error) =>
          toast.error("Modification impossible", {
            description: error instanceof Error ? error.message : "Réessayez.",
          }),
      },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Gestion des rapports"
        description="Suivez les rapports, modèles personnalisés et programmations de l’ensemble des clients."
        actions={
          <>
            <Button
              variant="outline"
              onClick={exportHistory}
              disabled={dashboard.isPending || filteredHistory.length === 0}
            >
              <Download data-icon="inline-start" />
              Exporter l’historique
            </Button>
            <Button variant="outline" onClick={() => dashboard.refetch()} disabled={dashboard.isFetching}>
              Actualiser
            </Button>
          </>
        }
      />

      <Alert>
        <FlaskConical />
        <AlertTitle>Module en démonstration</AlertTitle>
        <AlertDescription>
          Les historiques, modèles et programmations proviennent du service local de démonstration. Les fichiers PDF et
          Excel ne sont pas encore stockés ni téléchargeables.
        </AlertDescription>
      </Alert>

      {dashboard.isPending && <LoadingRows rows={4} className={metricGridClass} />}
      {dashboard.isError && <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />}
      {dashboard.isSuccess && (
        <>
          <div className={metricGridClass}>
            <MetricCard
              icon={FileText}
              label="Rapports générés"
              value={formatNumber(history.length)}
              hint="Tous les clients"
            />
            <MetricCard
              icon={CircleCheck}
              label="Rapports terminés"
              value={formatNumber(completedReports)}
              hint="Générations réussies"
            />
            <MetricCard
              icon={CircleX}
              label="Rapports en échec"
              value={formatNumber(failedReports)}
              hint="À surveiller"
            />
            <MetricCard
              icon={CalendarClock}
              label="Programmations actives"
              value={formatNumber(activeSchedules)}
              hint={`${formatNumber(models.length)} modèle${models.length === 1 ? "" : "s"} personnalisé${models.length === 1 ? "" : "s"}`}
            />
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <InputGroup className="lg:max-w-lg">
              <InputGroupInput
                placeholder="Rechercher un rapport, un modèle ou un client…"
                aria-label="Rechercher dans les rapports"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
            <div className="flex flex-wrap gap-2 lg:ml-auto">
              <Select value={organizationId} onValueChange={setOrganizationId}>
                <SelectTrigger className="w-full sm:w-56" aria-label="Filtrer par client">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="end">
                  <SelectGroup>
                    <SelectItem value={ALL}>Tous les clients</SelectItem>
                    {dashboard.data.organizations.map((organization) => (
                      <SelectItem key={organization.id} value={organization.id}>
                        {organization.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {activeTab === "history" ? (
                <Select value={status} onValueChange={(value) => setStatus(value as ReportStatus | typeof ALL)}>
                  <SelectTrigger className="w-full sm:w-40" aria-label="Filtrer par statut">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper" align="end">
                    <SelectGroup>
                      <SelectItem value={ALL}>Tous les statuts</SelectItem>
                      {Object.entries(reportStatusMeta).map(([value, meta]) => (
                        <SelectItem key={value} value={value}>
                          {meta.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              ) : null}
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as ReportTab)}>
            <TabsList className="!h-auto flex-wrap justify-start">
              <TabsTrigger value="history">Historique ({history.length})</TabsTrigger>
              <TabsTrigger value="models">Modèles ({models.length})</TabsTrigger>
              <TabsTrigger value="schedules">Programmations ({schedules.length})</TabsTrigger>
              <TabsTrigger value="catalog">Catalogue ({catalog.data?.length ?? 0})</TabsTrigger>
            </TabsList>

            <TabsContent value="history" className="pt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Historique des rapports</CardTitle>
                  <CardDescription>Rapports générés depuis les espaces clients.</CardDescription>
                </CardHeader>
                <CardContent>
                  {filteredHistory.length === 0 ? (
                    <EmptyState
                      icon={<FileText />}
                      title="Aucun rapport trouvé"
                      description="Les rapports générés par les clients apparaîtront ici."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Rapport</TableHead>
                            <TableHead>Client</TableHead>
                            <TableHead>Généré le</TableHead>
                            <TableHead>Période</TableHead>
                            <TableHead>Format</TableHead>
                            <TableHead>Statut</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredHistory.map((entry) => (
                            <TableRow key={entry.id}>
                              <TableCell>
                                <div className="font-medium">{entry.name}</div>
                                <div className="text-muted-foreground text-xs">{entry.reference}</div>
                              </TableCell>
                              <TableCell>
                                <div className="font-medium">{entry.organizationName}</div>
                                <div className="text-muted-foreground text-xs">{entry.organizationCode}</div>
                              </TableCell>
                              <TableCell>{formatDateTime(entry.generatedAt)}</TableCell>
                              <TableCell className="whitespace-nowrap">
                                {formatDate(entry.periodStart)} – {formatDate(entry.periodEnd)}
                              </TableCell>
                              <TableCell>{entry.format === "pdf" ? "PDF" : "Excel"}</TableCell>
                              <TableCell>
                                <div className="flex flex-col items-start gap-1">
                                  <StatusBadge tone={reportStatusMeta[entry.status].tone}>
                                    {reportStatusMeta[entry.status].label}
                                  </StatusBadge>
                                  {entry.failureReason ? (
                                    <span className="max-w-48 text-destructive text-xs">{entry.failureReason}</span>
                                  ) : null}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="models" className="pt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Modèles personnalisés des clients</CardTitle>
                  <CardDescription>
                    Structure et paramètres des modèles enregistrés dans chaque espace client.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {filteredModels.length === 0 ? (
                    <EmptyState
                      icon={<FileSpreadsheet />}
                      title="Aucun modèle trouvé"
                      description="Les modèles personnalisés des clients apparaîtront ici."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Modèle</TableHead>
                            <TableHead>Client</TableHead>
                            <TableHead>Catégories</TableHead>
                            <TableHead>Format</TableHead>
                            <TableHead>Créé le</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredModels.map((model) => (
                            <TableRow key={model.id}>
                              <TableCell>
                                <div className="font-medium">{model.name}</div>
                                {model.description ? (
                                  <div className="max-w-xs truncate text-muted-foreground text-xs">
                                    {model.description}
                                  </div>
                                ) : null}
                              </TableCell>
                              <TableCell>
                                <div className="font-medium">{model.organizationName}</div>
                                <div className="text-muted-foreground text-xs">{model.organizationCode}</div>
                              </TableCell>
                              <TableCell>{model.categories.join(", ")}</TableCell>
                              <TableCell>{model.format === "excel" ? "Excel" : "PDF"}</TableCell>
                              <TableCell>{formatDate(model.createdAt)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="schedules" className="pt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Programmations des clients</CardTitle>
                  <CardDescription>
                    Surveillez les rapports récurrents et suspendez ou réactivez leur exécution.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {filteredSchedules.length === 0 ? (
                    <EmptyState
                      icon={<CalendarClock />}
                      title="Aucune programmation trouvée"
                      description="Les rapports récurrents des clients apparaîtront ici."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Rapport</TableHead>
                            <TableHead>Client</TableHead>
                            <TableHead>Fréquence</TableHead>
                            <TableHead>Envoi</TableHead>
                            <TableHead>Destinataires</TableHead>
                            <TableHead>Statut</TableHead>
                            <TableHead className="text-right">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredSchedules.map((schedule) => (
                            <TableRow key={schedule.id}>
                              <TableCell>
                                <div className="font-medium">{schedule.name}</div>
                                <div className="text-muted-foreground text-xs">
                                  {schedule.format === "pdf" ? "PDF" : "Excel"}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="font-medium">{schedule.organizationName}</div>
                                <div className="text-muted-foreground text-xs">{schedule.organizationCode}</div>
                              </TableCell>
                              <TableCell>{frequencyLabels[schedule.frequency]}</TableCell>
                              <TableCell>
                                {formatDate(schedule.startDate)} · {schedule.executionTime}
                              </TableCell>
                              <TableCell>{schedule.recipients.length}</TableCell>
                              <TableCell>
                                <StatusBadge tone={schedule.status === "active" ? "success" : "neutral"}>
                                  {schedule.status === "active" ? "Active" : "Suspendue"}
                                </StatusBadge>
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={setScheduleStatus.isPending}
                                  onClick={() =>
                                    toggleSchedule(schedule.id, schedule.status === "active" ? "suspended" : "active")
                                  }
                                >
                                  {schedule.status === "active" ? (
                                    <>
                                      <Pause data-icon="inline-start" />
                                      Suspendre
                                    </>
                                  ) : (
                                    <>
                                      <Play data-icon="inline-start" />
                                      Réactiver
                                    </>
                                  )}
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="catalog" className="pt-4">
              {catalog.isPending && <LoadingRows rows={4} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" />}
              {catalog.isError && <ErrorState error={catalog.error} onRetry={() => catalog.refetch()} />}
              {catalog.isSuccess && catalog.data.length === 0 && (
                <EmptyState title="Catalogue indisponible" description="Aucun type de rapport n’est configuré." />
              )}
              {catalog.isSuccess && catalog.data.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {catalog.data.map((report) => (
                    <Card key={report.id}>
                      <CardHeader>
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="text-base">{report.name}</CardTitle>
                          <StatusBadge tone="neutral" dot={false}>
                            {report.category}
                          </StatusBadge>
                        </div>
                        <CardDescription>{report.description}</CardDescription>
                      </CardHeader>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
