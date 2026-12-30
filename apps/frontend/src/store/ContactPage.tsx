import type { ReactNode } from "react"
import { Link } from "react-router"
import { Icon, type IconName } from "@/components/icons"
import { ButtonLink, QueryView } from "@/components/ui"
import { WhatsAppButton } from "@/components/WhatsApp"
import type { Schemas } from "@/lib/api"
import { useStorefront, useTitle } from "@/lib/hooks"
import { formatPhone, whatsappLink } from "@/lib/whatsapp"
import { Container, PageHeader } from "./Layout"

type Store = Schemas["Storefront"]["store"]

const textLink =
  "font-medium text-main-strong underline underline-offset-4 hover:text-main-dark"

export function ContactPage() {
  useTitle("Kontak")
  const storefront = useStorefront()

  return (
    <>
      <PageHeader title="Kontak">
        Ada pertanyaan atau ide? Kami senang mendengarnya.
      </PageHeader>
      <Container className="max-w-5xl">
        <QueryView query={storefront}>
          {({ store, pages }) => (
            <div className="space-y-16">
              <div className="grid items-start gap-8 lg:grid-cols-[1.3fr_1fr]">
                <MainContact store={store} />
                <Details store={store} />
              </div>
              {store.whatsapp && <Topics store={store} />}
              <Questions pages={pages} />
            </div>
          )}
        </QueryView>
      </Container>
    </>
  )
}

function MainContact({ store }: { store: Store }) {
  return (
    <section className="rounded-xl border-4 border-secondary p-6 shadow-item md:p-8 lg:only:col-span-2">
      {store.whatsapp ? (
        <>
          <h2 className="font-semibold text-2xl">Chat di WhatsApp</h2>
          <p className="mt-2 font-semibold text-3xl text-main-strong">
            {formatPhone(store.whatsapp)}
          </p>
          <p className="mt-3 mb-6 text-lg">
            Semua pertanyaan, penawaran harga, dan kabar pesanan kami layani
            lewat WhatsApp.
          </p>
          <WhatsAppButton
            phone={store.whatsapp}
            text={`Halo ${store.storeName}, saya mau bertanya.`}
            size="lg"
          >
            Mulai chat
          </WhatsAppButton>
        </>
      ) : (
        <>
          <h2 className="font-semibold text-2xl">Punya ide?</h2>
          <p className="mt-3 mb-6 text-lg">
            Ceritakan apa yang ingin Anda pesan. Kami akan menghubungi Anda di
            WhatsApp dengan penawaran harga.
          </p>
          <ButtonLink to="/custom" size="lg">
            Pesan Custom
          </ButtonLink>
        </>
      )}
    </section>
  )
}

/** Only what the shop has filled in */
function Details({ store }: { store: Store }) {
  const { openingHours, address, instagram } = store
  if (!openingHours && !address && !instagram) return null
  return (
    <ul className="space-y-6 rounded-xl bg-blush p-6 md:p-8">
      {openingHours && (
        <Detail icon="clock" title="Jam buka">
          <p className="whitespace-pre-line">{openingHours}</p>
        </Detail>
      )}
      {address && (
        <Detail icon="pin" title="Alamat">
          <p className="whitespace-pre-line">{address}</p>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
            target="_blank"
            rel="noreferrer"
            className={`mt-1 inline-block ${textLink}`}
          >
            Buka di Google Maps
          </a>
        </Detail>
      )}
      {instagram && (
        <Detail icon="image" title="Instagram">
          <a
            href={`https://instagram.com/${instagram}`}
            target="_blank"
            rel="noreferrer"
            className={textLink}
          >
            @{instagram}
          </a>
        </Detail>
      )}
    </ul>
  )
}

function Detail({
  icon,
  title,
  children,
}: {
  icon: IconName
  title: string
  children: ReactNode
}) {
  return (
    <li className="flex gap-4">
      <Icon name={icon} className="mt-0.5 size-6 text-main-strong" />
      <div className="min-w-0 break-words">
        <h2 className="font-semibold text-lg">{title}</h2>
        {children}
      </div>
    </li>
  )
}

function Topics({ store }: { store: Store }) {
  const chat = (text: string) =>
    whatsappLink(store.whatsapp, `Halo ${store.storeName}, ${text}`)
  return (
    <section>
      <h2 className="mb-5 font-semibold text-2xl">Apa yang bisa kami bantu?</h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        <Topic
          icon="pencil"
          title="Pesan custom"
          text="Warna, ukuran, atau bentuk sesuai keinginan Anda"
          to="/custom"
        />
        <Topic
          icon="bag"
          title="Tanya soal barang"
          text="Bahan, ukuran, atau lama pengerjaan"
          href={chat("saya mau bertanya tentang barang ini: ")}
        />
        <Topic
          icon="truck"
          title="Pesanan dan pembayaran"
          text="Siapkan nomor pesanan Anda"
          href={chat("saya mau bertanya tentang pesanan nomor: ")}
        />
        <Topic
          icon="user"
          title="Lupa kata sandi"
          text="Kami kirim tautan untuk membuat yang baru"
          to="/forgot-password"
        />
      </ul>
    </section>
  )
}

function Topic({
  icon,
  title,
  text,
  ...target
}: { icon: IconName; title: string; text: string } & (
  | { to: string }
  | { href: string }
)) {
  const className =
    "flex h-full items-center gap-4 rounded-xl border-2 border-secondary p-5 transition-colors hover:border-main-strong hover:bg-blush"
  const content = (
    <>
      <Icon name={icon} className="size-7 text-main-strong" />
      <span className="flex-1">
        <span className="block font-semibold text-lg">{title}</span>
        <span className="text-ink-soft">{text}</span>
      </span>
      <Icon
        name={"to" in target ? "right" : "chat"}
        className="size-5 text-ink-soft"
      />
    </>
  )
  return (
    <li>
      {"to" in target ? (
        <Link to={target.to} className={className}>
          {content}
        </Link>
      ) : (
        <a
          href={target.href}
          target="_blank"
          rel="noreferrer"
          className={className}
        >
          {content}
        </a>
      )}
    </li>
  )
}

/** How the shop itself works. Anything else belongs on a page in the CMS. */
const questions = [
  {
    question: "Bisakah saya meminta warna atau ukuran lain?",
    answer:
      "Bisa. Pilih “Minta penyesuaian” di halaman barang, lalu jelaskan yang ingin diubah. Kami kirim penawaran harganya dulu, dan Anda baru membayar kalau setuju.",
  },
  {
    question: "Bagaimana cara membayar?",
    answer:
      "Lewat transfer bank. Nomor rekening dan batas waktunya ada di halaman pesanan. Setelah transfer, unggah foto buktinya di halaman yang sama.",
  },
  {
    question: "Berapa ongkos kirimnya?",
    answer:
      "Ongkos kirim dihitung dari berat barang dan tampil sebelum Anda membuat pesanan.",
  },
  {
    question: "Apakah saya harus punya akun?",
    answer:
      "Tidak. Simpan saja tautan halaman pesanan Anda. Dengan akun, semua pesanan dan alamat Anda tersimpan di satu tempat.",
  },
]

function Questions({ pages }: { pages: Schemas["Storefront"]["pages"] }) {
  return (
    <section>
      <h2 className="mb-5 font-semibold text-2xl">Sering ditanyakan</h2>
      <div className="divide-y-2 divide-secondary/60 border-secondary/60 border-y-2">
        {questions.map(({ question, answer }) => (
          <details key={question} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium text-lg hover:text-main-strong [&::-webkit-details-marker]:hidden">
              {question}
              <Icon
                name="down"
                className="size-5 text-main-strong transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="max-w-prose pb-5">{answer}</p>
          </details>
        ))}
      </div>
      {pages.length > 0 && (
        <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
          Baca juga:
          {pages.map(({ slug, title }) => (
            <Link key={slug} to={`/pages/${slug}`} className={textLink}>
              {title}
            </Link>
          ))}
        </p>
      )}
    </section>
  )
}
