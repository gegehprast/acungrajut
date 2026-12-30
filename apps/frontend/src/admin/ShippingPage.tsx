import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Badge, Button, Form, Input, Modal, QueryView } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { showToast } from "@/lib/toast"
import { AdminHeader, DeleteButton, Table, toNumber } from "./parts"

const useShippingMethods = () =>
  useQuery({
    queryKey: ["admin", "shipping"],
    queryFn: () => unwrap(api.GET("/api/admin/shipping-methods")),
  })

type Method = NonNullable<ReturnType<typeof useShippingMethods>["data"]>[number]

export function ShippingPage() {
  const client = useQueryClient()
  const methods = useShippingMethods()
  const [editing, setEditing] = useState<Method | "new" | null>(null)
  const refresh = () =>
    client.invalidateQueries({ queryKey: ["admin", "shipping"] })

  return (
    <>
      <AdminHeader title="Shipping">
        <Button onClick={() => setEditing("new")}>Add a method</Button>
      </AdminHeader>
      <QueryView query={methods}>
        {(items) => (
          <Table
            head={["Name", "First kilogram", "Each further kilogram", "", " "]}
            empty={
              items.length === 0 &&
              "Without a shipping method, customers can't check out."
            }
          >
            {items.map((method) => (
              <tr key={method.id}>
                <td className="font-medium">
                  {method.name}
                  <span className="block font-normal text-ink-soft text-sm">
                    {method.description}
                  </span>
                </td>
                <td>{formatPrice(method.basePrice)}</td>
                <td>{formatPrice(method.pricePerKg)}</td>
                <td>
                  <Badge tone={method.active ? "green" : "neutral"}>
                    {method.active ? "Offered" : "Off"}
                  </Badge>
                </td>
                <td>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditing(method)}
                    >
                      Edit
                    </Button>
                    <DeleteButton
                      what={method.name}
                      onDelete={async () => {
                        await unwrap(
                          api.DELETE("/api/admin/shipping-methods/{id}", {
                            params: { path: { id: method.id } },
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
        <MethodForm
          method={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
    </>
  )
}

function MethodForm({
  method,
  onClose,
  onSaved,
}: {
  method: Method | null
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  async function submit(values: Record<string, string>) {
    const body = {
      name: values.name ?? "",
      description: values.description ?? "",
      basePrice: toNumber(values.basePrice),
      pricePerKg: toNumber(values.pricePerKg),
      position: toNumber(values.position),
      active: values.active === "on",
    }
    await unwrap(
      method
        ? api.PUT("/api/admin/shipping-methods/{id}", {
            params: { path: { id: method.id } },
            body,
          })
        : api.POST("/api/admin/shipping-methods", { body }),
    )
    await onSaved()
    showToast("The shipping method was saved")
    onClose()
  }
  return (
    <Modal
      title={method ? "Edit shipping method" : "New shipping method"}
      onClose={onClose}
    >
      <Form onSubmit={submit} className="space-y-5">
        {(busy) => (
          <>
            <Input label="Name" name="name" defaultValue={method?.name} />
            <Input
              label="Description"
              name="description"
              placeholder="2 to 4 working days"
              defaultValue={method?.description}
            />
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="First kilogram"
                name="basePrice"
                type="number"
                min={0}
                step={1000}
                defaultValue={method?.basePrice}
              />
              <Input
                label="Each further kilogram"
                name="pricePerKg"
                type="number"
                min={0}
                step={1000}
                defaultValue={method?.pricePerKg}
              />
            </div>
            <Input
              label="Position"
              name="position"
              type="number"
              min={0}
              defaultValue={method?.position ?? 0}
              hint="The lowest number is selected by default"
            />
            <label className="flex items-center gap-2.5">
              <input
                type="checkbox"
                name="active"
                defaultChecked={method?.active ?? true}
                className="size-5 accent-main-strong"
              />
              Offer at checkout
            </label>
            <Button type="submit" busy={busy}>
              Save method
            </Button>
          </>
        )}
      </Form>
    </Modal>
  )
}
