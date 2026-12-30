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
    <AuthPage title="Sign in">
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
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
            />
            <Button type="submit" size="lg" className="w-full" busy={busy}>
              Sign in
            </Button>
          </>
        )}
      </Form>
      <div className="mt-6 flex flex-wrap justify-between gap-3">
        <Link
          className={textLink}
          to={`/register${next && `?next=${encodeURIComponent(next)}`}`}
        >
          Create an account
        </Link>
        <Link className={textLink} to="/forgot-password">
          Forgot your password?
        </Link>
      </div>
    </AuthPage>
  )
}

export function RegisterPage() {
  const onSignedIn = useSignedIn()
  return (
    <AuthPage title="Create an account">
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
            <Input label="Name" name="name" autoComplete="name" />
            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
            />
            <Input
              label="Password"
              name="password"
              type="password"
              autoComplete="new-password"
              hint="At least 8 characters"
            />
            <Button type="submit" size="lg" className="w-full" busy={busy}>
              Create account
            </Button>
          </>
        )}
      </Form>
      <p className="mt-6">
        Already have one?{" "}
        <Link className={textLink} to="/login">
          Sign in
        </Link>
      </p>
    </AuthPage>
  )
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  return (
    <AuthPage title="Forgot password">
      {sent ? (
        <Alert tone="info">
          If there is an account with this address, an email with a link is on
          its way.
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
              <p>We will email you a link to choose a new password.</p>
              <Input
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
              />
              <Button type="submit" size="lg" className="w-full" busy={busy}>
                Send link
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
    <AuthPage title="New password">
      {done ? (
        <div className="space-y-5">
          <Alert tone="info">Your password was changed.</Alert>
          <ButtonLink to="/login">Sign in</ButtonLink>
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
                label="New password"
                name="password"
                type="password"
                autoComplete="new-password"
                hint="At least 8 characters"
              />
              <Button type="submit" size="lg" className="w-full" busy={busy}>
                Save password
              </Button>
            </>
          )}
        </Form>
      )}
    </AuthPage>
  )
}
