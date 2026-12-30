import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import Markdown from "react-markdown"
import { Link, useParams } from "react-router"
import {
  Alert,
  Button,
  ButtonLink,
  Form,
  Input,
  Modal,
  Photo,
  QueryView,
  Textarea,
} from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { useSession, useStorefront, useTitle } from "@/lib/hooks"
import { ContactLinks, Container, PageHeader } from "./Layout"

export function GalleryPage() {
  useTitle("Gallery")
  const [openId, setOpenId] = useState<string | null>(null)
  const gallery = useQuery({
    queryKey: ["gallery"],
    queryFn: () => unwrap(api.GET("/api/gallery")),
  })
  const open = gallery.data?.find(({ id }) => id === openId)

  return (
    <>
      <PageHeader title="Gallery" />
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
                    <span className="sr-only">Enlarge {caption}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </QueryView>
      </Container>
      {open && (
        <Modal title={open.caption || "Photo"} onClose={() => setOpenId(null)}>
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

export function ContactPage() {
  useTitle("Contact")
  const user = useSession().data?.user
  const store = useStorefront().data?.store
  const address = store?.address
  const hasLinks =
    address || store?.whatsapp || store?.instagram || store?.email
  const [sent, setSent] = useState(false)

  return (
    <>
      <PageHeader title="Contact">
        Questions about a bag, or an idea for a custom one? Write to us.
      </PageHeader>
      <Container className="grid max-w-4xl gap-12 md:grid-cols-[1fr_240px]">
        {sent ? (
          <Alert tone="info" className="h-fit text-lg">
            Thank you for your message! We will reply by email.
          </Alert>
        ) : (
          <Form
            // Refill once the session is known
            key={user?.id}
            className="space-y-5"
            onSubmit={async ({ name = "", email = "", body = "" }) => {
              await unwrap(
                api.POST("/api/contact", { body: { name, email, body } }),
              )
              setSent(true)
            }}
          >
            {(busy) => (
              <>
                <Input
                  label="Name"
                  name="name"
                  autoComplete="name"
                  defaultValue={user?.name}
                />
                <Input
                  label="Email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  defaultValue={user?.email}
                />
                <Textarea label="Message" name="body" rows={6} />
                <Button type="submit" size="lg" busy={busy}>
                  Send message
                </Button>
              </>
            )}
          </Form>
        )}
        <aside className={hasLinks ? "" : "hidden"}>
          <h2 className="mb-3 font-semibold text-xl">
            {address ? "Find us" : "Elsewhere"}
          </h2>
          <ContactLinks
            withForm={false}
            className="font-medium text-main-strong underline underline-offset-4"
          />
        </aside>
      </Container>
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
  useTitle("Page not found")
  return (
    <>
      <PageHeader title="Page not found" />
      <Container className="text-center">
        <p className="text-xl">
          This page has unravelled. Try the{" "}
          <Link
            to="/collection"
            className="font-medium text-main-strong underline underline-offset-4"
          >
            collection
          </Link>{" "}
          instead.
        </p>
        <ButtonLink to="/" className="mt-6">
          Go to the home page
        </ButtonLink>
      </Container>
    </>
  )
}
