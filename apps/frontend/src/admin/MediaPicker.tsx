import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useState } from "react"
import { Icon } from "@/components/icons"
import { Button, Modal, Pagination, Photo, QueryView } from "@/components/ui"
import { api, type Schemas, unwrap, uploadFile } from "@/lib/api"
import { showError } from "@/lib/toast"
import { SearchBox } from "./parts"

type Media = Schemas["Media"]
type Image = Schemas["Image"]

export function useMedia() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const query = { page, pageSize: 24, ...(search && { search }) }
  const media = useQuery({
    queryKey: ["admin", "media", query],
    queryFn: () => unwrap(api.GET("/api/admin/media", { params: { query } })),
    placeholderData: keepPreviousData,
  })
  return {
    media,
    setPage,
    search,
    setSearch: (value: string) => {
      setSearch(value)
      setPage(1)
    },
  }
}

export function UploadButton({
  onUploaded,
}: {
  onUploaded?: (media: Media[]) => void
}) {
  const client = useQueryClient()
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      const uploaded: Media[] = []
      try {
        for (const file of files) {
          uploaded.push(await uploadFile<Media>("/api/admin/media", file))
        }
      } finally {
        // Keep what worked, even if a later file failed
        client.invalidateQueries({ queryKey: ["admin", "media"] })
        if (uploaded.length > 0) onUploaded?.(uploaded)
      }
    },
    onError: showError,
  })
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-main-strong px-5 py-2.5 font-semibold text-white hover:bg-main-dark has-focus-visible:outline-3">
      <Icon name="plus" />
      {upload.isPending ? "Uploading..." : "Upload photos"}
      <input
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        disabled={upload.isPending}
        onChange={(event) => {
          upload.mutate([...(event.target.files ?? [])])
          event.target.value = ""
        }}
      />
    </label>
  )
}

export function MediaPicker({
  onPick,
  onClose,
}: {
  onPick: (images: Image[]) => void
  onClose: () => void
}) {
  const { media, setPage, search, setSearch } = useMedia()
  const [selected, setSelected] = useState<Image[]>([])

  function toggle(image: Image) {
    setSelected((current) =>
      current.some(({ id }) => id === image.id)
        ? current.filter(({ id }) => id !== image.id)
        : [...current, image],
    )
  }

  return (
    <Modal title="Choose photos" wide onClose={onClose}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search descriptions"
        />
        <UploadButton
          onUploaded={(uploaded) =>
            setSelected((current) => [
              ...current,
              ...uploaded.map(({ image }) => image),
            ])
          }
        />
      </div>
      <QueryView query={media}>
        {({ items, total, page, pageSize }) => (
          <>
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-6">
              {items.map(({ id, image }) => (
                <li key={id}>
                  <button
                    type="button"
                    aria-pressed={selected.some((item) => item.id === id)}
                    onClick={() => toggle(image)}
                    className="group relative block w-full overflow-hidden rounded-lg border-4 border-transparent aria-pressed:border-main-strong"
                  >
                    <Photo
                      image={image}
                      sizes="140px"
                      className="aspect-square w-full"
                    />
                    <span className="absolute top-1 right-1 hidden rounded-full bg-main-strong p-1 text-white group-aria-pressed:block">
                      <Icon name="check" className="size-4" strokeWidth={3} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <Pagination {...{ page, pageSize, total }} onChange={setPage} />
          </>
        )}
      </QueryView>
      <div className="sticky bottom-0 mt-6 flex justify-end bg-white py-2">
        <Button
          disabled={selected.length === 0}
          onClick={() => onPick(selected)}
        >
          Add {selected.length || ""}{" "}
          {selected.length === 1 ? "photo" : "photos"}
        </Button>
      </div>
    </Modal>
  )
}

/** An ordered list of photos: add, move, remove and optionally caption */
export function PhotoList({
  photos,
  onChange,
  captions = false,
}: {
  photos: Array<{ image: Image; caption: string }>
  onChange: (photos: Array<{ image: Image; caption: string }>) => void
  captions?: boolean
}) {
  const [picking, setPicking] = useState(false)

  function move(index: number, by: number) {
    const next = [...photos]
    const [photo] = next.splice(index, 1)
    if (photo) next.splice(index + by, 0, photo)
    onChange(next)
  }
  const small =
    "rounded-md bg-white/90 p-1.5 shadow hover:bg-white disabled:opacity-40"

  return (
    <>
      <ul className="flex flex-wrap gap-4">
        {photos.map(({ image, caption }, index) => (
          <li key={image.id} className="w-36">
            <div className="relative">
              <Photo
                image={image}
                sizes="144px"
                className="aspect-square w-full rounded-lg"
              />
              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between">
                <button
                  type="button"
                  aria-label={`Move ${image.alt} forward`}
                  className={small}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  <Icon name="left" className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${image.alt}`}
                  className={small}
                  onClick={() =>
                    onChange(photos.filter((_, other) => other !== index))
                  }
                >
                  <Icon name="trash" className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${image.alt} back`}
                  className={small}
                  disabled={index === photos.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <Icon name="right" className="size-4" />
                </button>
              </div>
            </div>
            {captions && (
              <input
                aria-label={`Caption for ${image.alt}`}
                placeholder="Caption"
                maxLength={200}
                value={caption}
                onChange={(event) =>
                  onChange(
                    photos.map((photo, other) =>
                      other === index
                        ? { ...photo, caption: event.target.value }
                        : photo,
                    ),
                  )
                }
                className="mt-1.5 w-full rounded-lg border-2 border-secondary px-2 py-1 text-sm"
              />
            )}
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="flex size-36 flex-col items-center justify-center gap-2 rounded-lg border-2 border-main border-dashed text-main-strong hover:bg-blush"
          >
            <Icon name="plus" className="size-7" />
            Add photos
          </button>
        </li>
      </ul>
      {picking && (
        <MediaPicker
          onClose={() => setPicking(false)}
          onPick={(images) => {
            const present = new Set(photos.map(({ image }) => image.id))
            onChange([
              ...photos,
              ...images
                .filter(({ id }) => !present.has(id))
                .map((image) => ({ image, caption: "" })),
            ])
            setPicking(false)
          }}
        />
      )}
    </>
  )
}
