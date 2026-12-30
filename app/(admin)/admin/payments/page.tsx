"use client";

// Super admin → Payment gateways: the accounts all of the platform's own payments go into.

import { AdminPageHeader } from "@/components/admin/ui";
import { GatewaySettings } from "@/components/billing/GatewaySettings";

export default function AdminPaymentsPage() {
  return (
    <>
      <AdminPageHeader
        title="Payment gateways"
        description="Direct customers, resellers and resellers' clients pay into these. Clients of a white-label reseller pay that reseller instead."
      />
      <GatewaySettings
        endpoint="/api/admin/payment-gateways"
        noneActive="Nobody can pay online until you connect and switch on at least one gateway."
      />
    </>
  );
}
