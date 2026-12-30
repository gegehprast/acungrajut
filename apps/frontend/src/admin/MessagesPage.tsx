import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Badge, Button, Pagination, QueryView } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { formatDateTime } from "@/lib/format"
import { showError } from "@/lib/toast"
import { AdminHeader, Card, DeleteButton } from "./parts"

export function MessagesPage() {
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const messages = useQuery({
    queryKey: ["admin", "messages", page],
    queryFn: () =>
      unwrap(api.GET("/api/admin/messages", { params: { query: { page } } })),
  })
  const refresh = async () => {
    client.invalidateQueries({ queryKey: ["admin", "dashboard"] })
    await client.invalidateQueries({ queryKey: ["admin", "messages"] })
  }
  const mark = useMutation({
    mutationFn: ({ id, read }: { id: string; read: boolean }) =>
      unwrap(
        api.PUT("/api/admin/messages/{id}", {
          params: { path: { id } },
          body: { read },
        }),
      ),
    onError: showError,
    onSettled: refresh,
  })

  return (
    <>
      <AdminHeader title="Pesan" />
      <QueryView query={messages}>
        {({ items, total, pageSize }) => (
          <>
            {items.length === 0 && (
              <p className="py-12 text-center text-ink-soft">
                Belum ada pesan.
              </p>
            )}
            <ul className="space-y-4">
              {items.map((message) => (
                <li key={message.id}>
                  <Card>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h2 className="font-semibold text-lg">{message.name}</h2>
                      {!message.read && <Badge tone="pink">Baru</Badge>}
                      <time
                        dateTime={message.createdAt}
                        className="ml-auto text-ink-soft"
                      >
                        {formatDateTime(message.createdAt)}
                      </time>
                    </div>
                    <p className="mt-3 max-w-prose whitespace-pre-line">
                      {message.body}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <a
                        href={`mailto:${message.email}`}
                        className="rounded-lg bg-main-strong px-3 py-1.5 font-semibold text-sm text-white hover:bg-main-dark"
                      >
                        Balas ke {message.email}
                      </a>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          mark.mutate({ id: message.id, read: !message.read })
                        }
                      >
                        Tandai {message.read ? "belum dibaca" : "sudah dibaca"}
                      </Button>
                      <DeleteButton
                        what={`pesan dari ${message.name}`}
                        onDelete={async () => {
                          await unwrap(
                            api.DELETE("/api/admin/messages/{id}", {
                              params: { path: { id: message.id } },
                            }),
                          )
                          await refresh()
                        }}
                      />
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
            <Pagination {...{ page, pageSize, total }} onChange={setPage} />
          </>
        )}
      </QueryView>
    </>
  )
}
