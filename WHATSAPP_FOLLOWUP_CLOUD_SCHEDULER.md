# Cloud Scheduler Setup — WhatsApp Auto Follow-Up

## What it does

Every 15 minutes, Cloud Scheduler calls:

- `POST /api/admin/cron/whatsapp-followup`

The cron finds customers who messaged Peekaboo **60+ minutes ago** with no outbound reply yet, then sends a fixed WhatsApp template using `postWhatsAppTemplate()`.

This flow is **template-based** (no AI/Gemini).

Skip logic order:

1. Already got an outbound reply (bot or staff) after last inbound
2. Opted out
3. Already received a follow-up in the last 24 hours
4. Otherwise, send the configured template

---

## Step 1 — Configure template name (required)

In Admin → Settings, add:

- Key: `whatsapp_followup_template_name`
- Value: exact approved WhatsApp template name (example: `peekaboo_followup_ar`)

If this setting is missing, cron returns **HTTP 500** with `FOLLOWUP_CRON_CONFIG_ERROR` and sends nothing.

Template requirements:

- Approved in Meta WhatsApp Manager
- Category: Marketing or Utility
- Language: Arabic (`ar`) by default in cron

---

## Step 2 — Get `CRON_SECRET`

From GCP Console:

1. Cloud Run → service `peekaboo`
2. Edit & Deploy New Revision
3. Variables & Secrets → copy `CRON_SECRET`

---

## Step 3 — Create Cloud Scheduler job

- Name: `peekaboo-whatsapp-followup`
- Region: `me-west1` (or same region as Cloud Run)
- Frequency: `*/15 * * * *`
- Timezone: `Asia/Amman`
- Target type: HTTP
- URL: `https://peekaboojor.com/api/admin/cron/whatsapp-followup`
- Method: `POST`
- Body: `{}`
- Header: `x-cron-secret: <CRON_SECRET>`

---

## Step 4 — Cloud Run logs to monitor

| Log tag | Meaning |
|---|---|
| `FOLLOWUP_CRON_CONFIG_ERROR` | Missing template config |
| `FOLLOWUP_CRON_COMPLETED` | Run completed (check counts) |
| `FOLLOWUP_SENT` | Follow-up sent to one customer |
| `FOLLOWUP_SEND_FAILED` | Send failed (opt-out/Meta error) |
| `FOLLOWUP_SEND_ERROR` | Exception while sending |
| `FOLLOWUP_CRON_ERROR` | Fatal run-level error |

Normal case with no eligible contacts:

- `FOLLOWUP_CRON_COMPLETED` with `sent: 0`

---

## Notes

- Opted-out customers never receive follow-up messages.
- Limit is maximum **1 follow-up / customer / 24h**.
- If staff or bot already replied, no follow-up is sent.
- Missing template config is a hard fail (500), not a silent skip.
