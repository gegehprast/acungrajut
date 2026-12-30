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
      <AdminHeader title="Pages">
        <ButtonLink to="/admin/pages/new">Add a page</ButtonLink>
      </AdminHeader>
      <QueryView query={pages}>
        {(items) => (
          <Table
            head={["Title", "Web address", "Changed", "Status"]}
            empty={items.length === 0 && "No pages yet."}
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
                    {page.published ? "Published" : "Draft"}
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
          return <ErrorMessage error={new ApiError("No such page", 404)} />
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
      showToast("The page was saved")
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
        title={page?.title ?? "New page"}
        back={{ to: "/admin/pages", label: "Pages" }}
      >
        <Button type="submit" busy={save.isPending}>
          Save page
        </Button>
      </AdminHeader>
      <FieldErrorProvider error={save.error}>
        {save.error && <Alert className="mb-6">{save.error.message}</Alert>}
        <div className="grid gap-6 xl:grid-cols-2">
          <Card className="space-y-5">
            <Input
              label="Title"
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
              label="Web address"
              name="slug"
              value={draft.slug}
              hint={`/pages/${draft.slug}`}
              onChange={({ target }) => {
                setSlugEdited(true)
                set({ slug: target.value })
              }}
            />
            <Input
              label="Summary"
              name="summary"
              value={draft.summary}
              hint="Shown below the title and in search results"
              onChange={({ target }) => set({ summary: target.value })}
            />
            <Textarea
              label="Text"
              name="body"
              rows={16}
              value={draft.body}
              hint="Markdown: ## heading, **bold**, [link](https://...), - list"
              onChange={({ target }) => set({ body: target.value })}
            />
            <Input
              label="Position in the footer"
              name="position"
              type="number"
              min={0}
              value={draft.position}
              onChange={({ target }) => set({ position: target.value })}
            />
            <Checkbox
              label="Published"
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
          <Card title="Preview" className="h-fit xl:sticky xl:top-8">
            <article className="prose-store">
              <Markdown>{draft.body || "*Nothing written yet*"}</Markdown>
            </article>
          </Card>
        </div>
      </FieldErrorProvider>
    </form>
  )
}
