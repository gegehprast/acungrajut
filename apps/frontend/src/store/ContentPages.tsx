import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import Markdown from "react-markdown"
import { Link, useParams } from "react-router"
import { ButtonLink, Modal, Photo, QueryView } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { useTitle } from "@/lib/hooks"
import { Container, PageHeader } from "./Layout"

export function GalleryPage() {
  useTitle("Galeri")
  const [openId, setOpenId] = useState<string | null>(null)
  const gallery = useQuery({
    queryKey: ["gallery"],
    queryFn: () => unwrap(api.GET("/api/gallery")),
  })
  const open = gallery.data?.find(({ id }) => id === openId)

  return (
    <>
      <PageHeader title="Galeri" />
      <Container>
        <QueryView query={gallery}>
          {(items) => (
            <ul className="columns-2 gap-5 md:columns-3 lg:columns-4 lg:gap-7">
              {items.map(({ id, caption, image }) => (
                <li key={id} className="mb-5 break-inside-avoid lg:mb-7">
                  <button
                    type="button"
                    onClick={() => setOpenId(id)}
                    className="block w-full overflow-hidden rounded-lg border-4 border-secondary transition-colors hover:border-main"
                  >
                    <Photo
                      image={image}
                      sizes="(min-width: 1024px) 20vw, (min-width: 768px) 28vw, 45vw"
                      className="h-auto w-full"
                    />
                    <span className="sr-only">Perbesar {caption}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </QueryView>
      </Container>
      {open && (
        <Modal title={open.caption || "Foto"} onClose={() => setOpenId(null)}>
          <Photo
            image={open.image}
            sizes="90vw"
            className="mx-auto max-h-[70dvh] w-auto rounded-lg"
          />
        </Modal>
      )}
    </>
  )
}

export function ContentPage() {
  const { slug = "" } = useParams()
  const page = useQuery({
    queryKey: ["page", slug],
    queryFn: () =>
      unwrap(api.GET("/api/pages/{slug}", { params: { path: { slug } } })),
  })
  useTitle(page.data?.title)
  return (
    <>
      <PageHeader title={page.data?.title ?? ""}>
        {page.data?.summary}
      </PageHeader>
      <Container className="max-w-2xl">
        <QueryView query={page}>
          {({ body }) => (
            <article className="prose-store text-lg">
              <Markdown>{body}</Markdown>
            </article>
          )}
        </QueryView>
      </Container>
    </>
  )
}

export function NotFoundPage() {
  useTitle("Halaman tidak ditemukan")
  return (
    <>
      <PageHeader title="Halaman tidak ditemukan" />
      <Container className="text-center">
        <p className="text-xl">
          Benangnya putus di sini. Coba lihat{" "}
          <Link
            to="/collection"
            className="font-medium text-main-strong underline underline-offset-4"
          >
            koleksi kami
          </Link>
          .
        </p>
        <ButtonLink to="/" className="mt-6">
          Ke beranda
        </ButtonLink>
      </Container>
    </>
  )
}
