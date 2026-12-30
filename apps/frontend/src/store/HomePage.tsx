import { useQuery } from "@tanstack/react-query"
import { ButtonLink, QueryView } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { useStorefront, useTitle } from "@/lib/hooks"
import { Banner } from "./Banner"
import { Container } from "./Layout"
import { ProductGrid } from "./ProductCard"
import { WaveUpper } from "./Waves"

export function HomePage() {
  useTitle("")
  const store = useStorefront().data?.store
  const home = useQuery({
    queryKey: ["home"],
    queryFn: () => unwrap(api.GET("/api/home")),
  })

  return (
    <>
      <section className="relative h-[100svh] max-h-[1100px] min-h-[600px] w-full overflow-hidden bg-secondary">
        <Banner slides={home.data?.slides ?? []} />
        <Container className="relative flex h-full items-start pt-20 md:items-center md:pt-0 md:pb-24">
          <div className="max-w-sm md:max-w-md xl:max-w-xl">
            <h1 className="font-semibold text-4xl leading-tight md:text-5xl xl:text-6xl xl:leading-tight">
              {store?.heroTitle}
            </h1>
            <p className="mt-4 max-w-md text-lg md:text-xl">
              {store?.heroText}
            </p>
            <ButtonLink to="/collection" size="lg" className="mt-5 md:mt-7">
              See the collection
            </ButtonLink>
          </div>
        </Container>
      </section>

      <section className="relative -mt-px">
        {/* The wave is too low on small screens to hold the title */}
        <div className="absolute inset-x-0 top-0 -z-10 h-16 bg-main md:hidden" />
        <WaveUpper className="absolute inset-x-0 top-[63px] -z-10 md:top-0" />
        <h2 className="pt-2 pb-8 text-center font-semibold text-5xl text-white drop-shadow-main md:pb-10 md:text-7xl">
          Featured
        </h2>
        <Container>
          <QueryView query={home}>
            {({ featured }) => <ProductGrid products={featured} />}
          </QueryView>
          <div className="mt-16 text-center">
            <ButtonLink to="/collection" variant="secondary" size="lg">
              See all bags
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  )
}
