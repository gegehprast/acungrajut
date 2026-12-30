import { useQueryClient } from "@tanstack/react-query"
import { type ReactNode, useState } from "react"
import { Link, Navigate, useNavigate, useSearchParams } from "react-router"
import { Alert, Button, ButtonLink, Form, Input } from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import { useSession, useTitle } from "@/lib/hooks"
import { Container, PageHeader } from "./Layout"

const textLink = "font-medium text-main-strong underline underline-offset-4"

function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  useTitle(title)
  return (
    <>
      <PageHeader title={title} />
      <Container className="max-w-md">{children}</Container>
    </>
  )
}

/** Only paths on this site, so links can't send people elsewhere */
function useNext(): string {
  const next = useSearchParams()[0].get("next")
  return next && /^\/(?![/\\])/.test(next) ? next : ""
}

function useSignedIn() {
  const client = useQueryClient()
  const navigate = useNavigate()
  const next = useNext()
  return (session: { user: Schemas["Me"] | null }) => {
    client.setQueryData(["session"], session)
    // The cart was merged with the one in the account
    client.invalidateQueries({ queryKey: ["cart"] })
    const home = session.user?.role === "customer" ? "/account" : "/admin"
    navigate(next || home, { replace: true })
  }
}

export function LoginPage() {
  const onSignedIn = useSignedIn()
  const next = useNext()
  const { data } = useSession()
  if (data?.user) return <Navigate to={next || "/account"} replace />

  return (
    <AuthPage title="Masuk">
      <Form
        className="space-y-5"
        onSubmit={async ({ email = "", password = "" }) =>
          onSignedIn(
            await unwrap(
              api.POST("/api/auth/login", { body: { email, password } }),
            ),
          )
        }
      >
        {(busy) => (
          <>
            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
            />
            <Input
              label="Kata sandi"
              name="password"
              type="password"
              autoComplete="current-password"
            />
            <Button type="submit" size="lg" className="w-full" busy={busy}>
              Masuk
            </Button>
          </>
        )}
      </Form>
      <div className="mt-6 flex flex-wrap justify-between gap-3">
        <Link
          className={textLink}
          to={`/register${next && `?next=${encodeURIComponent(next)}`}`}
        >
          Buat akun
        </Link>
        <Link className={textLink} to="/forgot-password">
          Lupa kata sandi?
        </Link>
      </div>
    </AuthPage>
  )
}

export function RegisterPage() {
  const onSignedIn = useSignedIn()
  return (
    <AuthPage title="Buat akun">
      <Form
        className="space-y-5"
        onSubmit={async ({ name = "", email = "", password = "" }) =>
          onSignedIn(
            await unwrap(
              api.POST("/api/auth/register", {
                body: { name, email, password },
              }),
            ),
          )
        }
      >
        {(busy) => (
          <>
            <Input label="Nama" name="name" autoComplete="name" />
            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
            />
            <Input
              label="Kata sandi"
              name="password"
              type="password"
              autoComplete="new-password"
              hint="Minimal 8 karakter"
            />
            <Button type="submit" size="lg" className="w-full" busy={busy}>
              Buat akun
            </Button>
          </>
        )}
      </Form>
      <p className="mt-6">
        Sudah punya akun?{" "}
        <Link className={textLink} to="/login">
          Masuk
        </Link>
      </p>
    </AuthPage>
  )
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  return (
    <AuthPage title="Lupa kata sandi">
      {sent ? (
        <Alert tone="info">
          Kalau ada akun dengan alamat ini, email berisi tautan sedang kami
          kirim.
        </Alert>
      ) : (
        <Form
          className="space-y-5"
          onSubmit={async ({ email = "" }) => {
            await unwrap(
              api.POST("/api/auth/forgot-password", { body: { email } }),
            )
            setSent(true)
          }}
        >
          {(busy) => (
            <>
              <p>Kami akan mengirim tautan untuk membuat kata sandi baru.</p>
              <Input
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
              />
              <Button type="submit" size="lg" className="w-full" busy={busy}>
                Kirim tautan
              </Button>
            </>
          )}
        </Form>
      )}
    </AuthPage>
  )
}

export function ResetPasswordPage() {
  const token = useSearchParams()[0].get("token") ?? ""
  const [done, setDone] = useState(false)
  return (
    <AuthPage title="Kata sandi baru">
      {done ? (
        <div className="space-y-5">
          <Alert tone="info">Kata sandi Anda sudah diubah.</Alert>
          <ButtonLink to="/login">Masuk</ButtonLink>
        </div>
      ) : (
        <Form
          className="space-y-5"
          onSubmit={async ({ password = "" }) => {
            await unwrap(
              api.POST("/api/auth/reset-password", {
                body: { token, password },
              }),
            )
            setDone(true)
          }}
        >
          {(busy) => (
            <>
              <Input
                label="Kata sandi baru"
                name="password"
                type="password"
                autoComplete="new-password"
                hint="Minimal 8 karakter"
              />
              <Button type="submit" size="lg" className="w-full" busy={busy}>
                Simpan kata sandi
              </Button>
            </>
          )}
        </Form>
      )}
    </AuthPage>
  )
}
