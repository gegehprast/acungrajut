import { useQueryClient } from "@tanstack/react-query"
import { type MouseEvent, useState } from "react"
import {
  Button,
  Form,
  Input,
  Modal,
  Pagination,
  Photo,
  QueryView,
} from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import { showToast } from "@/lib/toast"
import { UploadButton, useMedia } from "./MediaPicker"
import { AdminHeader, DeleteButton, SearchBox } from "./parts"

type Media = Schemas["Media"]

export function MediaPage() {
  const { media, setPage, search, setSearch } = useMedia()
  const [editing, setEditing] = useState<Media | null>(null)
  return (
    <>
      <AdminHeader title="Foto">
        <UploadButton />
      </AdminHeader>
      <div className="mb-5">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Cari deskripsi"
        />
      </div>
      <QueryView query={media}>
        {({ items, total, page, pageSize }) => (
          <>
            {items.length === 0 && (
              <p className="py-12 text-center text-ink-soft">
                Tidak ada foto di sini.
              </p>
            )}
            <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(item)}
                    className="group block w-full text-left"
                  >
                    <Photo
                      image={item.image}
                      sizes="200px"
                      className="aspect-square w-full rounded-lg"
                    />
                    <span className="mt-1.5 block truncate text-sm group-hover:text-main-strong">
                      {item.image.alt || item.filename}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <Pagination {...{ page, pageSize, total }} onChange={setPage} />
          </>
        )}
      </QueryView>
      {editing && (
        <MediaForm media={editing} onClose={() => setEditing(null)} />
      )}
    </>
  )
}

function MediaForm({ media, onClose }: { media: Media; onClose: () => void }) {
  const client = useQueryClient()
  const [focus, setFocus] = useState({ x: media.focusX, y: media.focusY })
  const params = { path: { id: media.id } }
  // Photos appear all over the shop and the admin panel
  const refresh = () => client.invalidateQueries()

  function pickFocus(event: MouseEvent<HTMLButtonElement>) {
    // Pressing Enter on the button has no position
    if (event.detail === 0) return
    const box = event.currentTarget.getBoundingClientRect()
    const percent = (value: number) =>
      Math.min(100, Math.max(0, Math.round(value * 100)))
    setFocus({
      x: percent((event.clientX - box.left) / box.width),
      y: percent((event.clientY - box.top) / box.height),
    })
  }

  return (
    <Modal title="Ubah foto" wide onClose={onClose}>
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <button
            type="button"
            aria-label="Pilih bagian terpenting"
            onClick={pickFocus}
            className="relative mx-auto block w-fit cursor-crosshair"
          >
            <img
              src={media.image.src}
              alt=""
              className="max-h-[55dvh] rounded-lg"
            />
            <span
              className="absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-main-strong/60 shadow-lg"
              style={{ left: `${focus.x}%`, top: `${focus.y}%` }}
            />
          </button>
        </div>
        <Form
          className="space-y-5"
          onSubmit={async (values) => {
            await unwrap(
              api.PUT("/api/admin/media/{id}", {
                params,
                body: {
                  alt: values.alt ?? "",
                  focusX: focus.x,
                  focusY: focus.y,
                },
              }),
            )
            showToast("Foto sudah disimpan")
            onClose()
            refresh()
          }}
        >
          {(busy) => (
            <>
              <div>
                <p className="mb-1.5 font-medium">Di daftar barang</p>
                <Photo
                  image={{ ...media.image, focus: `${focus.x}% ${focus.y}%` }}
                  sizes="160px"
                  className="size-40 rounded-lg border-4 border-secondary"
                />
                <p className="mt-1.5 text-ink-soft text-sm">
                  Klik bagian foto yang harus selalu terlihat.
                </p>
              </div>
              <Input
                label="Deskripsi"
                name="alt"
                defaultValue={media.image.alt}
                hint="Dibacakan untuk orang yang tidak bisa melihat fotonya"
              />
              <div className="flex items-center gap-3">
                <Button type="submit" busy={busy}>
                  Simpan foto
                </Button>
                <DeleteButton
                  what="foto ini dari semua tempat yang memakainya"
                  onDelete={async () => {
                    await unwrap(
                      api.DELETE("/api/admin/media/{id}", { params }),
                    )
                    onClose()
                    refresh()
                  }}
                />
              </div>
            </>
          )}
        </Form>
      </div>
    </Modal>
  )
}
