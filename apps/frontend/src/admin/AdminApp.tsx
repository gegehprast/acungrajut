import { useState } from "react"
import { Link, Navigate, NavLink, Route, Routes } from "react-router"
import { Icon, type IconName } from "@/components/icons"
import { ErrorMessage, Loading } from "@/components/ui"
import type { Schemas } from "@/lib/api"
import { useLogout, useSession, useTitle } from "@/lib/hooks"
import { CategoriesPage } from "./CategoriesPage"
import { CustomRequestPage, CustomRequestsPage } from "./CustomRequests"
import { DashboardPage } from "./DashboardPage"
import { MediaPage } from "./MediaPage"
import { MessagesPage } from "./MessagesPage"
import { OrderPage } from "./OrderPage"
import { OrdersPage } from "./OrdersPage"
import { PageEditor, PagesPage } from "./PagesPage"
import { ProductEditor } from "./ProductEditor"
import { ProductsPage } from "./ProductsPage"
import { SettingsPage } from "./SettingsPage"
import { ShippingPage } from "./ShippingPage"
import { StorePhotosPage } from "./StorePhotosPage"
import { UsersPage } from "./UsersPage"
import { useLiveEvents } from "./useLiveEvents"
import { VouchersPage } from "./VouchersPage"

interface NavItem {
  to: string
  label: string
  icon: IconName
  adminOnly?: boolean
}

const groups: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Toko",
    items: [
      { to: "/admin", label: "Dasbor", icon: "chart" },
      { to: "/admin/orders", label: "Pesanan", icon: "bag" },
      { to: "/admin/custom", label: "Permintaan custom", icon: "pencil" },
      { to: "/admin/products", label: "Barang", icon: "box" },
      { to: "/admin/categories", label: "Kategori", icon: "grid" },
      { to: "/admin/vouchers", label: "Voucher", icon: "tag" },
      { to: "/admin/shipping", label: "Pengiriman", icon: "truck" },
    ],
  },
  {
    title: "Isi situs",
    items: [
      { to: "/admin/photos", label: "Banner & galeri", icon: "image" },
      { to: "/admin/pages", label: "Halaman", icon: "page" },
      { to: "/admin/media", label: "Foto", icon: "image" },
      { to: "/admin/messages", label: "Pesan", icon: "mail" },
    ],
  },
  {
    title: "Kelola",
    items: [
      { to: "/admin/users", label: "Pengguna", icon: "user", adminOnly: true },
      {
        to: "/admin/settings",
        label: "Pengaturan",
        icon: "settings",
        adminOnly: true,
      },
    ],
  },
]

export function AdminApp() {
  useTitle("Admin")
  const { data, error, refetch } = useSession()
  if (error) return <ErrorMessage error={error} retry={refetch} />
  if (!data) return <Loading className="py-60" />
  if (!data.user || data.user.role === "customer") {
    return <Navigate to={data.user ? "/" : "/login?next=/admin"} replace />
  }
  return <Panel user={data.user} />
}

function Panel({ user }: { user: Schemas["Me"] }) {
  useLiveEvents()
  const isAdmin = user.role === "admin"
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <Sidebar user={user} />
      <main className="min-w-0 px-4 py-6 md:px-8 lg:py-8">
        <Routes>
          <Route index element={<DashboardPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:number" element={<OrderPage />} />
          <Route path="custom" element={<CustomRequestsPage />} />
          <Route path="custom/:number" element={<CustomRequestPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/:id" element={<ProductEditor />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="vouchers" element={<VouchersPage />} />
          <Route path="shipping" element={<ShippingPage />} />
          <Route path="photos" element={<StorePhotosPage />} />
          <Route path="pages" element={<PagesPage />} />
          <Route path="pages/:id" element={<PageEditor />} />
          <Route path="media" element={<MediaPage />} />
          <Route path="messages" element={<MessagesPage />} />
          {isAdmin && (
            <>
              <Route path="users" element={<UsersPage me={user} />} />
              <Route path="settings" element={<SettingsPage />} />
            </>
          )}
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  )
}

function Sidebar({ user }: { user: Schemas["Me"] }) {
  const [open, setOpen] = useState(false)
  const logout = useLogout()
  const link =
    "flex items-center gap-3 rounded-lg px-3 py-2 font-medium hover:bg-secondary/40 aria-[current=page]:bg-main-strong aria-[current=page]:text-white"

  return (
    <aside className="border-secondary bg-blush max-lg:border-b-2 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-r-2">
      <div className="flex items-center justify-between px-5 py-4 lg:py-6">
        <Link to="/admin" className="font-semibold text-xl">
          Acung Rajut
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-label="Menu"
          className="lg:hidden"
          onClick={() => setOpen(!open)}
        >
          <Icon name={open ? "close" : "menu"} className="size-7" />
        </button>
      </div>
      <nav
        aria-label="Admin"
        className={`px-3 pb-5 ${open ? "" : "max-lg:hidden"}`}
      >
        {groups.map(({ title, items }) => {
          const visible = items.filter(
            ({ adminOnly }) => !adminOnly || user.role === "admin",
          )
          if (visible.length === 0) return null
          return (
            <div key={title} className="mb-5">
              <p className="mb-1 px-3 text-ink-soft text-sm">{title}</p>
              <ul className="space-y-0.5">
                {visible.map(({ to, label, icon }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={to === "/admin"}
                      className={link}
                      onClick={() => setOpen(false)}
                    >
                      <Icon name={icon} />
                      {label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
        <div className="border-secondary border-t-2 pt-4">
          <p className="mb-1 truncate px-3 text-ink-soft text-sm">
            {user.email}
          </p>
          <Link to="/" className={link}>
            <Icon name="external" />
            Lihat toko
          </Link>
          <button
            type="button"
            className={`${link} w-full`}
            onClick={() => logout.mutate()}
          >
            <Icon name="left" />
            Keluar
          </button>
        </div>
      </nav>
    </aside>
  )
}
