import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { type ReactNode, useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router"
import { Icon } from "@/components/icons"
import { CustomStatusBadge } from "@/components/StatusBadge"
import {
  Alert,
  Button,
  ButtonLink,
  Form,
  Input,
  Loading,
  Photo,
  QueryView,
  Textarea,
} from "@/components/ui"
import { ShopChat } from "@/components/WhatsApp"
import { api, type Schemas, unwrap, uploadFile } from "@/lib/api"
import { formatDateTime, formatPrice } from "@/lib/format"
import { useSession, useTitle } from "@/lib/hooks"
import { showError, showToast } from "@/lib/toast"
import { formatPhone } from "@/lib/whatsapp"
import {
  DeliveryFields,
  DeliverySteps,
  deliveryValues,
  ShippingOptions,
  useDeliveryReady,
} from "./Delivery"
import { Container, PageHeader } from "./Layout"
import { OrderTotals } from "./OrderTotals"

type Request = Schemas["CustomRequest"]

const MAX_PHOTOS = 6

const keyQuery = (key: string | undefined) =>
  key ? `?key=${encodeURIComponent(key)}` : ""

const uploadPhoto = (number: string, key: string | undefined, file: File) =>
  uploadFile(`/api/custom-requests/${number}/photos${keyQuery(key)}`, file)

// --- Asking ----------------------------------------------------------------

export function CustomPage() {
  const slug = useSearchParams()[0].get("product")
  const session = useSession()
  const product = useQuery({
    queryKey: ["product", slug],
    queryFn: () =>
      unwrap(
        api.GET("/api/products/{slug}", {
          params: { path: { slug: slug ?? "" } },
        }),
      ),
    enabled: Boolean(slug),
  })
  const title = slug ? "Minta penyesuaian" : "Pesan Custom"
  useTitle(title)
  // Without the product (it may be gone) this is still a fine custom request
  const ready = session.data && (!slug || !product.isPending)

  return (
    <>
      <PageHeader title={title}>
        {slug
          ? "Beri tahu kami apa yang ingin diubah: warna, ukuran, atau detail lainnya."
          : "Tas, topi, dompet, gantungan kunci, boneka, atau apa pun yang Anda bayangkan. Ceritakan, dan kami rajut."}
      </PageHeader>
      <Container className="grid max-w-5xl gap-12 lg:grid-cols-[1fr_300px]">
        {ready ? <RequestForm product={product.data} /> : <Loading />}
        <aside className="h-fit rounded-xl bg-blush p-6">
          <h2 className="mb-3 font-semibold text-xl">Cara kerjanya</h2>
          <ol className="list-decimal space-y-2.5 pl-5">
            <li>Anda mengirim permintaan. Belum ada yang perlu dibayar.</li>
            <li>Kami mengirim penawaran harga lewat WhatsApp.</li>
            <li>Kalau cocok, Anda menyetujui dan membayar.</li>
            <li>Kami mulai merajut, lalu mengirimkannya.</li>
          </ol>
        </aside>
      </Container>
    </>
  )
}

function RequestForm({ product }: { product?: Schemas["ProductDetail"] }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const user = useSession().data?.user
  const [photos, setPhotos] = useState<File[]>([])

  async function submit(values: Record<string, string>) {
    const { number, accessKey } = await unwrap(
      api.POST("/api/custom-requests", {
        body: {
          name: values.name ?? "",
          phone: values.phone ?? "",
          description: values.description ?? "",
          quantity: Math.round(Number(values.quantity)) || 0,
          ...(product && { productSlug: product.slug }),
        },
      }),
    )
    // The request exists now, so a failed photo must not look like a failure
    for (const photo of photos) {
      try {
        await uploadPhoto(number, accessKey, photo)
      } catch (error) {
        showError(error)
      }
    }
    client.invalidateQueries({ queryKey: ["custom-requests"] })
    navigate(`/custom/${number}?key=${accessKey}`, { replace: true })
  }

  return (
    <Form onSubmit={submit} className="space-y-6">
      {(busy) => (
        <>
          {product && (
            <div className="flex items-center gap-4 rounded-lg border-2 border-secondary p-3">
              <Photo
                image={product.images[0] ?? null}
                sizes="80px"
                className="size-20 rounded-lg"
              />
              <div>
                <p className="text-ink-soft">Berdasarkan</p>
                <Link
                  to={`/products/${product.slug}`}
                  className="font-semibold text-lg hover:text-main-strong"
                >
                  {product.name}
                </Link>
              </div>
            </div>
          )}
          <Textarea
            label={
              product ? "Apa yang ingin diubah?" : "Apa yang ingin Anda pesan?"
            }
            name="description"
            rows={6}
            placeholder={
              product
                ? "Misalnya: warna hijau tua, tali lebih panjang 10 cm"
                : "Misalnya: topi rajut biru untuk anak 5 tahun, dengan telinga beruang"
            }
            hint="Sebutkan warna, ukuran, dan kapan Anda membutuhkannya"
          />
          <PhotoInput photos={photos} onChange={setPhotos} />
          <Input
            label="Jumlah"
            name="quantity"
            type="number"
            min={1}
            defaultValue={1}
            className="max-w-32"
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <Input
              label="Nama"
              name="name"
              autoComplete="name"
              defaultValue={user?.name}
            />
            <Input
              label="Nomor WhatsApp"
              name="phone"
              type="tel"
              autoComplete="tel"
              defaultValue={formatPhone(user?.phone ?? "")}
              hint="Penawaran harga kami kirim ke sini"
            />
          </div>
          <Button type="submit" size="lg" busy={busy}>
            {busy ? "Mengirim..." : "Kirim permintaan"}
          </Button>
        </>
      )}
    </Form>
  )
}

function PhotoInput({
  photos,
  onChange,
}: {
  photos: File[]
  onChange: (photos: File[]) => void
}) {
  const previews = useMemo(
    () => photos.map((photo) => URL.createObjectURL(photo)),
    [photos],
  )
  useEffect(() => () => previews.forEach(URL.revokeObjectURL), [previews])

  return (
    <fieldset>
      <legend className="mb-1.5 font-medium">Foto contoh (opsional)</legend>
      <ul className="flex flex-wrap gap-3">
        {previews.map((preview, index) => (
          <li key={preview} className="relative">
            <img
              src={preview}
              alt={photos[index]?.name}
              className="size-24 rounded-lg object-cover"
            />
            <button
              type="button"
              aria-label={`Hapus ${photos[index]?.name}`}
              onClick={() => onChange(photos.filter((_, at) => at !== index))}
              className="absolute top-1 right-1 rounded-full bg-white p-1 shadow"
            >
              <Icon name="close" className="size-4" />
            </button>
          </li>
        ))}
        {photos.length < MAX_PHOTOS && (
          <li>
            <PhotoButton
              onPick={(files) =>
                onChange([...photos, ...files].slice(0, MAX_PHOTOS))
              }
            />
          </li>
        )}
      </ul>
    </fieldset>
  )
}

function PhotoButton({
  onPick,
  busy = false,
}: {
  onPick: (files: File[]) => void
  busy?: boolean
}) {
  return (
    <label className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-shade border-dashed text-center text-main-strong text-sm hover:bg-blush has-focus-visible:outline-3">
      <Icon name="plus" />
      {busy ? "Mengunggah..." : "Tambah foto"}
      <input
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        disabled={busy}
        onChange={(event) => {
          onPick([...(event.target.files ?? [])])
          event.target.value = ""
        }}
      />
    </label>
  )
}

// --- Following up ----------------------------------------------------------

export function CustomRequestPage() {
  const { number = "" } = useParams()
  const key = useSearchParams()[0].get("key") ?? undefined
  useTitle(`Permintaan ${number}`)
  const request = useQuery({
    queryKey: ["custom-request", number, key],
    queryFn: () =>
      unwrap(
        api.GET("/api/custom-requests/{number}", {
          params: { path: { number }, query: key ? { key } : {} },
        }),
      ),
  })
  const deliveryReady = useDeliveryReady()

  return (
    <>
      <PageHeader title="Permintaan Anda">{number}</PageHeader>
      <Container className="max-w-5xl">
        <QueryView query={request}>
          {(data) =>
            deliveryReady ? (
              <RequestDetails request={data} accessKey={key} />
            ) : (
              <Loading />
            )
          }
        </QueryView>
      </Container>
    </>
  )
}

function RequestDetails({
  request,
  accessKey,
}: {
  request: Request
  accessKey?: string
}) {
  const client = useQueryClient()
  const { status } = request
  const open = status === "new" || status === "quoted"
  const refresh = () => {
    client.invalidateQueries({ queryKey: ["custom-request", request.number] })
    client.invalidateQueries({ queryKey: ["custom-requests"] })
  }
  const cancel = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/custom-requests/{number}/cancel", {
          params: {
            path: { number: request.number },
            query: accessKey ? { key: accessKey } : {},
          },
        }),
      ),
    onSuccess: () => showToast("Permintaan Anda dibatalkan"),
    onError: showError,
    onSettled: refresh,
  })

  const quoted = status === "quoted" && request.quote.length > 0
  const chat = open && (
    <ShopChat
      text={`Halo, ${status === "new" ? "saya mengirim" : "saya mau bertanya tentang"} permintaan custom ${request.number}:\n\n${request.description.slice(0, 500)}\n\n${location.origin}/custom/${request.number}${keyQuery(accessKey)}`}
      button={status === "new" ? "Kabari di WhatsApp" : "Tanya di WhatsApp"}
    >
      {status === "new"
        ? "Kabari kami di WhatsApp, supaya tautan halaman ini juga tersimpan di chat Anda."
        : "Ada yang ingin ditanyakan atau diubah dulu?"}
    </ShopChat>
  )
  const asked = (
    <section className="rounded-xl border-2 border-secondary p-6">
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <h2 className="font-semibold text-2xl">Yang Anda minta</h2>
        <CustomStatusBadge status={status} />
      </div>
      <RequestContent request={request} accessKey={accessKey}>
        {open && (
          <AddPhotos request={request} accessKey={accessKey} onDone={refresh} />
        )}
      </RequestContent>
      {open && (
        <Button
          variant="danger"
          size="sm"
          className="mt-6"
          busy={cancel.isPending}
          onClick={() => {
            if (confirm("Batalkan permintaan ini?")) cancel.mutate()
          }}
        >
          Batalkan permintaan
        </Button>
      )}
    </section>
  )

  return (
    <div className="space-y-12">
      {status === "new" && (
        <Alert tone="info" className="text-lg">
          Terima kasih! Permintaan Anda sudah kami terima. Penawaran harganya
          kami kirim ke WhatsApp {formatPhone(request.phone)}.
        </Alert>
      )}
      {!quoted && chat}
      {status === "declined" && (
        <Alert>
          Mohon maaf, kami belum bisa mengerjakan permintaan ini.{" "}
          {request.shopNote}
        </Alert>
      )}
      {status === "cancelled" && <Alert>Permintaan ini dibatalkan.</Alert>}
      {status === "ordered" && request.order && (
        <div className="rounded-xl bg-blush p-6">
          <p className="mb-4 text-lg">
            Penawaran sudah Anda setujui dan menjadi pesanan{" "}
            <strong>{request.order.number}</strong>.
          </p>
          <ButtonLink
            to={`/orders/${request.order.number}?key=${request.order.accessKey}`}
          >
            Lihat pesanan
          </ButtonLink>
        </div>
      )}

      {quoted ? (
        <>
          <div className="grid items-start gap-8 lg:grid-cols-2">
            <Offer request={request} />
            {asked}
          </div>
          {chat}
          <OrderForm
            request={request}
            accessKey={accessKey}
            onError={refresh}
          />
        </>
      ) : (
        asked
      )}
    </div>
  )
}

/** What was asked for. Also shown to staff. */
export function RequestContent({
  request,
  accessKey,
  children,
}: {
  request: Request
  accessKey?: string
  children?: ReactNode
}) {
  return (
    <div className="space-y-5">
      {request.product && (
        <p>
          Berdasarkan{" "}
          <Link
            to={`/products/${request.product.slug}`}
            className="font-medium text-main-strong underline underline-offset-4"
          >
            {request.product.name}
          </Link>
        </p>
      )}
      <p className="max-w-prose whitespace-pre-line text-lg">
        {request.description}
      </p>
      <p className="text-ink-soft">
        Jumlah: {request.quantity}. Dikirim {formatDateTime(request.createdAt)}.
      </p>
      <ul className="flex flex-wrap gap-3">
        {request.photoIds.map((id, index) => {
          const src = `/api/custom-requests/${request.number}/photos/${id}${keyQuery(accessKey)}`
          return (
            <li key={id}>
              <a href={src} target="_blank" rel="noreferrer">
                <img
                  src={src}
                  alt={`Foto contoh ${index + 1}`}
                  className="size-24 rounded-lg object-cover"
                />
              </a>
            </li>
          )
        })}
        {children && <li>{children}</li>}
      </ul>
    </div>
  )
}

function AddPhotos({
  request,
  accessKey,
  onDone,
}: {
  request: Request
  accessKey?: string
  onDone: () => void
}) {
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files) {
        await uploadPhoto(request.number, accessKey, file)
      }
    },
    onError: showError,
    onSettled: onDone,
  })
  if (request.photoIds.length >= MAX_PHOTOS) return null
  return <PhotoButton busy={upload.isPending} onPick={upload.mutate} />
}

/** What the shop will make, and for how much */
function Offer({ request }: { request: Request }) {
  return (
    <section className="rounded-xl border-4 border-secondary p-6 shadow-item">
      <h2 className="mb-2 font-semibold text-2xl">Penawaran kami</h2>
      <ul className="divide-y-2 divide-secondary/60">
        {request.quote.map(({ title, quantity, price }, index) => (
          // Two lines may well be equal
          <li
            key={index}
            className="flex flex-wrap justify-between gap-x-6 py-3 text-lg"
          >
            <span>{title}</span>
            <span className="font-semibold">
              {quantity > 1 && `${quantity} × `}
              {formatPrice(price)}
            </span>
          </li>
        ))}
      </ul>
      {request.shopNote && (
        <p className="mt-3 whitespace-pre-line rounded-lg bg-blush p-4">
          {request.shopNote}
        </p>
      )}
    </section>
  )
}

function OrderForm({
  request,
  accessKey,
  onError,
}: {
  request: Request
  accessKey?: string
  onError: () => void
}) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const [methodId, setMethodId] = useState<string>()
  const { shippingOptions, quote } = request
  const method =
    shippingOptions.find(({ id }) => id === methodId) ?? shippingOptions[0]
  const subtotal = quote.reduce(
    (sum, { price, quantity }) => sum + price * quantity,
    0,
  )
  const total = subtotal + (method?.cost ?? 0)

  async function submit(values: Record<string, string>) {
    try {
      const order = await unwrap(
        api.POST("/api/custom-requests/{number}/order", {
          params: {
            path: { number: request.number },
            query: accessKey ? { key: accessKey } : {},
          },
          body: {
            ...deliveryValues(values),
            shippingMethodId: method?.id ?? "",
            expectedTotal: total,
          },
        }),
      )
      client.invalidateQueries({ queryKey: ["orders"] })
      client.invalidateQueries({ queryKey: ["custom-request"] })
      client.invalidateQueries({ queryKey: ["custom-requests"] })
      navigate(`/orders/${order.number}?key=${order.accessKey}`)
    } catch (error) {
      // The quote may have changed: show the current one
      onError()
      throw error
    }
  }

  const here = `/custom/${request.number}${keyQuery(accessKey)}`
  return (
    <section className="border-secondary border-t-2 pt-12">
      <div className="mb-10">
        <h2 className="font-semibold text-3xl">Pesan sekarang</h2>
        <p className="mt-2 text-ink-soft text-lg">
          Cocok dengan penawarannya? Isi alamat Anda, lalu setujui.
        </p>
      </div>

      <Form onSubmit={submit}>
        {(busy) => (
          <div className="grid gap-10 lg:grid-cols-[1fr_340px] lg:gap-16">
            <DeliverySteps>
              <DeliveryFields next={here} defaults={request} />
              <ShippingOptions
                options={shippingOptions}
                selected={method?.id ?? null}
                onSelect={setMethodId}
              />
              <Textarea
                label="Catatan untuk kami (opsional)"
                name="note"
                rows={2}
              />
            </DeliverySteps>
            <aside className="h-fit rounded-xl bg-blush p-6 lg:sticky lg:top-6">
              <h2 className="mb-4 font-semibold text-2xl">Pesanan Anda</h2>
              <ul className="space-y-2">
                {quote.map(({ title, quantity, price }, index) => (
                  <li key={index}>
                    {title}, {quantity} × {formatPrice(price)}
                  </li>
                ))}
              </ul>
              <OrderTotals
                subtotal={subtotal}
                shippingCost={method?.cost ?? 0}
                discount={0}
                total={total}
                className="mt-6"
              />
              <Button
                type="submit"
                size="lg"
                className="mt-6 w-full"
                busy={busy}
                disabled={!method}
              >
                Setuju dan pesan
              </Button>
              <p className="mt-3 text-center text-ink-soft text-sm">
                Pembayaran lewat transfer bank setelah pesanan dibuat.
              </p>
            </aside>
          </div>
        )}
      </Form>
    </section>
  )
}
