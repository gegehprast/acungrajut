import type { RedisClient } from "bun"
import { logger } from "@/core/logger"
import { redis } from "@/core/redis"

const READY = "queue:email"
const PROCESSING = "queue:email:processing"
const DELAYED = "queue:email:delayed"
const FAILED = "queue:email:failed"
const MAX_ATTEMPTS = 6

export interface EmailJob {
  id: string
  to: string
  subject: string
  text: string
  attempts: number
}

/**
 * Queue an email. Never throws: an order must not fail because mail is down.
 */
export async function enqueueEmail(
  email: Pick<EmailJob, "to" | "subject" | "text">,
): Promise<void> {
  const job: EmailJob = { id: crypto.randomUUID(), attempts: 0, ...email }
  try {
    await redis.send("LPUSH", [READY, JSON.stringify(job)])
  } catch (error) {
    logger.error("Could not queue email", { subject: email.subject, error })
  }
}

/** Put back jobs that a previous worker had taken when it died */
export async function recoverEmailJobs(): Promise<void> {
  while (await redis.send("LMOVE", [PROCESSING, READY, "RIGHT", "LEFT"])) {
    // LMOVE returns null once the list is empty
  }
}

/** Move jobs whose retry time has come back to the ready list */
export async function promoteDelayedEmails(): Promise<void> {
  const due = (await redis.send("ZRANGEBYSCORE", [
    DELAYED,
    "-inf",
    String(Date.now()),
  ])) as string[]
  for (const raw of due) {
    await redis.send("LPUSH", [READY, raw])
    await redis.send("ZREM", [DELAYED, raw])
  }
}

/**
 * Wait up to 5 seconds for a job and process it. A job stays in the
 * processing list until it is done, so a crash delays it but never loses it.
 */
export async function processNextEmail(
  blocking: RedisClient,
  send: (job: EmailJob) => Promise<void>,
): Promise<void> {
  const raw = (await blocking.send("BLMOVE", [
    READY,
    PROCESSING,
    "RIGHT",
    "LEFT",
    "5",
  ])) as string | null
  if (!raw) return

  const job = JSON.parse(raw) as EmailJob
  try {
    await send(job)
    logger.info("Email sent", { id: job.id, subject: job.subject })
  } catch (error) {
    const attempts = job.attempts + 1
    const retry = JSON.stringify({ ...job, attempts })
    if (attempts >= MAX_ATTEMPTS) {
      logger.error("Email failed permanently", { id: job.id, error })
      await redis.send("LPUSH", [FAILED, retry])
    } else {
      // 30s, 1m, 2m, 4m, 8m
      const delay = 30_000 * 2 ** (attempts - 1)
      logger.warn("Email failed, will retry", { id: job.id, attempts, error })
      await redis.send("ZADD", [DELAYED, String(Date.now() + delay), retry])
    }
  }
  await redis.send("LREM", [PROCESSING, "1", raw])
}
