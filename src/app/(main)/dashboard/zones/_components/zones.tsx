"use client";

import { type FormEvent, useState } from "react";

import { Circle, Hexagon, MapPin, MapPinned, Pencil, Plus, Search, Undo2, X } from "lucide-react";
import { toast } from "sonner";

import {
  OrganizationFilter,
  OrganizationSelect,
} from "@/app/(main)/dashboard/_components/organization/organization-select";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  useGeofences,
  usePointsOfInterest,
  useSaveGeofence,
  useSavePointOfInterest,
  useToggleClientRule,
} from "@/hooks/api/use-client-rules";
import { getErrorMessage } from "@/lib/axios";
import type {
  Geofence,
  GeofencePayload,
  GeofenceShape,
  PointOfInterest,
  PointOfInterestPayload,
} from "@/types/client-rules";
import type { PlaceSearchResult } from "@/types/geocoding";

import { ZonesMap } from "./zones-map";

const COLORS = [
  ["#2563eb", "Bleu"],
  ["#16a34a", "Vert"],
  ["#dc2626", "Rouge"],
  ["#d97706", "Orange"],
  ["#7c3aed", "Violet"],
];

function getGeofenceAlertSettings(kind: GeofencePayload["kind"]) {
  return {
    alertOnEntry: kind === "forbidden",
    alertOnExit: kind === "authorized",
  };
}

const emptyDraft = (organizationId: string): GeofencePayload => ({
  organizationId,
  name: "",
  description: null,
  shape: "circle",
  center: null,
  radiusM: 300,
  points: [],
  kind: "authorized",
  ...getGeofenceAlertSettings("authorized"),
  vehicleIds: [],
  color: "#2563eb",
  active: true,
});

const emptyPointOfInterest = (organizationId: string): PointOfInterestPayload => ({
  organizationId,
  name: "",
  description: null,
  location: null,
  active: true,
});

function isPlaceSearchResult(value: unknown): value is PlaceSearchResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    "displayName" in value &&
    typeof value.displayName === "string" &&
    "lat" in value &&
    typeof value.lat === "number" &&
    Number.isFinite(value.lat) &&
    "lng" in value &&
    typeof value.lng === "number" &&
    Number.isFinite(value.lng)
  );
}

function getSearchError(payload: unknown) {
  if (typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string") {
    return payload.error;
  }
  return "La recherche n’a pas pu aboutir. Réessayez.";
}

/**
 * Zones géographiques (rubrique client). Même écran pour la plateforme Client et la fiche client
 * du SuperAdmin : `organizationId` fixe le client et masque le filtre.
 */
export function Zones({ organizationId: scoped }: { organizationId?: string } = {}) {
  const [filterOrg, setFilterOrg] = useState<string | undefined>();
  const organizationId = scoped ?? filterOrg;
  const zones = useGeofences(organizationId);
  const pointsOfInterest = usePointsOfInterest(organizationId);
  const save = useSaveGeofence();
  const savePoint = useSavePointOfInterest();
  const toggle = useToggleClientRule();
  const [draft, setDraft] = useState<{ payload: GeofencePayload; id?: string } | null>(null);
  const [pointDraft, setPointDraft] = useState<{ payload: PointOfInterestPayload; id?: string } | null>(null);
  const [radiusInput, setRadiusInput] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [listView, setListView] = useState<"zones" | "points">("zones");
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeSearchPending, setPlaceSearchPending] = useState(false);
  const [placeSearchResults, setPlaceSearchResults] = useState<PlaceSearchResult[]>([]);
  const [mapPlace, setMapPlace] = useState<PlaceSearchResult | null>(null);

  const rows = zones.data ?? [];
  const pointRows = pointsOfInterest.data ?? [];
  const p = draft?.payload;
  const point = pointDraft?.payload;
  async function searchPlace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = placeQuery.trim();
    if (!query || placeSearchPending) return;

    setPlaceSearchPending(true);
    setPlaceSearchResults([]);
    setMapPlace(null);
    setSelectedId(null);
    setSelectedPointId(null);

    try {
      const response = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) throw new Error(getSearchError(payload));
      if (!Array.isArray(payload)) {
        throw new Error("La réponse du service de recherche est invalide.");
      }
      const results = payload.filter(isPlaceSearchResult);
      if (results.length !== payload.length) {
        throw new Error("La réponse du service de recherche est invalide.");
      }
      if (results.length === 0) {
        toast.error("Aucun lieu trouvé", { description: "Essayez une recherche plus précise." });
        return;
      }

      setPlaceSearchResults(results);
      setMapPlace(results[0]);
    } catch (error) {
      toast.error("Recherche de lieu impossible", {
        description: error instanceof Error ? error.message : "Vérifiez votre connexion puis réessayez.",
      });
    } finally {
      setPlaceSearchPending(false);
    }
  }

  const set = <K extends keyof GeofencePayload>(k: K, v: GeofencePayload[K]) =>
    setDraft((d) => (d ? { ...d, payload: { ...d.payload, [k]: v } } : d));

  const setPoint = <K extends keyof PointOfInterestPayload>(k: K, v: PointOfInterestPayload[K]) =>
    setPointDraft((d) => (d ? { ...d, payload: { ...d.payload, [k]: v } } : d));

  function startNewZone() {
    const payload = emptyDraft(organizationId ?? "");
    setRadiusInput(String(payload.radiusM ?? ""));
    setPointDraft(null);
    setSelectedPointId(null);
    setListView("zones");
    setDraft({ payload });
  }

  function startNewPoint() {
    setDraft(null);
    setSelectedId(null);
    setSelectedPointId(null);
    setListView("points");
    setMapPlace(null);
    setPointDraft({ payload: emptyPointOfInterest(organizationId ?? "") });
  }

  function edit(z: Geofence) {
    const { id, organization: _o, updatedAt: _u, ...payload } = z;
    setPointDraft(null);
    setDraft({ payload, id });
    setRadiusInput(String(payload.radiusM ?? ""));
    setSelectedId(id);
    setSelectedPointId(null);
    setListView("zones");
    setMapPlace(null);
  }

  function editPoint(item: PointOfInterest) {
    const { id, organization: _o, updatedAt: _u, ...payload } = item;
    setDraft(null);
    setPointDraft({ payload, id });
    setSelectedId(null);
    setSelectedPointId(id);
    setListView("points");
    setMapPlace(null);
  }

  function submit() {
    if (!draft) return;
    save.mutate(
      {
        payload: {
          ...draft.payload,
          ...getGeofenceAlertSettings(draft.payload.kind),
        },
        id: draft.id,
      },
      {
        onSuccess: (z) => {
          toast.success(draft.id ? "Zone modifiée" : "Zone créée", { description: z.name });
          setDraft(null);
          setSelectedId(z.id);
          setSelectedPointId(null);
        },
        onError: (e) => toast.error("Enregistrement impossible", { description: getErrorMessage(e) }),
      },
    );
  }

  function submitPoint() {
    if (!pointDraft) return;
    savePoint.mutate(
      { payload: pointDraft.payload, id: pointDraft.id },
      {
        onSuccess: (saved) => {
          toast.success(pointDraft.id ? "Point d'intérêt modifié" : "Point d'intérêt créé", {
            description: saved.name,
          });
          setPointDraft(null);
          setSelectedPointId(saved.id);
        },
        onError: (error) => toast.error("Enregistrement impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {scoped ? null : (
        <PageHeader
          title="Zones géographiques"
          description="Zones, points d’intérêt et alertes à l’entrée ou à la sortie."
          actions={
            <>
              <OrganizationFilter value={filterOrg} onChange={setFilterOrg} />
              <Button onClick={startNewZone}>
                <Plus data-icon="inline-start" />
                Nouvelle zone
              </Button>
              <Button variant="outline" onClick={startNewPoint}>
                <MapPin data-icon="inline-start" />
                Nouveau point d’intérêt
              </Button>
            </>
          }
        />
      )}
      {scoped ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={startNewPoint}>
            <MapPin data-icon="inline-start" />
            Nouveau point d’intérêt
          </Button>
          <Button onClick={startNewZone}>
            <Plus data-icon="inline-start" />
            Nouvelle zone
          </Button>
        </div>
      ) : null}
      <Alert>
        <MapPinned />
        <AlertTitle>Données de démonstration</AlertTitle>
        <AlertDescription>
          Zones et points d’intérêt simulés en attendant leur API. La détection des événements sera faite par le moteur
          de règles côté serveur.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Card className="overflow-hidden p-0">
          <CardContent className="flex flex-col gap-2 p-3">
            <form className="flex items-start gap-2" onSubmit={searchPlace}>
              <FieldGroup className="min-w-0 flex-1 gap-0">
                <Field className="gap-1">
                  <FieldLabel htmlFor="zone-place-search" className="sr-only">
                    Rechercher un lieu sur la carte
                  </FieldLabel>
                  <Input
                    id="zone-place-search"
                    value={placeQuery}
                    onChange={(event) => setPlaceQuery(event.target.value)}
                    placeholder="Rechercher une adresse ou un lieu"
                    autoComplete="off"
                  />
                  <FieldDescription className="text-xs">
                    Recherche transmise à{" "}
                    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                      OpenStreetMap
                    </a>
                    .
                  </FieldDescription>
                </Field>
              </FieldGroup>
              <Button type="submit" disabled={placeSearchPending || !placeQuery.trim()}>
                {placeSearchPending ? <Spinner data-icon="inline-start" /> : <Search data-icon="inline-start" />}
                {placeSearchPending ? "Recherche…" : "Rechercher"}
              </Button>
            </form>
            {placeSearchResults.length > 1 ? (
              <ul className="flex max-h-36 flex-col gap-1 overflow-y-auto">
                {placeSearchResults.map((result) => (
                  <li key={result.id}>
                    <Button
                      type="button"
                      variant={mapPlace?.id === result.id ? "secondary" : "ghost"}
                      className="h-auto w-full flex-col items-start gap-1 whitespace-normal px-2 py-2 text-left"
                      aria-pressed={mapPlace?.id === result.id}
                      onClick={() => setMapPlace(result)}
                    >
                      <span className="w-full truncate font-medium">{result.name}</span>
                      <span className="w-full truncate text-muted-foreground text-xs">{result.displayName}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : placeSearchResults.length === 1 ? (
              <p className="text-muted-foreground text-xs" role="status">
                Carte centrée sur : {placeSearchResults[0].displayName}
              </p>
            ) : null}
          </CardContent>
          <div className="h-[480px] xl:h-[620px]">
            <ZonesMap
              zones={rows}
              pointsOfInterest={pointRows}
              searchLocation={mapPlace}
              draft={
                p
                  ? {
                      id: "draft",
                      name: p.name || "Nouvelle zone",
                      shape: p.shape,
                      center: p.center,
                      radiusM: p.radiusM,
                      points: p.points,
                      color: p.color,
                      active: true,
                    }
                  : null
              }
              draftPointOfInterest={
                point?.location
                  ? {
                      id: pointDraft?.id ?? "draft-point",
                      name: point.name || "Nouveau point d’intérêt",
                      location: point.location,
                      active: true,
                    }
                  : null
              }
              selectedId={selectedId}
              selectedPointOfInterestId={selectedPointId}
              onSelect={(id) => {
                setSelectedId(id);
                setSelectedPointId(null);
                setMapPlace(null);
              }}
              onSelectPointOfInterest={(id) => {
                setSelectedId(null);
                setSelectedPointId(id);
                setListView("points");
                setMapPlace(null);
              }}
              onPick={(pt) => {
                if (pointDraft) {
                  setPoint("location", pt);
                  return;
                }
                if (!draft) return;
                if (draft.payload.shape === "circle") set("center", pt);
                else set("points", [...draft.payload.points, pt]);
              }}
            />
          </div>
        </Card>

        {pointDraft && point ? (
          <Card>
            <CardHeader>
              <CardTitle>{pointDraft.id ? "Modifier le point d’intérêt" : "Nouveau point d’intérêt"}</CardTitle>
              <CardDescription>Cliquez sur la carte pour placer ou déplacer le point.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup className="gap-4">
                {scoped ? null : (
                  <Field className="gap-1.5">
                    <FieldLabel htmlFor="poi-org">Client</FieldLabel>
                    <OrganizationSelect
                      id="poi-org"
                      className="w-full"
                      value={point.organizationId || undefined}
                      onChange={(id) => setPoint("organizationId", id ?? "")}
                    />
                  </Field>
                )}
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="poi-name">Nom</FieldLabel>
                  <Input
                    id="poi-name"
                    value={point.name}
                    onChange={(event) => setPoint("name", event.target.value)}
                    autoComplete="off"
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="poi-description">Description (facultative)</FieldLabel>
                  <Textarea
                    id="poi-description"
                    rows={2}
                    value={point.description ?? ""}
                    onChange={(event) => setPoint("description", event.target.value || null)}
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel>Emplacement sur la carte</FieldLabel>
                  <FieldDescription>
                    {point.location
                      ? `${point.location.lat.toFixed(6)}, ${point.location.lng.toFixed(6)}`
                      : "Aucun emplacement choisi. Cliquez sur la carte."}
                  </FieldDescription>
                  {mapPlace ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-fit"
                      onClick={() => setPoint("location", { lat: mapPlace.lat, lng: mapPlace.lng })}
                    >
                      Utiliser le lieu recherché
                    </Button>
                  ) : null}
                </Field>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setPointDraft(null)}>
                    <X data-icon="inline-start" />
                    Annuler
                  </Button>
                  <Button
                    disabled={
                      savePoint.isPending || !point.name.trim() || !point.location || (!scoped && !point.organizationId)
                    }
                    onClick={submitPoint}
                  >
                    {savePoint.isPending ? <Spinner data-icon="inline-start" /> : null}
                    Enregistrer
                  </Button>
                </div>
              </FieldGroup>
            </CardContent>
          </Card>
        ) : draft && p ? (
          <Card>
            <CardHeader>
              <CardTitle>{draft.id ? "Modifier la zone" : "Nouvelle zone"}</CardTitle>
              <CardDescription>
                {p.shape === "circle"
                  ? "Cliquez sur la carte pour placer le centre."
                  : "Cliquez les sommets du polygone sur la carte."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup className="gap-4">
                {scoped ? null : (
                  <Field className="gap-1.5">
                    <FieldLabel htmlFor="gf-org">Client</FieldLabel>
                    <OrganizationSelect
                      id="gf-org"
                      className="w-full"
                      value={p.organizationId || undefined}
                      onChange={(id) => set("organizationId", id ?? "")}
                    />
                  </Field>
                )}
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="gf-name">Nom</FieldLabel>
                  <Input id="gf-name" value={p.name} onChange={(e) => set("name", e.target.value)} />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel>Forme</FieldLabel>
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    value={p.shape}
                    onValueChange={(v) =>
                      v &&
                      setDraft((d) =>
                        d
                          ? { ...d, payload: { ...d.payload, shape: v as GeofenceShape, center: null, points: [] } }
                          : d,
                      )
                    }
                  >
                    <ToggleGroupItem value="circle">
                      <Circle /> Cercle
                    </ToggleGroupItem>
                    <ToggleGroupItem value="polygon">
                      <Hexagon /> Polygone
                    </ToggleGroupItem>
                  </ToggleGroup>
                </Field>
                {p.shape === "circle" ? (
                  <Field className="gap-1.5">
                    <FieldLabel htmlFor="gf-radius">Rayon (mètres)</FieldLabel>
                    <Input
                      id="gf-radius"
                      type="number"
                      min={50}
                      value={radiusInput}
                      onChange={(e) => {
                        const rawValue = e.target.value;
                        setRadiusInput(rawValue);
                        const numericValue = rawValue === "" ? null : Number(rawValue);
                        if (numericValue === null || Number.isFinite(numericValue)) set("radiusM", numericValue);
                      }}
                    />
                    <FieldDescription>
                      {p.center ? `Centre : ${p.center.lat}, ${p.center.lng}` : "Centre non placé."}
                    </FieldDescription>
                  </Field>
                ) : (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{p.points.length} sommet(s)</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={p.points.length === 0}
                      onClick={() => set("points", p.points.slice(0, -1))}
                    >
                      <Undo2 data-icon="inline-start" />
                      Retirer le dernier
                    </Button>
                  </div>
                )}
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="gf-kind">Type de zone</FieldLabel>
                  <Select
                    value={p.kind}
                    onValueChange={(v) => {
                      const kind = v as GeofencePayload["kind"];
                      setDraft((d) =>
                        d
                          ? {
                              ...d,
                              payload: {
                                ...d.payload,
                                kind,
                                ...getGeofenceAlertSettings(kind),
                                color: kind === "forbidden" ? "#dc2626" : d.payload.color,
                              },
                            }
                          : d,
                      );
                    }}
                  >
                    <SelectTrigger id="gf-kind" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectGroup>
                        <SelectItem value="authorized">Zone autorisée</SelectItem>
                        <SelectItem value="forbidden">Zone interdite</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldDescription>
                    Une zone interdite déclenche les règles à l'entrée; une zone autorisée, à la sortie. Configurez les
                    actions dans le moteur de règles.
                  </FieldDescription>
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel>Véhicules surveillés</FieldLabel>
                  <FieldDescription>
                    Tous les véhicules du client. Pour cibler un véhicule ou une flotte, configurez le moteur de règles.
                  </FieldDescription>
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel>Couleur</FieldLabel>
                  <div className="flex gap-2">
                    {COLORS.map(([c, l]) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={l}
                        aria-pressed={p.color === c}
                        onClick={() => set("color", c)}
                        className="size-7 rounded-full border-2 aria-pressed:ring-2 aria-pressed:ring-ring aria-pressed:ring-offset-2"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </Field>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setDraft(null)}>
                    <X data-icon="inline-start" />
                    Annuler
                  </Button>
                  <Button disabled={save.isPending} onClick={submit}>
                    {save.isPending ? <Spinner data-icon="inline-start" /> : null}
                    Enregistrer
                  </Button>
                </div>
              </FieldGroup>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3">
                <CardTitle>
                  {listView === "zones" ? `Zones (${rows.length})` : `Points d’intérêt (${pointRows.length})`}
                </CardTitle>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  value={listView}
                  onValueChange={(value) => {
                    if (value === "zones" || value === "points") setListView(value);
                  }}
                  className="w-full"
                  aria-label="Afficher les zones ou les points d’intérêt"
                >
                  <ToggleGroupItem value="zones" className="flex-1">
                    Zones
                  </ToggleGroupItem>
                  <ToggleGroupItem value="points" className="flex-1">
                    Points d’intérêt
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
            </CardHeader>
            <CardContent className="px-0">
              {listView === "zones" ? (
                zones.isPending ? (
                  <LoadingRows rows={4} />
                ) : zones.isError ? (
                  <div className="px-4">
                    <ErrorState error={zones.error} onRetry={() => zones.refetch()} />
                  </div>
                ) : rows.length === 0 ? (
                  <div className="px-4">
                    <EmptyState
                      icon={<MapPinned />}
                      title="Aucune zone"
                      description="Créez une zone puis dessinez-la sur la carte."
                    />
                  </div>
                ) : (
                  <ul className="flex flex-col divide-y">
                    {rows.map((z) => (
                      <li
                        key={z.id}
                        className={`flex items-center gap-3 px-4 py-2.5 ${selectedId === z.id ? "bg-muted/50" : ""}`}
                      >
                        <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: z.color }} />
                        <button
                          type="button"
                          className="min-w-0 flex-1 text-left"
                          onClick={() => {
                            setSelectedId(z.id);
                            setSelectedPointId(null);
                          }}
                        >
                          <p className="truncate font-medium text-sm">{z.name}</p>
                          <p className="truncate text-muted-foreground text-xs">
                            {z.kind === "forbidden" ? "Interdite" : "Autorisée"} ·{" "}
                            {z.shape === "circle" ? `cercle ${z.radiusM} m` : `polygone ${z.points.length} pts`}
                            {scoped ? "" : ` · ${z.organization.name}`}
                          </p>
                        </button>
                        {z.active ? null : <StatusBadge tone="neutral">Inactive</StatusBadge>}
                        <Switch
                          checked={z.active}
                          aria-label={z.active ? "Désactiver la zone" : "Activer la zone"}
                          onCheckedChange={(active) => toggle.mutate({ kind: "geofence", id: z.id, active })}
                        />
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Modifier ${z.name}`}
                          onClick={() => edit(z)}
                        >
                          <Pencil />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )
              ) : pointsOfInterest.isPending ? (
                <LoadingRows rows={4} />
              ) : pointsOfInterest.isError ? (
                <div className="px-4">
                  <ErrorState error={pointsOfInterest.error} onRetry={() => pointsOfInterest.refetch()} />
                </div>
              ) : pointRows.length === 0 ? (
                <div className="px-4">
                  <EmptyState
                    icon={<MapPin />}
                    title="Aucun point d’intérêt"
                    description="Ajoutez un point puis cliquez sur la carte pour le positionner."
                  />
                </div>
              ) : (
                <ul className="flex flex-col divide-y">
                  {pointRows.map((item) => (
                    <li
                      key={item.id}
                      className={`flex items-center gap-3 px-4 py-2.5 ${
                        selectedPointId === item.id ? "bg-muted/50" : ""
                      }`}
                    >
                      <MapPin className="shrink-0 text-primary" />
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => {
                          setSelectedId(null);
                          setSelectedPointId(item.id);
                        }}
                      >
                        <p className="truncate font-medium text-sm">{item.name}</p>
                        <p className="truncate text-muted-foreground text-xs">
                          {item.location.lat.toFixed(5)}, {item.location.lng.toFixed(5)}
                          {scoped ? "" : ` · ${item.organization.name}`}
                        </p>
                      </button>
                      {item.active ? null : <StatusBadge tone="neutral">Inactive</StatusBadge>}
                      <Switch
                        checked={item.active}
                        aria-label={item.active ? "Désactiver le point d’intérêt" : "Activer le point d’intérêt"}
                        onCheckedChange={(active) => toggle.mutate({ kind: "pointOfInterest", id: item.id, active })}
                      />
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Modifier ${item.name}`}
                        onClick={() => editPoint(item)}
                      >
                        <Pencil />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
