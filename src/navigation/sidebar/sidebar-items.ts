import {
  Banknote,
  BellRing,
  BuildingComplex,
  CarBattery,
  CarIcon,
  FileSignature,
  FileText,
  Handshake,
  LayoutDashboard,
  type LucideIcon,
  MapPinned,
  Package,
  ReceiptText,
  ScrollText,
  Send,
  Server,
  ServerCog,
  Settings,
  ShieldCheck,
  TriangleAlert,
  UserRound,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";

export type NavBadge = "new" | "soon";

export interface NavSubItem {
  id: string;
  title: string;
  url: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
}

interface NavItemBase {
  id: string;
  title: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
}

export interface NavMainLinkItem extends NavItemBase {
  url: string;
  subItems?: never;
}

export interface NavMainParentItem extends NavItemBase {
  subItems: NavSubItem[];
}

export type NavMainItem = NavMainLinkItem | NavMainParentItem;

export interface NavGroup {
  id: number;
  label?: string;
  items: NavMainItem[];
}

/** Menu de l'espace SuperAdmin; les rubriques opérationnelles client restent dans leur espace dédié. */
export const sidebarItems: NavGroup[] = [
  {
    id: 1,
    label: "SuperAdmin",
    items: [
      {
        id: "default",
        title: "Tableau de bord",
        url: "/dashboard/default",
        icon: LayoutDashboard,
      },
      {
        id: "billing",
        title: "Facturation",
        icon: Banknote,
        subItems: [
          { id: "billing-dashboard", title: "Tableau de bord financier", url: "/dashboard/billing" },
          { id: "invoice", title: "Factures", url: "/dashboard/invoice", icon: ReceiptText },
          { id: "payments", title: "Paiements", url: "/dashboard/payments", icon: Wallet },
          { id: "reminders", title: "Relances", url: "/dashboard/reminders", icon: Send },
        ],
      },
      {
        id: "offers-clients",
        title: "Offres & Clients",
        icon: Handshake,
        subItems: [
          { id: "offers", title: "Catalogue des offres", url: "/dashboard/offers", icon: Package },
          { id: "entreprises", title: "Gestion des clients", url: "/dashboard/entreprises", icon: BuildingComplex },
          // Retour de la direction (12/11/2026) : la supervision rejoint la gestion des clients.
          { id: "fleet", title: "Supervision", url: "/dashboard/fleet", icon: MapPinned },
          {
            id: "subscriptions",
            title: "Gestion des souscriptions",
            url: "/dashboard/subscriptions",
            icon: FileSignature,
          },
          { id: "vehicles", title: "Gestion des véhicules", url: "/dashboard/vehicles", icon: CarIcon },
        ],
      },
      {
        id: "alerts",
        title: "Alertes & Notifications",
        icon: BellRing,
        subItems: [
          { id: "alert-center", title: "Centre des alertes", url: "/dashboard/alerts" },
          {
            id: "notification-config",
            title: "Configuration des notifications",
            url: "/dashboard/notifications",
          },
          { id: "sms", title: "Gestion des SMS", url: "/dashboard/sms" },
          { id: "templates", title: "Modèles de notifications", url: "/dashboard/notification-templates" },
        ],
      },
      {
        id: "incidents",
        title: "Gestion des incidents",
        url: "/dashboard/incidents",
        icon: TriangleAlert,
      },
      {
        id: "reports",
        title: "Rapports",
        url: "/dashboard/reports",
        icon: FileText,
      },
      {
        id: "drivers",
        title: "Gestion des conducteurs",
        icon: UsersRound,
        subItems: [
          { id: "driver-list", title: "Liste des conducteurs", url: "/dashboard/driver" },
          { id: "driver-assignments", title: "Affectations", url: "/dashboard/driver/assignments" },
          { id: "driver-activity", title: "Activité & événements", url: "/dashboard/driver/activity" },
          { id: "driver-performance", title: "Performance & scores", url: "/dashboard/driver/performance" },
        ],
      },
      {
        id: "administration",
        title: "Administration & Habilitations",
        icon: ShieldCheck,
        subItems: [
          { id: "users", title: "Utilisateurs SISBM", url: "/dashboard/users?population=platform", icon: Users },
          {
            id: "client-users",
            title: "Utilisateurs clients",
            url: "/dashboard/users?population=clients",
            icon: UsersRound,
          },
          { id: "roles", title: "Rôles et permissions", url: "/dashboard/roles" },
          { id: "audit", title: "Journal d'audit", url: "/dashboard/audit", icon: ScrollText },
          { id: "profile", title: "Mon profil", url: "/dashboard/profile", icon: UserRound },
        ],
      },
      {
        id: "settings",
        title: "Paramètres",
        icon: Settings,
        subItems: [
          { id: "settings-general", title: "Paramètres généraux", url: "/dashboard/settings/general" },
          { id: "channel", title: "Intégrations GPS (Flespi)", url: "/dashboard/channel", icon: Server },
          { id: "device", title: "Trackers", url: "/dashboard/device", icon: CarBattery },
          { id: "group_device", title: "Lots de trackers", url: "/dashboard/group_device", icon: ServerCog },
          { id: "sms-gateway", title: "Passerelle SMS", url: "/dashboard/settings/sms-gateway" },
          { id: "email-settings", title: "Paramètres e-mail", url: "/dashboard/settings/email" },
          { id: "referentials", title: "Référentiels", url: "/dashboard/settings/referentials" },
          { id: "technical", title: "Paramètres techniques", url: "/dashboard/settings/technical" },
        ],
      },
    ],
  },
];
