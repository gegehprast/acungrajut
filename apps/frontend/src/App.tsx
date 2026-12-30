import { QueryClientProvider } from "@tanstack/react-query"
import {
  createBrowserRouter,
  Outlet,
  RouterProvider,
  ScrollRestoration,
  useRouteError,
} from "react-router"
import { Loading, Toasts } from "@/components/ui"
import { queryClient } from "@/lib/api"
import { AccountPage } from "@/store/AccountPage"
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from "@/store/AuthPages"
import { CartPage } from "@/store/CartPage"
import { CheckoutPage } from "@/store/CheckoutPage"
import { CollectionPage } from "@/store/CollectionPage"
import { ContactPage } from "@/store/ContactPage"
import { ContentPage, GalleryPage, NotFoundPage } from "@/store/ContentPages"
import { CustomPage, CustomRequestPage } from "@/store/CustomPages"
import { HomePage } from "@/store/HomePage"
import { StoreLayout } from "@/store/Layout"
import { OrderPage } from "@/store/OrderPage"
import { ProductPage } from "@/store/ProductPage"

function Root() {
  return (
    <>
      <ScrollRestoration
        getKey={(location) => location.pathname + location.search}
      />
      <Outlet />
      <Toasts />
    </>
  )
}

/** Also shown when a new release removed a chunk that this tab still wants */
function CrashPage() {
  console.error(useRouteError())
  return (
    <div className="mx-auto max-w-md px-4 py-32 text-center">
      <h1 className="font-semibold text-3xl">Terjadi kesalahan</h1>
      <p className="mt-3">Biasanya cukup dengan memuat ulang halaman.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-6 rounded-lg bg-main-strong px-5 py-2.5 font-semibold text-white"
      >
        Muat ulang
      </button>
    </div>
  )
}

const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <CrashPage />,
    hydrateFallbackElement: <Loading className="py-60" />,
    children: [
      {
        element: <StoreLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: "collection", element: <CollectionPage /> },
          { path: "products/:slug", element: <ProductPage /> },
          { path: "custom", element: <CustomPage /> },
          { path: "custom/:number", element: <CustomRequestPage /> },
          { path: "gallery", element: <GalleryPage /> },
          { path: "contact", element: <ContactPage /> },
          { path: "pages/:slug", element: <ContentPage /> },
          { path: "cart", element: <CartPage /> },
          { path: "checkout", element: <CheckoutPage /> },
          { path: "orders/:number", element: <OrderPage /> },
          { path: "login", element: <LoginPage /> },
          { path: "register", element: <RegisterPage /> },
          { path: "forgot-password", element: <ForgotPasswordPage /> },
          { path: "reset-password", element: <ResetPasswordPage /> },
          { path: "account", element: <AccountPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
      {
        // Loaded on demand, so customers never download the admin panel
        path: "admin/*",
        lazy: async () => {
          const { AdminApp } = await import("@/admin/AdminApp")
          return { Component: AdminApp }
        },
      },
    ],
  },
])

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}
