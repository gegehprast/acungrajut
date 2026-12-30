import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Button, QueryView } from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import { showError, showToast } from "@/lib/toast"
import { PhotoList } from "./MediaPicker"
import { AdminHeader, Card } from "./parts"

type Photos = Array<{ image: Schemas["Image"]; caption: string }>

export function StorePhotosPage() {
  const home = useQuery({
    queryKey: ["home"],
    queryFn: () => unwrap(api.GET("/api/home")),
    refetchOnMount: "always",
  })
  const gallery = useQuery({
    queryKey: ["gallery"],
    queryFn: () => unwrap(api.GET("/api/gallery")),
    refetchOnMount: "always",
  })

  return (
    <>
      <AdminHeader title="Banner & galeri" />
      <div className="space-y-6">
        <QueryView query={home}>
          {({ slides }) => (
            <PhotoSection
              title="Banner beranda"
              description="Foto-foto ini bergantian di bingkai animasi. Atur bagian yang terlihat di menu Foto."
              queryKey="home"
              initial={slides.map((image) => ({ image, caption: "" }))}
              save={(photos) =>
                unwrap(
                  api.PUT("/api/admin/slides", {
                    body: { mediaIds: photos.map(({ image }) => image.id) },
                  }),
                )
              }
            />
          )}
        </QueryView>
        <QueryView query={gallery}>
          {(items) => (
            <PhotoSection
              title="Galeri"
              captions
              queryKey="gallery"
              initial={items}
              save={(photos) =>
                unwrap(
                  api.PUT("/api/admin/gallery", {
                    body: {
                      items: photos.map(({ image, caption }) => ({
                        mediaId: image.id,
                        caption,
                      })),
                    },
                  }),
                )
              }
            />
          )}
        </QueryView>
      </div>
    </>
  )
}

function PhotoSection({
  title,
  description,
  captions,
  queryKey,
  initial,
  save,
}: {
  title: string
  description?: string
  captions?: boolean
  queryKey: string
  initial: Photos
  save: (photos: Photos) => Promise<unknown>
}) {
  const client = useQueryClient()
  // Null until something is changed, so that fresh data keeps showing
  const [edited, setEdited] = useState<Photos | null>(null)
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: [queryKey] })
      setEdited(null)
      showToast(`${title} sudah disimpan`)
    },
    onError: showError,
  })
  return (
    <Card title={title}>
      {description && <p className="-mt-2 mb-4 text-ink-soft">{description}</p>}
      <PhotoList
        photos={edited ?? initial}
        onChange={setEdited}
        captions={captions}
      />
      <Button
        className="mt-5"
        disabled={!edited}
        busy={mutation.isPending}
        onClick={() => edited && mutation.mutate(edited)}
      >
        Simpan {title.toLowerCase()}
      </Button>
    </Card>
  )
}
