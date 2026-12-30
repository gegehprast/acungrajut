import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { Badge, Button, Modal, Pagination, QueryView } from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import { formatDate, formatPrice } from "@/lib/format"
import { showError, showToast } from "@/lib/toast"
import { formatPhone } from "@/lib/whatsapp"
import {
  AdminHeader,
  CustomerMessage,
  FilterTabs,
  SearchBox,
  Table,
  useListParams,
} from "./parts"

type User = Schemas["AdminUser"]
type Role = User["role"]

const roles: Record<Role, string> = {
  customer: "Pelanggan",
  staff: "Staf",
  admin: "Admin",
}
const isRole = (value: string): value is Role => value in roles

export function UsersPage({ me }: { me: Schemas["Me"] }) {
  const client = useQueryClient()
  const list = useListParams("role")
  const query = {
    page: list.page,
    ...(list.search && { search: list.search }),
    ...(isRole(list.filter) && { role: list.filter }),
  }
  const users = useQuery({
    queryKey: ["admin", "users", query],
    queryFn: () => unwrap(api.GET("/api/admin/users", { params: { query } })),
    placeholderData: keepPreviousData,
  })
  const update = useMutation({
    mutationFn: ({ id, role, disabled }: User) =>
      unwrap(
        api.PUT("/api/admin/users/{id}", {
          params: { path: { id } },
          body: { role, disabled },
        }),
      ),
    onSuccess: (_, user) => showToast(`${user.name} sudah diperbarui`),
    onError: showError,
    onSettled: () => client.invalidateQueries({ queryKey: ["admin", "users"] }),
  })

  const passwordLink = useMutation({
    mutationFn: ({ id }: User) =>
      unwrap(
        api.POST("/api/admin/users/{id}/password-link", {
          params: { path: { id } },
        }),
      ),
    onError: showError,
  })

  return (
    <>
      <AdminHeader title="Pengguna" />
      {passwordLink.data && (
        <Modal title="Kata sandi baru" onClose={passwordLink.reset}>
          <p className="mb-5">
            Dengan tautan ini {passwordLink.variables.name} bisa membuat kata
            sandi baru. Berlaku sekali, selama 24 jam. Kirim hanya ke orangnya
            sendiri.
          </p>
          <CustomerMessage
            phone={passwordLink.variables.phone ?? ""}
            text={`Halo ${passwordLink.variables.name}, buka tautan ini untuk membuat kata sandi baru. Tautan hanya bisa dipakai sekali dan berlaku selama 24 jam.\n\n${passwordLink.data.url}`}
          />
        </Modal>
      )}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <FilterTabs
          value={list.filter}
          onChange={list.setFilter}
          options={[
            { value: "", label: "Semua" },
            { value: "customer", label: "Pelanggan" },
            { value: "staff", label: "Staf" },
            { value: "admin", label: "Admin" },
          ]}
        />
        <SearchBox
          value={list.search}
          onChange={list.setSearch}
          placeholder="Nama atau WhatsApp"
        />
      </div>
      <p className="mb-5 max-w-prose text-ink-soft">
        Staf bisa mengelola pesanan, barang, dan isi situs. Halaman ini dan
        pengaturan hanya bisa dibuka admin.
      </p>
      <QueryView query={users}>
        {({ items, total, page, pageSize }) => (
          <>
            <Table
              head={["Nama", "Sejak", "Pesanan", "Total belanja", "Peran", ""]}
              empty={items.length === 0 && "Tidak ada siapa-siapa di sini."}
            >
              {items.map((user) => (
                <tr key={user.id}>
                  <td>
                    <span className="font-medium">{user.name}</span>{" "}
                    {user.disabled && <Badge tone="red">Nonaktif</Badge>}
                    <span className="block text-ink-soft text-sm">
                      {user.phone ? formatPhone(user.phone) : user.email}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    {formatDate(user.createdAt)}
                  </td>
                  <td>{user.orderCount}</td>
                  <td className="whitespace-nowrap">
                    {formatPrice(user.totalSpent)}
                  </td>
                  <td>
                    <select
                      aria-label={`Peran ${user.name}`}
                      value={user.role}
                      disabled={user.id === me.id || update.isPending}
                      onChange={({ target }) =>
                        update.mutate({ ...user, role: target.value as Role })
                      }
                      className="rounded-lg border-2 border-secondary bg-white px-2 py-1 disabled:opacity-60"
                    >
                      {Object.entries(roles).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="space-x-2 whitespace-nowrap text-right">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={passwordLink.isPending}
                      onClick={() => passwordLink.mutate(user)}
                    >
                      Kata sandi baru
                    </Button>
                    {user.id !== me.id && (
                      <Button
                        variant={user.disabled ? "secondary" : "danger"}
                        size="sm"
                        disabled={update.isPending}
                        onClick={() =>
                          update.mutate({ ...user, disabled: !user.disabled })
                        }
                      >
                        {user.disabled ? "Aktifkan" : "Nonaktifkan"}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination
              {...{ page, pageSize, total }}
              onChange={list.setPage}
            />
          </>
        )}
      </QueryView>
    </>
  )
}
