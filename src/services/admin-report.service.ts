import { organizationService } from "@/services/organization.service";
import type { CustomReportModel, ReportHistoryEntry, ScheduledReport } from "@/types/report";

import { reportService } from "./report.service";

const ORGANIZATIONS_PER_PAGE = 100;

export interface AdminReportHistoryEntry extends ReportHistoryEntry {
  organizationName: string;
  organizationCode: string;
}

export interface AdminCustomReportModel extends CustomReportModel {
  organizationName: string;
  organizationCode: string;
}

export interface AdminScheduledReport extends ScheduledReport {
  organizationName: string;
  organizationCode: string;
}

export interface AdminReportDashboardData {
  organizations: Array<{ id: string; name: string; code: string }>;
  history: AdminReportHistoryEntry[];
  models: AdminCustomReportModel[];
  schedules: AdminScheduledReport[];
}

export const adminReportService = {
  async dashboard(): Promise<AdminReportDashboardData> {
    const firstPage = await organizationService.list({ page: 1, perPage: ORGANIZATIONS_PER_PAGE });
    const remainingPages = await Promise.all(
      Array.from({ length: Math.max(0, firstPage.meta.lastPage - 1) }, (_, index) =>
        organizationService.list({ page: index + 2, perPage: ORGANIZATIONS_PER_PAGE }),
      ),
    );
    const organizations = [firstPage, ...remainingPages].flatMap((page) => page.data);

    const clientReports = await Promise.all(
      organizations.map(async (organization) => {
        const [history, models, schedules] = await Promise.all([
          reportService.history(organization.id),
          reportService.models(organization.id),
          reportService.schedules(organization.id),
        ]);
        const client = {
          organizationName: organization.name,
          organizationCode: organization.code,
        };

        return {
          history: history.map((entry) => ({ ...entry, ...client })),
          models: models.map((model) => ({ ...model, ...client })),
          schedules: schedules.map((schedule) => ({ ...schedule, ...client })),
        };
      }),
    );

    return {
      organizations: organizations.map(({ id, name, code }) => ({ id, name, code })),
      history: clientReports.flatMap((client) => client.history),
      models: clientReports.flatMap((client) => client.models),
      schedules: clientReports.flatMap((client) => client.schedules),
    };
  },
};
