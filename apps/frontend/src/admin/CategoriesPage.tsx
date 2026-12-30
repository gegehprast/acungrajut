import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  Form,
  Input,
  Modal,
  QueryView,
  Textarea,
} from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import { plural, slugify } from "@/lib/format"
import { useStorefront } from "@/lib/hooks"
import { showToast } from "@/lib/toast"
import { AdminHeader, DeleteButton, Table, toNumber } from "./parts"

type Category = Schemas["Category"]

export function CategoriesPage() {
  const client = useQueryClient()
  const storefront = useStorefront()
  const [editing, setEditing] = useState<Category | "new" | null>(null)
  const refresh = () => client.invalidateQueries({ queryKey: ["storefront"] })

  return (
    <>
      <AdminHeader title="Categories">
        <Button onClick={() => setEditing("new")}>Add a category</Button>
      </AdminHeader>
      <QueryView query={storefront}>
        {({ categories }) => (
          <Table
            head={["Name", "Web address", "For sale", ""]}
            empty={categories.length === 0 && "No categories yet."}
          >
            {categories.map((category) => (
              <tr key={category.id}>
                <td className="font-medium">{category.name}</td>
                <td>{category.slug}</td>
                <td>{plural(category.productCount, "product")}</td>
                <td>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditing(category)}
                    >
                      Edit
                    </Button>
                    <DeleteButton
                      what={`the category ${category.name}`}
                      onDelete={async () => {
                        await unwrap(
                          api.DELETE("/api/admin/categories/{id}", {
                            params: { path: { id: category.id } },
                          }),
                        )
                        await refresh()
                      }}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </QueryView>
      {editing && (
        <CategoryForm
          category={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
    </>
  )
}

function CategoryForm({
  category,
  onClose,
  onSaved,
}: {
  category: Category | null
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  async function submit(values: Record<string, string>) {
    const body = {
      name: values.name ?? "",
      slug: values.slug || slugify(values.name ?? ""),
      description: values.description ?? "",
      position: toNumber(values.position),
    }
    await unwrap(
      category
        ? api.PUT("/api/admin/categories/{id}", {
            params: { path: { id: category.id } },
            body,
          })
        : api.POST("/api/admin/categories", { body }),
    )
    await onSaved()
    showToast("The category was saved")
    onClose()
  }
  return (
    <Modal
      title={category ? "Edit category" : "New category"}
      onClose={onClose}
    >
      <Form onSubmit={submit} className="space-y-5">
        {(busy) => (
          <>
            <Input label="Name" name="name" defaultValue={category?.name} />
            <Input
              label="Web address"
              name="slug"
              defaultValue={category?.slug}
              hint="Leave empty to use the name"
            />
            <Textarea
              label="Description"
              name="description"
              rows={3}
              defaultValue={category?.description}
            />
            <Input
              label="Position"
              name="position"
              type="number"
              min={0}
              defaultValue={category?.position ?? 0}
              hint="Lower numbers come first"
            />
            <Button type="submit" busy={busy}>
              Save category
            </Button>
          </>
        )}
      </Form>
    </Modal>
  )
}
