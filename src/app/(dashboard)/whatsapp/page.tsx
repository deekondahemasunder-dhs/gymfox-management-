import { WhatsAppManager } from "@/modules/whatsapp/components/whatsapp-manager";
import type {
  WhatsAppLogRecord,
  WhatsAppTemplateRecord,
} from "@/modules/whatsapp/schemas";

const TEMPLATES: WhatsAppTemplateRecord[] = [
  {
    key: "welcome_member",
    title: "Welcome & QR Pass",
    category: "transactional",
    body: "Welcome to {{gym_name}}! Your membership is active. Open your GYMFOX PWA for your QR entry pass.",
  },
  {
    key: "payment_receipt",
    title: "Payment Receipt",
    category: "transactional",
    body: "Thank you {{name}}! We received {{amount}} for {{plan_name}}. Invoice #{{invoice_no}}.",
  },
  {
    key: "expiry_reminder",
    title: "Renewal Reminder (3 Days)",
    category: "reminder",
    body: "Hi {{name}}, your {{plan_name}} expires in 3 days. Renew at the front desk to keep your streak!",
  },
  {
    key: "trial_followup",
    title: "Trial Follow-Up",
    category: "marketing",
    body: "Hi {{name}}, hope you enjoyed your trial session at {{gym_name}}! Reply to claim your starter offer.",
  },
];

const PREVIEW_LOGS: WhatsAppLogRecord[] = [
  {
    id: "wa-1",
    recipientPhone: "+91 98450 11223",
    templateKey: "payment_receipt",
    status: "delivered",
    sentAt: "10 min ago",
  },
  {
    id: "wa-2",
    recipientPhone: "+91 98450 77889",
    templateKey: "expiry_reminder",
    status: "sent",
    sentAt: "1 hr ago",
  },
];

export default function WhatsAppPage() {
  return <WhatsAppManager templates={TEMPLATES} initialLogs={PREVIEW_LOGS} />;
}
