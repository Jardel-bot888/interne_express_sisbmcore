"use client";

import { useState } from "react";

import {
  CalendarClock,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Gauge,
  MapPinned,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { MetricCard, metricGridClass } from "@/components/metric-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useVehicleGroups } from "@/hooks/api/use-groups";
import {
  useCustomReportModels,
  useGenerateReport,
  useRemoveCustomReportModel,
  useRemoveScheduledReport,
  useReportCatalog,
  useReportHistory,
  useSaveCustomReportModel,
  useSaveScheduledReport,
  useScheduledReports,
  useSetScheduledReportStatus,
} from "@/hooks/api/use-reports";
import { useVehicles } from "@/hooks/api/use-vehicles";
import { formatDateTime } from "@/lib/format";
import type { Group } from "@/types/group";
import type {
  CustomReportModel,
  GenerateReportPayload,
  ReportFormat,
  ReportHistoryEntry,
  ReportStandard,
  ScheduledFrequency,
} from "@/types/report";
import type { Vehicle } from "@/types/vehicle";

function localDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

const CATEGORY_DATA = [
  "Véhicules",
  "Géolocalisation",
  "Trajets",
  "Arrêts",
  "Kilométrage",
  "Horaires",
  "Vitesse",
  "Conducteurs",
  "Incidents",
  "Alertes",
  "Zones",
];

const ALL_VEHICLES = "all";
const NO_VEHICLES = "__no_vehicles__";
const NO_FLEETS = "__no_fleets__";

type PreviewRow = { category: string; example: string };
type ReportPreview = {
  source: "standard" | "custom";
  payload: GenerateReportPayload;
  name: string;
  vehicleLabel: string;
  startDate: string;
  endDate: string;
  format: ReportFormat;
  rows: PreviewRow[];
};

const DEMO_EXAMPLES: Record<string, string> = {
  Véhicules: "AB 1234 CI · Toyota Corolla · actif",
  Géolocalisation: "5.3364, -4.0267 · Plateau, Abidjan",
  Trajets: "Plateau → Cocody · 12,4 km · 34 min",
  Arrêts: "Cocody · 18 min · 10:42–11:00",
  Kilométrage: "Distance parcourue : 42,8 km",
  Horaires: "Démarrage : 08:04 · arrêt : 17:12",
  Vitesse: "Vitesse maximale : 78 km/h · limite : 60 km/h",
  Conducteurs: "Conducteur fictif · activité conforme",
  Incidents: "Excès de vitesse · gravité moyenne · résolu",
  Alertes: "Alerte de vitesse · 09:18 · traitée",
  Zones: "Entrée dans la zone « Centre-ville » · 09:05",
  "Arrêts et stationnements": "Cocody · 18 min · 10:42–11:00",
  "Kilométrage et utilisation": "Distance parcourue : 42,8 km",
  "Horaires de travail": "Démarrage : 08:04 · arrêt : 17:12",
  "Excès de vitesse": "Vitesse maximale : 78 km/h · limite : 60 km/h",
  "Incidents et alertes": "Excès de vitesse · gravité moyenne · résolu",
};

function getVehicleScope(value: string) {
  if (value.startsWith("fleet:")) {
    return { vehicleId: null, vehicleGroupId: value.slice("fleet:".length) };
  }
  if (value.startsWith("vehicle:")) {
    return { vehicleId: value.slice("vehicle:".length), vehicleGroupId: null };
  }
  return { vehicleId: null, vehicleGroupId: null };
}

function getVehicleScopeValue(vehicleId: string | null, vehicleGroupId: string | null) {
  if (vehicleGroupId) return `fleet:${vehicleGroupId}`;
  if (vehicleId) return `vehicle:${vehicleId}`;
  return ALL_VEHICLES;
}

function getVehicleScopeLabel(value: string, vehicles: Vehicle[], fleets: Group[]) {
  if (value.startsWith("fleet:")) {
    return fleets.find((fleet) => fleet.id === value.slice("fleet:".length))?.name ?? "Flotte sélectionnée";
  }
  if (value.startsWith("vehicle:")) {
    return (
      vehicles.find((vehicle) => vehicle.id === value.slice("vehicle:".length))?.registration ??
      "Véhicule sélectionné"
    );
  }
  return "Tous les véhicules";
}

function VehicleScopeSelect({
  id,
  value,
  onValueChange,
  vehicles,
  fleets,
  vehiclesLoading,
  fleetsLoading,
}: {
  id: string;
  value: string;
  onValueChange: (value: string) => void;
  vehicles: Vehicle[];
  fleets: Group[];
  vehiclesLoading: boolean;
  fleetsLoading: boolean;
}) {
  const fleetOptions = fleets.map((fleet) => (
    <SelectItem key={fleet.id} value={`fleet:${fleet.id}`}>
      {fleet.name}
    </SelectItem>
  ));
  const vehicleOptions = vehicles.map((vehicle) => (
    <SelectItem key={vehicle.id} value={`vehicle:${vehicle.id}`}>
      {vehicle.registration}
    </SelectItem>
  ));

  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-72">
        <SelectGroup>
          <SelectLabel>Périmètre</SelectLabel>
          <SelectItem value={ALL_VEHICLES}>Tous les véhicules</SelectItem>
        </SelectGroup>
        <SelectGroup>
          <SelectLabel>Flottes</SelectLabel>
          {fleetsLoading && <SelectItem value={NO_FLEETS} disabled>Chargement des flottes…</SelectItem>}
          {!fleetsLoading && fleetOptions.length === 0 && (
            <SelectItem value={NO_FLEETS} disabled>Aucune flotte disponible</SelectItem>
          )}
          {!fleetsLoading && fleetOptions}
        </SelectGroup>
        <SelectGroup>
          <SelectLabel>Véhicules</SelectLabel>
          {vehiclesLoading && <SelectItem value={NO_VEHICLES} disabled>Chargement des véhicules…</SelectItem>}
          {!vehiclesLoading && vehicleOptions.length === 0 && (
            <SelectItem value={NO_VEHICLES} disabled>Aucun véhicule disponible</SelectItem>
          )}
          {!vehiclesLoading && vehicleOptions}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

function ReportPreviewCard({
  preview,
  isGenerating,
  onGenerate,
}: {
  preview: ReportPreview;
  isGenerating: boolean;
  onGenerate: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Aperçu : {preview.name}</CardTitle>
          <Badge variant="outline">Exemple fictif</Badge>
        </div>
        <CardDescription>
          Période : {preview.startDate} → {preview.endDate} · Périmètre : {preview.vehicleLabel} · Format :{" "}
          {preview.format === "pdf" ? "PDF" : "Excel"}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-muted-foreground text-sm">
          Ces lignes illustrent la présentation uniquement; elles ne proviennent pas de données réelles.
        </p>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Catégorie</TableHead>
                <TableHead>Exemple de donnée</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {preview.rows.map((row) => (
                <TableRow key={row.category}>
                  <TableCell className="font-medium">{row.category}</TableCell>
                  <TableCell>{row.example}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div>
          <Button onClick={onGenerate} disabled={isGenerating}>
            {preview.format === "pdf" ? <FileText data-icon="inline-start" /> : <FileSpreadsheet data-icon="inline-start" />}
            Générer ce rapport
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function ClientReports({ organizationId }: { organizationId: string }) {
  const catalog = useReportCatalog();
  const history = useReportHistory(organizationId);
  const vehicles = useVehicles({ organizationId, perPage: 100 });
  const fleets = useVehicleGroups({ organizationId, perPage: 100 });
  const models = useCustomReportModels(organizationId);
  const schedules = useScheduledReports(organizationId);
  const generate = useGenerateReport();
  const saveModel = useSaveCustomReportModel(organizationId);
  const removeModel = useRemoveCustomReportModel(organizationId);
  const saveSchedule = useSaveScheduledReport(organizationId);
  const setScheduleStatus = useSetScheduledReportStatus(organizationId);
  const removeSchedule = useRemoveScheduledReport(organizationId);

  const [selectedReport, setSelectedReport] = useState<ReportStandard | null>(null);
  const [vehicleScope, setVehicleScope] = useState(ALL_VEHICLES);
  const [startDate, setStartDate] = useState(localDate(-30));
  const [endDate, setEndDate] = useState(localDate());
  const [format, setFormat] = useState<ReportFormat>("pdf");
  const [preview, setPreview] = useState<ReportPreview | null>(null);

  const [modelName, setModelName] = useState("");
  const [modelDescription, setModelDescription] = useState("");
  const [modelCategories, setModelCategories] = useState<string[]>(["Véhicules"]);
  const [modelVehicleScope, setModelVehicleScope] = useState(ALL_VEHICLES);
  const [modelStartDate, setModelStartDate] = useState(localDate(-30));
  const [modelEndDate, setModelEndDate] = useState(localDate());
  const [modelFormat, setModelFormat] = useState<ReportFormat>("pdf");
  const [scheduleReport, setScheduleReport] = useState<ReportStandard>("geolocation");
  const [frequency, setFrequency] = useState<ScheduledFrequency>("weekly");
  const [executionTime, setExecutionTime] = useState("08:00");
  const [recipients, setRecipients] = useState("");

  const rows = history.data ?? [];

  function handleGeneratedReport(entry: ReportHistoryEntry) {
    toast.success("Rapport généré", { description: entry.reference });
  }

  function previewStandardReport() {
    if (!selectedReport) return;
    const report = catalog.data?.find((item) => item.id === selectedReport);
    if (!report || endDate < startDate) return;
    setPreview({
      source: "standard",
      payload: {
        organizationId,
        reportId: selectedReport,
        ...getVehicleScope(vehicleScope),
        startDate,
        endDate,
        format,
      },
      name: report.name,
      vehicleLabel: getVehicleScopeLabel(vehicleScope, vehicles.data?.data ?? [], fleets.data?.data ?? []),
      startDate,
      endDate,
      format,
      rows: [{ category: report.name, example: DEMO_EXAMPLES[report.name] ?? "Donnée de démonstration" }],
    });
  }

  function saveCustomModel() {
    saveModel.mutate(
      {
        name: modelName,
        description: modelDescription,
        categories: modelCategories,
        ...getVehicleScope(modelVehicleScope),
        startDate: modelStartDate,
        endDate: modelEndDate,
        format: modelFormat,
      },
      {
        onSuccess: () => {
          setModelName("");
          setModelDescription("");
          toast.success("Modèle enregistré");
        },
        onError: (error) => toast.error("Enregistrement impossible", { description: String(error) }),
      },
    );
  }

  function previewCustomModel(model: CustomReportModel) {
    const scopeValue = getVehicleScopeValue(model.vehicleId, model.vehicleGroupId);
    const modelFormat = model.format ?? "pdf";
    setPreview({
      source: "custom",
      payload: { organizationId, modelId: model.id },
      name: model.name,
      vehicleLabel: getVehicleScopeLabel(scopeValue, vehicles.data?.data ?? [], fleets.data?.data ?? []),
      startDate: model.startDate,
      endDate: model.endDate,
      format: modelFormat,
      rows: model.categories.map((category) => ({
        category,
        example: DEMO_EXAMPLES[category] ?? "Donnée de démonstration",
      })),
    });
  }

  function generatePreview() {
    if (!preview) return;
    generate.mutate(
      preview.payload,
      {
        onSuccess: handleGeneratedReport,
        onError: (error) =>
          toast.error("Génération impossible", {
            description: error instanceof Error ? error.message : "Réessayez.",
          }),
      },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Alert>
        <FileText />
        <AlertTitle>Module en démonstration</AlertTitle>
        <AlertDescription>
          Les écrans et modèles sont opérationnels dans cette interface; les fichiers définitifs PDF/Excel seront produits
          par les futurs services de données et d’export.
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="catalog">
        <TabsList className="!h-auto flex-wrap justify-start">
          <TabsTrigger value="catalog">Rapports standards</TabsTrigger>
          <TabsTrigger value="custom">Rapports personnalisés</TabsTrigger>
          <TabsTrigger value="history">Historique</TabsTrigger>
          <TabsTrigger value="scheduled">Programmations</TabsTrigger>
          <TabsTrigger value="summary">Synthèse</TabsTrigger>
        </TabsList>

        <TabsContent value="catalog" className="flex flex-col gap-4 pt-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {(catalog.data ?? []).map((report) => (
              <button
                type="button"
                className="text-left [&>div]:h-full"
                key={report.id}
                onClick={() => {
                  setSelectedReport(report.id);
                  setPreview(null);
                }}
              >
                <Card className={selectedReport === report.id ? "ring-2 ring-primary" : undefined}>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">{report.name}</CardTitle>
                      <Badge variant="secondary">{report.category}</Badge>
                    </div>
                    <CardDescription>{report.description}</CardDescription>
                  </CardHeader>
                </Card>
              </button>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Générer un rapport</CardTitle>
              <CardDescription>
                Le périmètre est limité aux données et véhicules autorisés pour ce client.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                <Field className="gap-1.5">
                  <FieldLabel>Rapport</FieldLabel>
                  <Select
                    value={selectedReport ?? ""}
                    onValueChange={(value) => {
                      setSelectedReport(value as ReportStandard);
                      setPreview(null);
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choisir un rapport" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectGroup>
                        {(catalog.data ?? []).map((report) => (
                          <SelectItem key={report.id} value={report.id}>
                            {report.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="standard-report-scope">Véhicules / flotte</FieldLabel>
                  <VehicleScopeSelect
                    id="standard-report-scope"
                    value={vehicleScope}
                    onValueChange={(value) => {
                      setVehicleScope(value);
                      setPreview(null);
                    }}
                    vehicles={vehicles.data?.data ?? []}
                    fleets={fleets.data?.data ?? []}
                    vehiclesLoading={vehicles.isPending}
                    fleetsLoading={fleets.isPending}
                  />
                  {fleets.isError ? (
                    <FieldDescription role="alert">Impossible de charger les flottes de ce client.</FieldDescription>
                  ) : null}
                  {vehicles.isError ? (
                    <FieldDescription role="alert">Impossible de charger les véhicules de ce client.</FieldDescription>
                  ) : null}
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel>Date de début</FieldLabel>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(event) => {
                      setStartDate(event.target.value);
                      setPreview(null);
                    }}
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel>Date de fin</FieldLabel>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(event) => {
                      setEndDate(event.target.value);
                      setPreview(null);
                    }}
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel>Format</FieldLabel>
                  <Select
                    value={format}
                    onValueChange={(value) => {
                      setFormat(value as ReportFormat);
                      setPreview(null);
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="pdf">PDF</SelectItem>
                      <SelectItem value="excel">Excel</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </FieldGroup>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={!selectedReport || endDate < startDate}
                  onClick={previewStandardReport}
                >
                  <Eye data-icon="inline-start" />
                  Prévisualiser
                </Button>
              </div>
              <FieldDescription className="mt-3">
                La prévisualisation affiche uniquement des exemples fictifs et ne génère pas le rapport.
              </FieldDescription>
            </CardContent>
          </Card>
          {preview?.source === "standard" ? (
            <ReportPreviewCard preview={preview} isGenerating={generate.isPending} onGenerate={generatePreview} />
          ) : null}
        </TabsContent>

        <TabsContent value="custom" className="flex flex-col gap-4 pt-4">
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Nouveau modèle personnalisé</CardTitle>
                <CardDescription>Choisissez les données autorisées et réutilisez ce modèle.</CardDescription>
              </CardHeader>
              <CardContent>
                <FieldGroup className="grid gap-4">
                  <Field className="gap-1.5">
                    <FieldLabel>Nom</FieldLabel>
                    <Input value={modelName} onChange={(event) => setModelName(event.target.value)} />
                  </Field>
                  <Field className="gap-1.5">
                    <FieldLabel>Description</FieldLabel>
                    <Textarea
                      value={modelDescription}
                      onChange={(event) => setModelDescription(event.target.value)}
                    />
                  </Field>
                  <Field className="gap-1.5">
                    <FieldLabel>Catégories de données</FieldLabel>
                    <div className="flex flex-wrap gap-2">
                      {CATEGORY_DATA.map((category) => (
                        <Button
                          key={category}
                          type="button"
                          size="sm"
                          variant={modelCategories.includes(category) ? "default" : "outline"}
                          onClick={() =>
                            setModelCategories((current) =>
                              current.includes(category)
                                ? current.filter((item) => item !== category)
                                : [...current, category],
                            )
                          }
                        >
                          {category}
                        </Button>
                      ))}
                    </div>
                  </Field>
                  <Field className="gap-1.5">
                    <FieldLabel htmlFor="custom-model-scope">Véhicules / flotte</FieldLabel>
                    <VehicleScopeSelect
                      id="custom-model-scope"
                      value={modelVehicleScope}
                      onValueChange={setModelVehicleScope}
                      vehicles={vehicles.data?.data ?? []}
                      fleets={fleets.data?.data ?? []}
                      vehiclesLoading={vehicles.isPending}
                      fleetsLoading={fleets.isPending}
                    />
                    {fleets.isError ? (
                      <FieldDescription role="alert">
                        Impossible de charger les flottes de ce client.
                      </FieldDescription>
                    ) : null}
                    {vehicles.isError ? (
                      <FieldDescription role="alert">
                        Impossible de charger les véhicules de ce client.
                      </FieldDescription>
                    ) : null}
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field className="gap-1.5">
                      <FieldLabel htmlFor="custom-model-start-date">Date de début</FieldLabel>
                      <Input
                        id="custom-model-start-date"
                        type="date"
                        value={modelStartDate}
                        onChange={(event) => setModelStartDate(event.target.value)}
                      />
                    </Field>
                    <Field className="gap-1.5">
                      <FieldLabel htmlFor="custom-model-end-date">Date de fin</FieldLabel>
                      <Input
                        id="custom-model-end-date"
                        type="date"
                        value={modelEndDate}
                        onChange={(event) => setModelEndDate(event.target.value)}
                      />
                    </Field>
                  </div>
                  <Field className="gap-1.5">
                    <FieldLabel htmlFor="custom-model-format">Format</FieldLabel>
                    <Select value={modelFormat} onValueChange={(value) => setModelFormat(value as ReportFormat)}>
                      <SelectTrigger id="custom-model-format" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectItem value="pdf">PDF</SelectItem>
                        <SelectItem value="excel">Excel</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Button
                    disabled={
                      !modelName.trim() ||
                      modelCategories.length === 0 ||
                      modelEndDate < modelStartDate ||
                      saveModel.isPending
                    }
                    onClick={saveCustomModel}
                  >
                    <Plus data-icon="inline-start" />
                    Enregistrer le modèle
                  </Button>
                </FieldGroup>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Modèles enregistrés ({models.data?.length ?? 0})</CardTitle>
              </CardHeader>
              <CardContent>
                {(models.data ?? []).length === 0 ? (
                  <p className="text-muted-foreground text-sm">Aucun modèle personnalisé.</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {models.data?.map((model) => (
                      <div key={model.id} className="flex items-start justify-between gap-3 rounded-md border p-3">
                        <div className="min-w-0">
                          <p className="font-medium">{model.name}</p>
                          <p className="text-muted-foreground text-sm">{model.description || "Sans description"}</p>
                          <p className="mt-1 text-xs">{model.categories.join(", ")}</p>
                          <p className="mt-1 text-muted-foreground text-xs">
                            {getVehicleScopeLabel(
                              getVehicleScopeValue(model.vehicleId, model.vehicleGroupId),
                              vehicles.data?.data ?? [],
                              fleets.data?.data ?? [],
                            )}{" "}
                            · {model.startDate} → {model.endDate} · {(model.format ?? "pdf").toUpperCase()}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col gap-1">
                          <Button size="sm" variant="outline" onClick={() => previewCustomModel(model)}>
                            <Eye data-icon="inline-start" />
                            Prévisualiser
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => removeModel.mutate(model.id)}
                            aria-label={`Supprimer ${model.name}`}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
          {preview?.source === "custom" ? (
            <ReportPreviewCard preview={preview} isGenerating={generate.isPending} onGenerate={generatePreview} />
          ) : null}
        </TabsContent>

        <TabsContent value="history" className="pt-4">
          <Card>
            <CardHeader>
              <CardTitle>Historique des rapports</CardTitle>
              <CardDescription>Générations enregistrées pour ce client.</CardDescription>
            </CardHeader>
            <CardContent>
              {rows.length === 0 ? (
                <p className="text-muted-foreground text-sm">Aucun rapport généré.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Référence</TableHead>
                      <TableHead>Nom</TableHead>
                      <TableHead>Période</TableHead>
                      <TableHead>Demandeur</TableHead>
                      <TableHead>Généré le</TableHead>
                      <TableHead>Format</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="font-mono">{entry.reference}</TableCell>
                        <TableCell>{entry.name}</TableCell>
                        <TableCell>{entry.periodStart} → {entry.periodEnd}</TableCell>
                        <TableCell>{entry.requester}</TableCell>
                        <TableCell>{formatDateTime(entry.generatedAt)}</TableCell>
                        <TableCell>{entry.format === "pdf" ? "PDF" : "Excel"}</TableCell>
                        <TableCell><Badge variant="secondary">{entry.status}</Badge></TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => toast.info("Téléchargement de démonstration", { description: entry.reference })}
                          >
                            <Download data-icon="inline-start" />
                            Télécharger
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scheduled" className="grid gap-4 pt-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Nouvelle programmation</CardTitle>
            </CardHeader>
            <CardContent>
              <FieldGroup className="grid gap-4">
                <Field className="gap-1.5">
                  <FieldLabel>Rapport</FieldLabel>
                  <Select value={scheduleReport} onValueChange={(value) => setScheduleReport(value as ReportStandard)}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent position="popper">
                      {(catalog.data ?? []).map((report) => (
                        <SelectItem key={report.id} value={report.id}>{report.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel>Fréquence</FieldLabel>
                  <Select value={frequency} onValueChange={(value) => setFrequency(value as ScheduledFrequency)}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="daily">Quotidienne</SelectItem>
                      <SelectItem value="weekly">Hebdomadaire</SelectItem>
                      <SelectItem value="monthly">Mensuelle</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel>Heure d’exécution</FieldLabel>
                  <Input type="time" value={executionTime} onChange={(event) => setExecutionTime(event.target.value)} />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel>Destinataires</FieldLabel>
                  <Input
                    value={recipients}
                    onChange={(event) => setRecipients(event.target.value)}
                    placeholder="client@example.com, responsable@example.com"
                  />
                </Field>
                <Button
                  disabled={saveSchedule.isPending}
                  onClick={() =>
                    saveSchedule.mutate(
                      {
                        modelId: scheduleReport,
                        name: catalog.data?.find((report) => report.id === scheduleReport)?.name ?? "Rapport",
                        frequency,
                        startDate: localDate(),
                        executionTime,
                        recipients: recipients.split(",").map((item) => item.trim()).filter(Boolean),
                        channel: "email",
                        format,
                        status: "active",
                      },
                      {
                        onSuccess: () => {
                          setRecipients("");
                          toast.success("Rapport programmé");
                        },
                        onError: (error) => toast.error("Programmation impossible", { description: String(error) }),
                      },
                    )
                  }
                >
                  <CalendarClock data-icon="inline-start" />
                  Programmer
                </Button>
              </FieldGroup>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Programmations ({schedules.data?.length ?? 0})</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {(schedules.data ?? []).length === 0 ? (
                <p className="text-muted-foreground text-sm">Aucune programmation.</p>
              ) : (
                schedules.data?.map((schedule) => (
                  <div key={schedule.id} className="flex flex-wrap items-start justify-between gap-3 rounded-md border p-3">
                    <div>
                      <p className="font-medium">{schedule.name}</p>
                      <p className="text-muted-foreground text-sm">
                        {schedule.frequency} · {schedule.executionTime} · {schedule.recipients.join(", ")}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setScheduleStatus.mutate({
                            id: schedule.id,
                            status: schedule.status === "active" ? "suspended" : "active",
                          })
                        }
                      >
                        {schedule.status === "active" ? "Suspendre" : "Réactiver"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => removeSchedule.mutate(schedule.id)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
          <p className="text-muted-foreground text-xs xl:col-span-2">
            Les destinataires et le fuseau horaire devront être validés côté API avant les premiers envois réels.
          </p>
        </TabsContent>

        <TabsContent value="summary" className="pt-4">
          <div className={metricGridClass}>
            <MetricCard icon={MapPinned} label="Véhicules suivis" value={vehicles.data?.meta.total ?? "—"} hint="Périmètre du client." />
            <MetricCard icon={Gauge} label="Rapports générés" value={rows.length} hint="Historique local de démonstration." />
            <MetricCard icon={CalendarClock} label="Programmations" value={schedules.data?.length ?? 0} hint="Actives ou suspendues." />
            <MetricCard icon={FileText} label="Modèles personnalisés" value={models.data?.length ?? 0} hint="Réutilisables par ce client." />
          </div>
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Comparaison</CardTitle>
              <CardDescription>
                Les graphiques et comparaisons seront alimentés par les données opérationnelles disponibles.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-muted-foreground text-sm">
              Cette synthèse sera limitée aux périodes, véhicules et indicateurs autorisés. Une corrélation ne constitue pas
              une preuve de responsabilité.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
