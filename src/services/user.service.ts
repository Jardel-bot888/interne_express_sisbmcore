import { adminPath, api } from "@/lib/axios";
import { withRoleDisplayName } from "@/lib/roles";
import type { ApiResponse, Paginated } from "@/types/api";
import type { CreateUserPayload, UpdateUserPayload, User, UserDetail, UserListParams } from "@/types/user";

const USER_LIST_PAGE_SIZE = 100;
const USER_LIST_PAGE_BATCH_SIZE = 5;

async function listUsers(params: UserListParams = {}): Promise<Paginated<User>> {
  const { data } = await api.get<Paginated<User>>(adminPath("/users"), { params });
  return { ...data, data: data.data.map((u) => ({ ...u, role: withRoleDisplayName(u.role) })) };
}

async function listAllUsers(params: Omit<UserListParams, "page" | "perPage"> = {}): Promise<User[]> {
  const firstPage = await listUsers({ ...params, page: 1, perPage: USER_LIST_PAGE_SIZE });
  const users = [...firstPage.data];

  for (
    let firstPageToLoad = 2;
    firstPageToLoad <= firstPage.meta.lastPage;
    firstPageToLoad += USER_LIST_PAGE_BATCH_SIZE
  ) {
    const pageNumbers = Array.from(
      { length: Math.min(USER_LIST_PAGE_BATCH_SIZE, firstPage.meta.lastPage - firstPageToLoad + 1) },
      (_, index) => firstPageToLoad + index,
    );
    const pages = await Promise.all(
      pageNumbers.map((page) => listUsers({ ...params, page, perPage: USER_LIST_PAGE_SIZE })),
    );
    users.push(...pages.flatMap((page) => page.data));
  }

  return users;
}

/**
 * Utilisateurs — routes `/admin/users` : comptes de toutes les organisations.
 * Les lignes de liste portent `organization` et `role`.
 */
export const userService = {
  /** GET /admin/users?organizationId=&roleId=&status=&search=&page=&perPage= */
  list: listUsers,

  /** Récupère toutes les pages quand un filtre d'exclusion ne peut pas être appliqué par l'API. */
  listAll: listAllUsers,

  /** GET /admin/users/:id — avec son rôle et son organisation. */
  async get(id: string): Promise<UserDetail> {
    const { data } = await api.get<ApiResponse<UserDetail>>(adminPath(`/users/${id}`));
    return { ...data.data, role: data.data.role && withRoleDisplayName(data.data.role) };
  },

  /**
   * POST /admin/users — `organizationId` obligatoire. Le rôle doit être un
   * rôle système ou un rôle de CETTE organisation (sinon 422).
   */
  async create(payload: CreateUserPayload): Promise<User> {
    const { data } = await api.post<ApiResponse<User>>(adminPath("/users"), payload);
    return data.data;
  },

  /** PATCH /admin/users/:id */
  async update(id: string, payload: UpdateUserPayload): Promise<User> {
    const { data } = await api.patch<ApiResponse<User>>(adminPath(`/users/${id}`), payload);
    return data.data;
  },

  /** POST /admin/users/:id/suspend — révoque aussi tous ses jetons. */
  async suspend(id: string): Promise<User> {
    const { data } = await api.post<ApiResponse<User>>(adminPath(`/users/${id}/suspend`));
    return data.data;
  },

  /** POST /admin/users/:id/activate — lève la suspension et le verrouillage. */
  async activate(id: string): Promise<User> {
    const { data } = await api.post<ApiResponse<User>>(adminPath(`/users/${id}/activate`));
    return data.data;
  },

  /** DELETE /admin/users/:id — suppression logique, impossible sur son propre compte. */
  async remove(id: string): Promise<void> {
    await api.delete(adminPath(`/users/${id}`));
  },
};
