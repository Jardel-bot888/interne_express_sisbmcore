"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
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
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DRIVER_STATUSES, driverStatusMeta, LICENSE_CATEGORIES, type LicenseCategory } from "@/types/driver";

import type { DemoDriver, DemoDriverStatus } from "./driver-demo-data";
import { useDriverDemoStore } from "./driver-demo-store";

const demoOrganizations = ["Transports Lagune", "Logistique Ivoire", "SISBM Démo"];

export function DriverDemoFormDialog({
  open,
  onOpenChange,
  driver,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  driver?: DemoDriver;
}) {
  const { addDriver, updateDriver } = useDriverDemoStore();
  const formRef = useRef<HTMLFormElement>(null);
  const [organization, setOrganization] = useState(demoOrganizations[0]);
  const [status, setStatus] = useState<DemoDriverStatus>("active");
  const [licenseCategories, setLicenseCategories] = useState<LicenseCategory[]>(["B"]);
  const [categoryError, setCategoryError] = useState("");
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [documentName, setDocumentName] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    formRef.current?.reset();
    setOrganization(driver?.organization ?? demoOrganizations[0]);
    setStatus(driver?.status ?? "active");
    setLicenseCategories(driver?.licenseCategories ?? ["B"]);
    setCategoryError("");
    setPhotoName(driver?.photoName ?? null);
    setDocumentName(driver?.documentName ?? null);
  }, [driver, open]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (licenseCategories.length === 0) {
      setCategoryError("Sélectionnez au moins une catégorie de permis.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const value = (name: string) => String(formData.get(name) ?? "").trim();
    const nextDriver: DemoDriver = {
      id: driver?.id ?? `demo-${Date.now()}`,
      employeeCode: value("employeeCode"),
      firstName: value("firstName"),
      lastName: value("lastName"),
      phone: value("phone"),
      email: value("email"),
      licenseCategories,
      licenseNumber: value("licenseNumber"),
      licenseIssuedOn: value("licenseIssuedOn"),
      licenseExpiresOn: value("licenseExpiresOn"),
      address: value("address"),
      status,
      organization,
      photoName,
      documentName,
      mainVehicleId: null,
      authorizedVehicleIds: [],
      summary: {
        trips: 0,
        kilometers: 0,
        drivingHours: 0,
        speeding: 0,
        hardBraking: 0,
        harshAcceleration: 0,
        incidents: 0,
      },
    };

    if (driver) {
      updateDriver(nextDriver);
    } else {
      addDriver(nextDriver);
    }
    toast.success(driver ? "Conducteur modifié dans la maquette" : "Conducteur ajouté à la maquette", {
      description: `${nextDriver.firstName} ${nextDriver.lastName} — données temporaires`,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{driver ? "Modifier le conducteur" : "Nouveau conducteur"}</DialogTitle>
          <DialogDescription>
            Saisissez les informations de la fiche. Cette maquette ne transmet ni ne conserve aucun fichier.
          </DialogDescription>
        </DialogHeader>

        <form id="driver-demo-form" ref={formRef} onSubmit={submit}>
          <FieldGroup>
            <FieldSet>
              <FieldLegend>Identité et coordonnées</FieldLegend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="demo-employee-code">Matricule</FieldLabel>
                  <Input
                    id="demo-employee-code"
                    name="employeeCode"
                    defaultValue={driver?.employeeCode}
                    placeholder="TR-015"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-organization">Client</FieldLabel>
                  <Select value={organization} onValueChange={setOrganization}>
                    <SelectTrigger id="demo-organization" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {demoOrganizations.map((name) => (
                          <SelectItem key={name} value={name}>
                            {name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-last-name">Nom</FieldLabel>
                  <Input
                    id="demo-last-name"
                    name="lastName"
                    defaultValue={driver?.lastName}
                    placeholder="Konan"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-first-name">Prénom</FieldLabel>
                  <Input
                    id="demo-first-name"
                    name="firstName"
                    defaultValue={driver?.firstName}
                    placeholder="Nadia"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-phone">Téléphone</FieldLabel>
                  <Input
                    id="demo-phone"
                    name="phone"
                    type="tel"
                    defaultValue={driver?.phone}
                    placeholder="+225 07 00 00 00 00"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-email">E-mail</FieldLabel>
                  <Input
                    id="demo-email"
                    name="email"
                    type="email"
                    defaultValue={driver?.email}
                    placeholder="nom@entreprise.ci"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-address">Adresse</FieldLabel>
                  <Input id="demo-address" name="address" defaultValue={driver?.address} placeholder="Commune, ville" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-status">Statut</FieldLabel>
                  <Select value={status} onValueChange={(value) => setStatus(value as DemoDriverStatus)}>
                    <SelectTrigger id="demo-status" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {DRIVER_STATUSES.map((item) => (
                          <SelectItem key={item} value={item}>
                            {driverStatusMeta[item].label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            </FieldSet>

            <FieldSet>
              <FieldLegend>Permis de conduire</FieldLegend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel>Catégories</FieldLabel>
                  <ToggleGroup
                    type="multiple"
                    variant="outline"
                    size="sm"
                    value={licenseCategories}
                    onValueChange={(value) => {
                      setLicenseCategories(value as LicenseCategory[]);
                      setCategoryError("");
                    }}
                    className="flex-wrap justify-start"
                    aria-label="Catégories de permis"
                  >
                    {LICENSE_CATEGORIES.map((category) => (
                      <ToggleGroupItem key={category} value={category} aria-label={`Catégorie ${category}`}>
                        {category}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                  <FieldError>{categoryError}</FieldError>
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-license-number">Numéro du permis</FieldLabel>
                  <Input
                    id="demo-license-number"
                    name="licenseNumber"
                    defaultValue={driver?.licenseNumber}
                    placeholder="CI-DEMO-015"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-license-issued">Date de délivrance</FieldLabel>
                  <Input
                    id="demo-license-issued"
                    name="licenseIssuedOn"
                    type="date"
                    defaultValue={driver?.licenseIssuedOn}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-license-expires">Date d'expiration</FieldLabel>
                  <Input
                    id="demo-license-expires"
                    name="licenseExpiresOn"
                    type="date"
                    defaultValue={driver?.licenseExpiresOn}
                    required
                  />
                </Field>
              </div>
            </FieldSet>

            <FieldSet>
              <FieldLegend>Pièces du dossier</FieldLegend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="demo-photo">Photo du conducteur (facultative)</FieldLabel>
                  <Input
                    id="demo-photo"
                    type="file"
                    accept="image/*"
                    onChange={(event) => setPhotoName(event.target.files?.[0]?.name ?? null)}
                  />
                  <FieldDescription>{photoName ?? "Aucun fichier sélectionné."}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-document">Document justificatif</FieldLabel>
                  <Input
                    id="demo-document"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(event) => setDocumentName(event.target.files?.[0]?.name ?? null)}
                  />
                  <FieldDescription>{documentName ?? "Aucun fichier sélectionné."}</FieldDescription>
                </Field>
              </div>
            </FieldSet>
          </FieldGroup>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button type="submit" form="driver-demo-form">
            {driver ? "Enregistrer les modifications" : "Ajouter à la maquette"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
