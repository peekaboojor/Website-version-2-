# Peekaboo WhatsApp Bot Extraction -> KaramBot

## Phase 1 (Audit + Copy)

### Source files identified in `official-peekaboo-website-` (WhatsApp/Gemini/bot scope)
- `backend/node-app/routes/whatsappWebhook.js`
- `backend/node-app/routes/staffInbox.js`
- `backend/node-app/routes/staffCampaigns.js`
- `backend/node-app/routes/templates.js`
- `backend/node-app/routes/campaigns.js`
- `backend/node-app/routes/consent.js`
- `backend/node-app/routes/faqBot.js`
- `backend/node-app/utils/autoReplyBot.js`
- `backend/node-app/utils/autoReplyAi.js`
- `backend/node-app/utils/geminiAutoReply.js`
- `backend/node-app/utils/aiFaqMemory.js`
- `backend/node-app/utils/whatsappMedia.js`
- `backend/node-app/utils/whatsappOptOut.js`
- `backend/node-app/utils/whatsappMarketing.js`
- `backend/node-app/utils/whatsappBookingConfirmation.js`
- `backend/node-app/utils/inboxEvents.js`
- `backend/node-app/utils/metaApiClient.js`
- `backend/node-app/utils/logger.js`
- `backend/node-app/models/WhatsAppMessage.js`
- `backend/node-app/models/Campaign.js`
- `backend/node-app/models/CampaignBroadcast.js`
- `backend/node-app/models/TemplateDefinition.js`
- `backend/node-app/models/QuickReply.js`
- `backend/node-app/models/AIFaqMemory.js`
- `backend/node-app/models/Settings.js`
- `backend/node-app/models/User.js`
- `backend/node-app/models/Theme.js`
- `backend/node-app/models/SubscriptionPlan.js`
- `backend/node-app/models/Child.js`
- `backend/node-app/models/HourlyBooking.js`
- `backend/node-app/models/BirthdayBooking.js`
- `backend/node-app/models/UserSubscription.js`
- `backend/node-app/middleware/auth.js`
- `backend/node-app/docs/whatsapp-webhook.md`
- `backend/node-app/package.json` (as dependency reference only)

### Files copied into `KaramBot`
- `KaramBot/peekaboo_extracted/backend/node-app/docs/whatsapp-webhook.md`
- `KaramBot/peekaboo_extracted/backend/node-app/middleware/auth.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/AIFaqMemory.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/BirthdayBooking.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/Campaign.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/CampaignBroadcast.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/Child.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/HourlyBooking.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/QuickReply.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/Settings.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/SubscriptionPlan.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/TemplateDefinition.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/Theme.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/User.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/UserSubscription.js`
- `KaramBot/peekaboo_extracted/backend/node-app/models/WhatsAppMessage.js`
- `KaramBot/peekaboo_extracted/backend/node-app/package.peekaboo-source.json`
- `KaramBot/peekaboo_extracted/backend/node-app/routes/campaigns.js`
- `KaramBot/peekaboo_extracted/backend/node-app/routes/consent.js`
- `KaramBot/peekaboo_extracted/backend/node-app/routes/faqBot.js`
- `KaramBot/peekaboo_extracted/backend/node-app/routes/staffCampaigns.js`
- `KaramBot/peekaboo_extracted/backend/node-app/routes/staffInbox.js`
- `KaramBot/peekaboo_extracted/backend/node-app/routes/templates.js`
- `KaramBot/peekaboo_extracted/backend/node-app/routes/whatsappWebhook.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/aiFaqMemory.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/autoReplyAi.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/autoReplyBot.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/geminiAutoReply.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/inboxEvents.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/logger.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/metaApiClient.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/whatsappBookingConfirmation.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/whatsappMarketing.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/whatsappMedia.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/whatsappOptOut.js`

### Missing dependencies KaramBot needs (detected from copied JS imports)
- `@google-cloud/logging`
- `express`
- `express-rate-limit`
- `jsonwebtoken`
- `mongoose`
- `multer`
- `pino`
- `pino-http`

### Confirmation about source integrity
- No files under `backend/`, `frontend/`, or any existing Peekaboo source path were edited.
- All newly added/edited files are under `KaramBot/` only.

## Phase 2 (Isolate business-specific logic inside tenant/config)

### Final KaramBot structure
- `KaramBot/peekaboo_extracted/backend/node-app/...` (copied bot engine + related routes/models/utils)
- `KaramBot/tenants/peekaboo/botContent.js` (tenant-specific business profile, prompts, keywords, escalation sets)
- `KaramBot/EXTRACTION_REPORT.md`

### Reusable engine files (genericized to read tenant data)
- `KaramBot/peekaboo_extracted/backend/node-app/utils/autoReplyBot.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/autoReplyAi.js`
- `KaramBot/peekaboo_extracted/backend/node-app/utils/geminiAutoReply.js`

### Tenant-specific files
- `KaramBot/tenants/peekaboo/botContent.js`

### Remaining hardcoded Peekaboo assumptions in KaramBot
- Many reply bodies in `keywordMap` inside `autoReplyBot.js` still include Peekaboo-specific phrasing and phone numbers.
- Dynamic fallback defaults for location/hours/daycare remain Peekaboo-centric when DB settings are missing.
- Some brand mentions remain in copied route/model naming and text payload schemas.
- No runtime multi-tenant selector was introduced (intentionally, per request).

### Explicit non-modification confirmation
- `official-peekaboo-website-` source files were not changed; extraction and refactor work was confined to `KaramBot/`.
