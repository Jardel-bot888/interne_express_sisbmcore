"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { adminReportService } from "@/services/admin-report.service";
import { reportService } from "@/services/report.service";
import type { CustomReportModel, GenerateReportPayload, ScheduledReport } from "@/types/report";

import { queryKeys } from "./query-keys";

export function useReportCatalog() {
  return useQuery({
    queryKey: queryKeys.reports.catalog,
    queryFn: () => reportService.catalog(),
  });
}

export function useAdminReportDashboard() {
  return useQuery({
    queryKey: queryKeys.reports.adminDashboard,
    queryFn: () => adminReportService.dashboard(),
    retry: false,
  });
}

export function useSetAdminScheduledReportStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ScheduledReport["status"] }) =>
      reportService.setScheduleStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.reports.all }),
  });
}

export function useReportHistory(organizationId: string) {
  return useQuery({
    queryKey: queryKeys.reports.history(organizationId),
    queryFn: () => reportService.history(organizationId),
  });
}

export function useGenerateReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: GenerateReportPayload) => reportService.generate(payload),
    onSuccess: (_entry, payload) =>
      queryClient.invalidateQueries({ queryKey: queryKeys.reports.history(payload.organizationId) }),
  });
}

export function useCustomReportModels(organizationId: string) {
  return useQuery({
    queryKey: queryKeys.reports.models(organizationId),
    queryFn: () => reportService.models(organizationId),
  });
}

export function useSaveCustomReportModel(organizationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<CustomReportModel, "id" | "createdAt" | "organizationId">) =>
      reportService.saveModel({ ...payload, organizationId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.reports.models(organizationId) }),
  });
}

export function useRemoveCustomReportModel(organizationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => reportService.removeModel(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.reports.models(organizationId) }),
  });
}

export function useScheduledReports(organizationId: string) {
  return useQuery({
    queryKey: queryKeys.reports.schedules(organizationId),
    queryFn: () => reportService.schedules(organizationId),
  });
}

export function useSaveScheduledReport(organizationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<ScheduledReport, "id" | "organizationId">) =>
      reportService.saveSchedule({ ...payload, organizationId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.reports.schedules(organizationId) }),
  });
}

export function useSetScheduledReportStatus(organizationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ScheduledReport["status"] }) =>
      reportService.setScheduleStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.reports.schedules(organizationId) }),
  });
}

export function useRemoveScheduledReport(organizationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => reportService.removeSchedule(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.reports.schedules(organizationId) }),
  });
}
