import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createEnquirySchema } from "../src/modules/crm/schemas.ts";
import {
  calculateStockAfterMovement,
  createProductSchema,
  isLowStock,
} from "../src/modules/inventory/schemas.ts";
import { dispatchWhatsAppSchema } from "../src/modules/whatsapp/schemas.ts";

describe("Enquiry CRM & WhatsApp Consent", () => {
  it("validates enquiry lead creation", () => {
    const res = createEnquirySchema.safeParse({
      fullName: "Rohan Sharma",
      phone: "+91 98450 88776",
      source: "walk_in",
    });
    assert.equal(res.success, true);
  });

  it("enforces WhatsApp opt-in consent before dispatch", () => {
    const denied = dispatchWhatsAppSchema.safeParse({
      recipientPhone: "+91 98450 11223",
      templateKey: "expiry_reminder",
      optInVerified: false,
    });
    assert.equal(denied.success, false);

    const allowed = dispatchWhatsAppSchema.safeParse({
      recipientPhone: "+91 98450 11223",
      templateKey: "expiry_reminder",
      optInVerified: true,
    });
    assert.equal(allowed.success, true);
  });
});

describe("Inventory Stock & Low-Stock Logic", () => {
  it("calculates stock movements without going negative", () => {
    assert.equal(calculateStockAfterMovement(10, -3), 7);
    assert.equal(calculateStockAfterMovement(2, -5), 0);
    assert.equal(calculateStockAfterMovement(4, 5), 9);
  });

  it("detects low-stock products accurately", () => {
    assert.equal(isLowStock(3, 5), true);
    assert.equal(isLowStock(5, 5), true);
    assert.equal(isLowStock(6, 5), false);
  });

  it("validates product creation schema", () => {
    const res = createProductSchema.safeParse({
      sku: "SUP-WHEY-1KG",
      name: "Whey Isolate 1kg",
      category: "Supplements",
      costPrice: 1500,
      sellingPrice: 2200,
      stockQty: 10,
      lowStockThreshold: 5,
    });
    assert.equal(res.success, true);
  });
});
