// app/apps/_pages/index.ts
// Registry of the twelve mocked estate first screens. Each module owns one
// app: a default-exported server component (the screen body) plus its `meta`
// (title, product-voice subtitle). app/apps/[slug]/page.tsx renders the
// shared chrome - status chip, MOCKUP badge, heading, explainer - around the
// registered body. tests/mock-apps.test.ts holds this registry and the
// sidebar's estate list in lockstep.

import type { ComponentType } from "react";
import * as accessReviews from "./access-reviews";
import * as chargebacks from "./chargebacks";
import * as customer360 from "./customer-360";
import * as featureFlags from "./feature-flags";
import * as payoutExceptions from "./payout-exceptions";
import * as reconciliation from "./reconciliation";
import * as refunds from "./refunds";
import * as releaseApprovals from "./release-approvals";
import * as sanctionsPep from "./sanctions-pep";
import * as sarFiling from "./sar-filing";
import * as serviceCatalog from "./service-catalog";
import * as transactionMonitoring from "./transaction-monitoring";

export interface MockAppModule {
  meta: { title: string; subtitle: string };
  Body: ComponentType;
}

function register(module: {
  meta: { title: string; subtitle: string };
  default: ComponentType;
}): MockAppModule {
  return { meta: module.meta, Body: module.default };
}

export const MOCK_APP_PAGES: Record<string, MockAppModule> = {
  "sanctions-pep": register(sanctionsPep),
  "transaction-monitoring": register(transactionMonitoring),
  "sar-filing": register(sarFiling),
  refunds: register(refunds),
  chargebacks: register(chargebacks),
  "payout-exceptions": register(payoutExceptions),
  reconciliation: register(reconciliation),
  "feature-flags": register(featureFlags),
  "release-approvals": register(releaseApprovals),
  "service-catalog": register(serviceCatalog),
  "customer-360": register(customer360),
  "access-reviews": register(accessReviews),
};
