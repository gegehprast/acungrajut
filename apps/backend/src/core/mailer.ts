import nodemailer from "nodemailer"
import { config } from "@/config"
import { logger } from "@/core/logger"
import type { EmailJob } from "@/core/queue"

const transport = config.SMTP_HOST
  ? nodemailer.createTransport({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.SMTP_PORT === 465,
      auth: config.SMTP_USER
        ? { user: config.SMTP_USER, pass: config.SMTP_PASSWORD }
        : undefined,
    })
  : null

export async function sendEmail(job: EmailJob): Promise<void> {
  if (!transport) {
    // The body may hold a password reset link, so it is not logged.
    logger.warn("SMTP_HOST is not set, dropping email", {
      subject: job.subject,
    })
    return
  }
  await transport.sendMail({
    from: config.MAIL_FROM,
    to: job.to,
    subject: job.subject,
    text: job.text,
  })
}
