import { z } from "zod";

export const dispatchWhatsAppSchema = z.object({
  recipientPhone: z.string().trim().min(7, "Recipient phone is required").max(20),
  templateKey: z.string().trim().min(2, "Select a template"),
  optInVerified: z.literal(true, {
    error: "Member opt-in consent is required before sending WhatsApp messages",
  }),
});

export type DispatchWhatsAppInput = z.infer<typeof dispatchWhatsAppSchema>;

export interface WhatsAppTemplateRecord {
  key: string;
  title: string;
  category: "transactional" | "reminder" | "marketing";
  body: string;
}

export interface WhatsAppLogRecord {
  id: string;
  recipientPhone: string;
  templateKey: string;
  status: "queued" | "sent" | "delivered" | "failed";
  sentAt: string;
}
