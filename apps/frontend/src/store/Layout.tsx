import { type FormEvent, type ReactNode, useState } from "react"
import { Link, NavLink, Outlet, useNavigate } from "react-router"
import { Icon } from "@/components/icons"
import { Modal } from "@/components/ui"
import { useCart, useSession, useStorefront } from "@/lib/hooks"
import { Logo } from "./Logo"
import { WaveLower, WaveUpper } from "./Waves"

const links = [
  { to: "/collection", label: "Koleksi" },
  { to: "/custom", label: "Pesan Custom" },
  { to: "/gallery", label: "Galeri" },
  { to: "/contact", label: "Kontak" },
]

export function StoreLayout() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <a
        href="#content"
        className="sr-only z-50 rounded-lg bg-white px-4 py-2 focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Langsung ke isi
      </a>
      <Nav />
      <main id="content" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

const iconButton =
  "relative flex size-11 items-center justify-center rounded-full hover:bg-white/15"

function Nav() {
  const { data: cart } = useCart()
  const { data: session } = useSession()
  const [panel, setPanel] = useState<"menu" | "search" | null>(null)
  const count = cart?.count ?? 0
  const accountLink = session?.user ? "/account" : "/login"

  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <div className="mx-auto flex h-16 w-11/12 items-center justify-between gap-4 text-white md:h-24 lg:h-32 lg:w-10/12">
        <button
          type="button"
          aria-label="Menu"
          className={`${iconButton} -ml-2.5 lg:hidden`}
          onClick={() => setPanel("menu")}
        >
          <Icon name="menu" className="size-7" strokeWidth={3} />
        </button>

        <Link
          to="/"
          className="aspect-[16/3.6] w-full max-w-[170px] md:max-w-[220px] xl:max-w-[260px] 2xl:max-w-[320px]"
        >
          <Logo />
        </Link>

        <nav className="flex items-center gap-1 font-medium text-lg xl:text-xl 2xl:text-2xl">
          {links.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className="hidden rounded-lg px-3 py-1.5 decoration-4 underline-offset-8 hover:underline aria-[current=page]:underline lg:block xl:px-4 whitespace-nowrap"
            >
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            aria-label="Cari"
            className={iconButton}
            onClick={() => setPanel("search")}
          >
            <Icon name="search" className="size-6" strokeWidth={3} />
          </button>
          <Link
            to={accountLink}
            aria-label={session?.user ? "Akun Anda" : "Masuk"}
            className={`${iconButton} max-sm:hidden`}
          >
            <Icon name="user" className="size-6" strokeWidth={2.5} />
          </Link>
          <Link
            to="/cart"
            aria-label={`Keranjang, ${count} barang`}
            className={iconButton}
          >
            <Icon name="bag" className="size-6" strokeWidth={2.5} />
            {count > 0 && (
              <span className="absolute top-0 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-main-dark text-xs">
                {count}
              </span>
            )}
          </Link>
        </nav>
      </div>

      {panel === "search" && (
        <Modal title="Cari" onClose={() => setPanel(null)}>
          <SearchForm onDone={() => setPanel(null)} />
        </Modal>
      )}
      {panel === "menu" && (
        <Modal title="Menu" onClose={() => setPanel(null)}>
          <ul className="space-y-1 text-xl">
            {[
              { to: "/", label: "Beranda" },
              ...links,
              {
                to: accountLink,
                label: session?.user ? "Akun Anda" : "Masuk",
              },
            ].map(({ to, label }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="block rounded-lg px-3 py-2.5 hover:bg-blush"
                  onClick={() => setPanel(null)}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </header>
  )
}

function SearchForm({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const search = String(new FormData(event.currentTarget).get("search"))
    navigate(`/collection?${new URLSearchParams({ search })}`)
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        type="search"
        name="search"
        aria-label="Cari barang"
        placeholder="Tas, topi, biru..."
        className="w-full rounded-lg border-2 border-secondary px-3.5 py-2.5"
      />
      <button
        type="submit"
        aria-label="Cari"
        className="rounded-lg bg-main-strong px-4 text-white hover:bg-main-dark"
      >
        <Icon name="search" strokeWidth={3} />
      </button>
    </form>
  )
}

/** Page top with the title, running into the wave */
export function PageHeader({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) {
  return (
    <div className="relative mb-6 md:mb-10">
      <div className="bg-main px-4 pt-20 pb-2 text-center md:pt-28 lg:pt-34">
        <h1 className="font-semibold text-4xl text-white md:text-6xl">
          {title}
        </h1>
        {children && (
          <div className="mx-auto mt-3 max-w-xl text-balance text-blush text-lg">
            {children}
          </div>
        )}
      </div>
      <WaveUpper className="-mt-px" />
    </div>
  )
}

export const Container = ({
  className = "",
  children,
}: {
  className?: string
  children: ReactNode
}) => (
  <div className={`mx-auto w-11/12 lg:w-10/12 ${className}`}>{children}</div>
)

function Footer() {
  const { data } = useStorefront()
  if (!data) return null
  const { store, categories, pages } = data
  const heading = "mb-3 text-lg font-semibold text-white"
  const link = "underline-offset-4 hover:text-white hover:underline"

  return (
    <footer className="mt-16">
      <WaveLower className="-mb-px" />
      <div className="bg-main pt-4 pb-10 text-secondary">
        <Container className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="max-w-xs">
            <div className="aspect-[16/3.6] w-48">
              <Logo />
            </div>
            <p className="mt-4">{store.metaDescription}</p>
          </div>
          <nav aria-labelledby="footer-shop">
            <h2 id="footer-shop" className={heading}>
              Belanja
            </h2>
            <ul className="space-y-2">
              {categories
                .filter(({ productCount }) => productCount > 0)
                .map(({ slug, name }) => (
                  <li key={slug}>
                    <Link className={link} to={`/collection?category=${slug}`}>
                      {name}
                    </Link>
                  </li>
                ))}
              <li>
                <Link className={link} to="/custom">
                  Pesan Custom
                </Link>
              </li>
            </ul>
          </nav>
          <nav aria-labelledby="footer-info">
            <h2 id="footer-info" className={heading}>
              Informasi
            </h2>
            <ul className="space-y-2">
              {pages.map(({ slug, title }) => (
                <li key={slug}>
                  <Link className={link} to={`/pages/${slug}`}>
                    {title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <h2 className={heading}>Hubungi kami</h2>
            <ContactLinks className={link} />
          </div>
        </Container>
      </div>
    </footer>
  )
}

export function ContactLinks({
  className = "",
  withForm = true,
}: {
  className?: string
  /** Also link to the contact form */
  withForm?: boolean
}) {
  const store = useStorefront().data?.store
  if (!store) return null
  return (
    <ul className="space-y-2">
      {store.whatsapp && (
        <li>
          <a className={className} href={`https://wa.me/${store.whatsapp}`}>
            WhatsApp
          </a>
        </li>
      )}
      {store.instagram && (
        <li>
          <a
            className={className}
            href={`https://instagram.com/${store.instagram}`}
          >
            @{store.instagram}
          </a>
        </li>
      )}
      {store.email && (
        <li>
          <a className={className} href={`mailto:${store.email}`}>
            {store.email}
          </a>
        </li>
      )}
      {withForm && (
        <li>
          <Link className={className} to="/contact">
            Kirim pesan
          </Link>
        </li>
      )}
      {store.address && (
        <li className="whitespace-pre-line pt-1">{store.address}</li>
      )}
    </ul>
  )
}
