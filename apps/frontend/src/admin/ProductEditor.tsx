import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useNavigate, useParams } from "react-router"
import { Icon } from "@/components/icons"
import {
  Alert,
  Button,
  ButtonLink,
  Checkbox,
  FieldErrorProvider,
  Input,
  QueryView,
  Select,
  Textarea,
} from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import { formatPrice, slugify } from "@/lib/format"
import { useStorefront } from "@/lib/hooks"
import { showToast } from "@/lib/toast"
import { PhotoList } from "./MediaPicker"
import { productStatuses } from "./ProductsPage"
import {
  AdminHeader,
  Card,
  DeleteButton,
  toNumber,
  toOptionalNumber,
} from "./parts"

type Status = Schemas["AdminProductRow"]["status"]

interface VariantDraft {
  key: string
  id?: string
  previousStock?: number
  name: string
  sku: string
  // Text while editing, so that a field can be empty
  price: string
  compareAtPrice: string
  stock: string
  mediaId: string
}

interface Draft {
  name: string
  slug: string
  description: string
  categoryId: string
  status: Status
  featured: boolean
  material: string
  dimensions: string
  weightGrams: string
  photos: Array<{ image: Schemas["Image"]; caption: string }>
  variants: VariantDraft[]
}

const emptyVariant = (): VariantDraft => ({
  key: crypto.randomUUID(),
  name: "",
  sku: "",
  price: "",
  compareAtPrice: "",
  stock: "0",
  mediaId: "",
})

const emptyDraft = (): Draft => ({
  name: "",
  slug: "",
  description: "",
  categoryId: "",
  status: "draft",
  featured: false,
  material: "",
  dimensions: "",
  weightGrams: "",
  photos: [],
  variants: [emptyVariant()],
})

export function ProductEditor() {
  const { id = "" } = useParams()
  const product = useQuery({
    queryKey: ["admin", "product", id],
    queryFn: () =>
      unwrap(api.GET("/api/admin/products/{id}", { params: { path: { id } } })),
    enabled: id !== "new",
    // Always start editing from the current stock
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  if (id === "new") return <Editor key="new" id={null} initial={emptyDraft()} />
  return (
    <QueryView query={product}>
      {(data) => (
        <Editor
          key={data.id}
          id={data.id}
          initial={{
            ...data,
            categoryId: data.categoryId ?? "",
            weightGrams: String(data.weightGrams),
            photos: data.images.map((image) => ({ image, caption: "" })),
            variants: data.variants.map((variant) => ({
              key: variant.id,
              id: variant.id,
              previousStock: variant.stock,
              name: variant.name,
              sku: variant.sku,
              price: String(variant.price),
              compareAtPrice: variant.compareAtPrice?.toString() ?? "",
              stock: String(variant.stock),
              mediaId: variant.mediaId ?? "",
            })),
          }}
        />
      )}
    </QueryView>
  )
}

function Editor({ id, initial }: { id: string | null; initial: Draft }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const categories = useStorefront().data?.categories ?? []
  const [draft, setDraft] = useState(initial)
  const [slugEdited, setSlugEdited] = useState(id !== null)
  const set = (change: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...change }))

  const setVariant = (key: string, change: Partial<VariantDraft>) =>
    set({
      variants: draft.variants.map((variant) =>
        variant.key === key ? { ...variant, ...change } : variant,
      ),
    })

  async function refresh() {
    await client.invalidateQueries({ queryKey: ["admin"] })
    // The shop shows the same data
    client.invalidateQueries({ queryKey: ["storefront"] })
    client.invalidateQueries({ queryKey: ["home"] })
    client.invalidateQueries({ queryKey: ["products"] })
    client.invalidateQueries({ queryKey: ["product"] })
  }

  const save = useMutation({
    mutationFn: () => {
      const { photos, variants, ...fields } = draft
      const photoIds = photos.map(({ image }) => image.id)
      const body = {
        ...fields,
        categoryId: draft.categoryId || null,
        weightGrams: toNumber(draft.weightGrams),
        imageIds: photoIds,
        variants: variants.map((variant) => ({
          id: variant.id,
          previousStock: variant.previousStock,
          name: variant.name,
          sku: variant.sku,
          price: toNumber(variant.price),
          compareAtPrice: toOptionalNumber(variant.compareAtPrice),
          stock: toNumber(variant.stock),
          mediaId: photoIds.includes(variant.mediaId) ? variant.mediaId : null,
        })),
      }
      return unwrap(
        id
          ? api.PUT("/api/admin/products/{id}", {
              params: { path: { id } },
              body,
            })
          : api.POST("/api/admin/products", { body }),
      )
    },
    onSuccess: async () => {
      showToast(`${draft.name} was saved`)
      navigate("/admin/products")
      await refresh()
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
        title={id ? initial.name : "New product"}
        back={{ to: "/admin/products", label: "Products" }}
      >
        {id && initial.status === "active" && (
          <ButtonLink
            to={`/products/${initial.slug}`}
            target="_blank"
            variant="secondary"
          >
            View in shop
          </ButtonLink>
        )}
        <Button type="submit" busy={save.isPending}>
          Save product
        </Button>
      </AdminHeader>

      <FieldErrorProvider error={save.error}>
        {save.error && <Alert className="mb-6">{save.error.message}</Alert>}
        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <div className="min-w-0 space-y-6">
            <Card className="space-y-5">
              <Input
                label="Name"
                name="name"
                value={draft.name}
                onChange={({ target }) =>
                  set({
                    name: target.value,
                    ...(!slugEdited && { slug: slugify(target.value) }),
                  })
                }
              />
              <Textarea
                label="Description"
                name="description"
                rows={7}
                hint="You can use Markdown: **bold**, *italic* and - lists"
                value={draft.description}
                onChange={({ target }) => set({ description: target.value })}
              />
            </Card>

            <Card title="Photos">
              <PhotoList
                photos={draft.photos}
                onChange={(photos) => set({ photos })}
              />
              <p className="mt-3 text-ink-soft text-sm">
                The first photo is used in the shop's lists.
              </p>
            </Card>

            <Card title="Price and stock">
              <div className="space-y-5">
                {draft.variants.map((variant, index) => (
                  <VariantFields
                    key={variant.key}
                    variant={variant}
                    index={index}
                    photos={draft.photos}
                    named={draft.variants.length > 1}
                    onChange={(change) => setVariant(variant.key, change)}
                    onRemove={() =>
                      set({
                        variants: draft.variants.filter(
                          ({ key }) => key !== variant.key,
                        ),
                      })
                    }
                  />
                ))}
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-5"
                onClick={() =>
                  set({ variants: [...draft.variants, emptyVariant()] })
                }
              >
                <Icon name="plus" className="size-4" />
                Add a variant
              </Button>
              <p className="mt-3 text-ink-soft text-sm">
                Add variants when the same bag comes in several colours or
                sizes.
              </p>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="space-y-5">
              <Select
                label="Status"
                name="status"
                value={draft.status}
                onChange={({ target }) =>
                  set({ status: target.value as Status })
                }
                hint="Only products for sale are visible in the shop"
              >
                {Object.entries(productStatuses).map(([value, { label }]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
              <Checkbox
                label="Show on the home page"
                checked={draft.featured}
                onChange={({ target }) => set({ featured: target.checked })}
              />
              <Select
                label="Category"
                name="categoryId"
                value={draft.categoryId}
                onChange={({ target }) => set({ categoryId: target.value })}
              >
                <option value="">None</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
              <Input
                label="Web address"
                name="slug"
                value={draft.slug}
                hint={`/products/${draft.slug}`}
                onChange={({ target }) => {
                  setSlugEdited(true)
                  set({ slug: target.value })
                }}
              />
            </Card>
            <Card className="space-y-5">
              <Input
                label="Material"
                name="material"
                value={draft.material}
                onChange={({ target }) => set({ material: target.value })}
              />
              <Input
                label="Size"
                name="dimensions"
                placeholder="30 × 20 × 8 cm"
                value={draft.dimensions}
                onChange={({ target }) => set({ dimensions: target.value })}
              />
              <Input
                label="Weight in grams"
                name="weightGrams"
                type="number"
                min={0}
                hint="Used to calculate shipping"
                value={draft.weightGrams}
                onChange={({ target }) => set({ weightGrams: target.value })}
              />
            </Card>
            {id && (
              <DeleteButton
                what={initial.name}
                onDelete={async () => {
                  await unwrap(
                    api.DELETE("/api/admin/products/{id}", {
                      params: { path: { id } },
                    }),
                  )
                  navigate("/admin/products")
                  await refresh()
                }}
              />
            )}
          </div>
        </div>
      </FieldErrorProvider>
    </form>
  )
}

function VariantFields({
  variant,
  index,
  photos,
  named,
  onChange,
  onRemove,
}: {
  variant: VariantDraft
  index: number
  photos: Draft["photos"]
  named: boolean
  onChange: (change: Partial<VariantDraft>) => void
  onRemove: () => void
}) {
  const errorKey = (field: string) => `variants.${index}.${field}`
  return (
    <div
      className={
        named ? "rounded-lg border-2 border-secondary/60 p-4" : undefined
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {named && (
          <Input
            label="Variant"
            placeholder="Maroon, large"
            errorKey={errorKey("name")}
            value={variant.name}
            onChange={({ target }) => onChange({ name: target.value })}
          />
        )}
        <Input
          label="Price"
          type="number"
          min={0}
          step={1000}
          errorKey={errorKey("price")}
          hint={variant.price && formatPrice(Number(variant.price))}
          value={variant.price}
          onChange={({ target }) => onChange({ price: target.value })}
        />
        <Input
          label="Old price"
          type="number"
          min={0}
          step={1000}
          errorKey={errorKey("compareAtPrice")}
          hint="Optional, shown struck through"
          value={variant.compareAtPrice}
          onChange={({ target }) => onChange({ compareAtPrice: target.value })}
        />
        <Input
          label="In stock"
          type="number"
          min={0}
          errorKey={errorKey("stock")}
          value={variant.stock}
          onChange={({ target }) => onChange({ stock: target.value })}
        />
        <Input
          label="SKU"
          errorKey={errorKey("sku")}
          hint="Leave empty to create one"
          value={variant.sku}
          onChange={({ target }) => onChange({ sku: target.value })}
        />
        {named && photos.length > 1 && (
          <Select
            label="Photo"
            errorKey={errorKey("mediaId")}
            value={variant.mediaId}
            onChange={({ target }) => onChange({ mediaId: target.value })}
          >
            <option value="">First photo</option>
            {photos.map(({ image }, position) => (
              <option key={image.id} value={image.id}>
                {position + 1}. {image.alt}
              </option>
            ))}
          </Select>
        )}
      </div>
      {named && (
        <Button variant="ghost" size="sm" className="mt-3" onClick={onRemove}>
          Remove this variant
        </Button>
      )}
    </div>
  )
}
