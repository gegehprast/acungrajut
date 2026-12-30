import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import Markdown from "react-markdown"
import { Link, useNavigate, useParams } from "react-router"
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Checkbox,
  ErrorMessage,
  FieldErrorProvider,
  Input,
  QueryView,
  Textarea,
} from "@/components/ui"
import { ApiError, api, type Schemas, unwrap } from "@/lib/api"
import { formatDate, slugify } from "@/lib/format"
import { showToast } from "@/lib/toast"
import { AdminHeader, Card, DeleteButton, Table, toNumber } from "./parts"

type Page = Schemas["Page"]

const usePages = () =>
  useQuery({
    queryKey: ["admin", "pages"],
    queryFn: () => unwrap(api.GET("/api/admin/pages")),
  })

export function PagesPage() {
  const pages = usePages()
  return (
    <>
      <AdminHeader title="Halaman">
        <ButtonLink to="/admin/pages/new">Tambah halaman</ButtonLink>
      </AdminHeader>
      <QueryView query={pages}>
        {(items) => (
          <Table
            head={["Judul", "Alamat web", "Diubah", "Status"]}
            empty={items.length === 0 && "Belum ada halaman."}
          >
            {items.map((page) => (
              <tr key={page.id} className="hover:bg-blush/60">
                <td>
                  <Link
                    to={`/admin/pages/${page.id}`}
                    className="font-medium text-main-strong hover:underline"
                  >
                    {page.title}
                  </Link>
                </td>
                <td>/pages/{page.slug}</td>
                <td className="whitespace-nowrap">
                  {formatDate(page.updatedAt)}
                </td>
                <td>
                  <Badge tone={page.published ? "green" : "neutral"}>
                    {page.published ? "Terbit" : "Draf"}
                  </Badge>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </QueryView>
    </>
  )
}

export function PageEditor() {
  const { id } = useParams()
  const pages = usePages()
  if (id === "new") return <Editor key="new" page={null} />
  return (
    <QueryView query={pages}>
      {(items) => {
        const page = items.find((item) => item.id === id)
        if (!page) {
          return (
            <ErrorMessage error={new ApiError("Halaman ini tidak ada", 404)} />
          )
        }
        return <Editor key={page.id} page={page} />
      }}
    </QueryView>
  )
}

function Editor({ page }: { page: Page | null }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const [slugEdited, setSlugEdited] = useState(page !== null)
  const [draft, setDraft] = useState({
    title: page?.title ?? "",
    slug: page?.slug ?? "",
    summary: page?.summary ?? "",
    body: page?.body ?? "",
    published: page?.published ?? false,
    position: String(page?.position ?? 0),
  })
  const set = (change: Partial<typeof draft>) =>
    setDraft((current) => ({ ...current, ...change }))

  async function finish() {
    navigate("/admin/pages")
    client.invalidateQueries({ queryKey: ["admin", "pages"] })
    client.invalidateQueries({ queryKey: ["storefront"] })
    client.invalidateQueries({ queryKey: ["page"] })
  }

  const save = useMutation({
    mutationFn: () => {
      const body = { ...draft, position: toNumber(draft.position) }
      return unwrap(
        page
          ? api.PUT("/api/admin/pages/{id}", {
              params: { path: { id: page.id } },
              body,
            })
          : api.POST("/api/admin/pages", { body }),
      )
    },
    onSuccess: () => {
      showToast("Halaman sudah disimpan")
      return finish()
    },
  })

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate()
      }}
    >
      <AdminHeader
        title={page?.title ?? "Halaman baru"}
        back={{ to: "/admin/pages", label: "Halaman" }}
      >
        <Button type="submit" busy={save.isPending}>
          Simpan halaman
        </Button>
      </AdminHeader>
      <FieldErrorProvider error={save.error}>
        {save.error && <Alert className="mb-6">{save.error.message}</Alert>}
        <div className="grid gap-6 xl:grid-cols-2">
          <Card className="space-y-5">
            <Input
              label="Judul"
              name="title"
              value={draft.title}
              onChange={({ target }) =>
                set({
                  title: target.value,
                  ...(!slugEdited && { slug: slugify(target.value) }),
                })
              }
            />
            <Input
              label="Alamat web"
              name="slug"
              value={draft.slug}
              hint={`/pages/${draft.slug}`}
              onChange={({ target }) => {
                setSlugEdited(true)
                set({ slug: target.value })
              }}
            />
            <Input
              label="Ringkasan"
              name="summary"
              value={draft.summary}
              hint="Tampil di bawah judul dan di hasil pencarian"
              onChange={({ target }) => set({ summary: target.value })}
            />
            <Textarea
              label="Teks"
              name="body"
              rows={16}
              value={draft.body}
              hint="Markdown: ## judul, **tebal**, [tautan](https://...), - daftar"
              onChange={({ target }) => set({ body: target.value })}
            />
            <Input
              label="Urutan di kaki halaman"
              name="position"
              type="number"
              min={0}
              value={draft.position}
              onChange={({ target }) => set({ position: target.value })}
            />
            <Checkbox
              label="Terbitkan"
              checked={draft.published}
              onChange={({ target }) => set({ published: target.checked })}
            />
            {page && (
              <DeleteButton
                what={page.title}
                onDelete={async () => {
                  await unwrap(
                    api.DELETE("/api/admin/pages/{id}", {
                      params: { path: { id: page.id } },
                    }),
                  )
                  await finish()
                }}
              />
            )}
          </Card>
          <Card title="Pratinjau" className="h-fit xl:sticky xl:top-8">
            <article className="prose-store">
              <Markdown>{draft.body || "*Belum ada tulisan*"}</Markdown>
            </article>
          </Card>
        </div>
      </FieldErrorProvider>
    </form>
  )
}
