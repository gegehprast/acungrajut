import { useQuery } from "@tanstack/react-query"
import { ButtonLink, QueryView } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { useStorefront, useTitle } from "@/lib/hooks"
import { Banner } from "./Banner"
import { Container } from "./Layout"
import { ProductGrid } from "./ProductCard"
import { WaveUpper } from "./Waves"

const waysToOrder = [
  {
    title: "Pesan apa adanya",
    text: "Suka salah satu karya kami? Masukkan ke keranjang, dan kami siapkan atau rajut lagi untuk Anda.",
    to: "/collection",
    action: "Lihat koleksi",
  },
  {
    title: "Minta penyesuaian",
    text: "Buka barang yang Anda suka, lalu minta warna, ukuran, atau detail yang berbeda.",
    to: "/collection",
    action: "Pilih barang",
  },
  {
    title: "Buat dari nol",
    text: "Ceritakan ide Anda dan kirim foto contoh. Kami balas dengan penawaran harga.",
    to: "/custom",
    action: "Pesan custom",
  },
]

const heroButton = "md:min-h-13 md:px-7 md:text-lg"

export function HomePage() {
  useTitle("")
  const store = useStorefront().data?.store
  const home = useQuery({
    queryKey: ["home"],
    queryFn: () => unwrap(api.GET("/api/home")),
  })

  return (
    <>
      <section className="relative h-[100svh] max-h-[1100px] min-h-[780px] lg:min-h-[640px] w-full overflow-hidden bg-main-light">
        <Banner slides={home.data?.slides ?? []} />
        <Container className="relative flex h-full items-start pt-20 text-white md:pt-28 lg:items-center lg:pt-0 lg:pb-24">
          <div className="max-w-sm md:max-w-md xl:max-w-xl">
            <h1 className="font-semibold text-4xl leading-tight max-[379px]:text-3xl md:text-5xl xl:text-6xl xl:leading-tight">
              {store?.heroTitle}
            </h1>
            <p className="mt-4 max-w-md text-lg md:text-xl">
              {store?.heroText}
            </p>
            <div className="mt-5 flex flex-wrap gap-3 md:mt-7">
              <ButtonLink to="/custom" variant="light" className={heroButton}>
                Pesan custom
              </ButtonLink>
              <ButtonLink
                to="/collection"
                variant="outline"
                className={heroButton}
              >
                Lihat koleksi
              </ButtonLink>
            </div>
          </div>
        </Container>
      </section>

      <section className="relative -mt-px">
        {/* The wave is too low on small screens to hold the title */}
        <div className="absolute inset-x-0 top-0 -z-10 h-16 bg-main md:hidden" />
        <WaveUpper className="absolute inset-x-0 top-[63px] -z-10 md:top-0" />
        <h2 className="pt-2 pb-8 text-center font-semibold text-4xl text-white md:pb-10 md:text-6xl">
          Pernah kami buat
        </h2>
        <Container>
          <QueryView query={home}>
            {({ featured }) => <ProductGrid products={featured} />}
          </QueryView>
          <div className="mt-16 text-center">
            <ButtonLink to="/collection" variant="secondary" size="lg">
              Lihat semua karya
            </ButtonLink>
          </div>
        </Container>
      </section>

      <Container className="mt-24">
        <h2 className="mb-8 font-semibold text-3xl md:text-4xl">
          Mau pesan yang seperti apa?
        </h2>
        <ul className="grid gap-x-12 gap-y-10 md:grid-cols-3">
          {waysToOrder.map(({ title, text, to, action }) => (
            <li
              key={title}
              className="flex flex-col items-start border-secondary border-t-4 pt-5"
            >
              <h3 className="font-semibold text-2xl">{title}</h3>
              <p className="mt-2 mb-5 text-lg">{text}</p>
              <ButtonLink to={to} variant="secondary" className="mt-auto">
                {action}
              </ButtonLink>
            </li>
          ))}
        </ul>
      </Container>
    </>
  )
}
