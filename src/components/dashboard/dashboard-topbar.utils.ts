const dashboardTitles: Record<string, string> = {
  "/dashboard": "Home",
  "/dashboard/products": "Products",
  "/dashboard/categories": "Categories",
  "/dashboard/orders": "Orders",
  "/dashboard/subscriptions": "Subscriptions",
  "/dashboard/customers": "Customers",
  "/dashboard/invoices": "Invoices",
  "/dashboard/reports": "Reports",
  "/dashboard/discounts": "Discounts",
  "/dashboard/licenses": "Licenses",
  "/dashboard/email/campaigns": "Campaigns",
  "/dashboard/email/subscribers": "Subscribers",
  "/dashboard/affiliates": "Affiliate overview",
  "/dashboard/affiliates/clicks": "Affiliate clicks",
  "/dashboard/affiliates/referrals": "Affiliate referrals",
  "/dashboard/affiliates/payouts": "Affiliate payouts",
  "/dashboard/analytics": "Analytics",
  "/dashboard/settings/payments": "Payments",
  "/dashboard/settings/github": "GitHub",
  "/dashboard/setup": "Setup",
  "/dashboard/settings": "General settings",
  "/dashboard/settings/growth": "Growth settings",
  "/dashboard/settings/status": "Store status",
  "/dashboard/settings/api-keys": "API keys",
  "/dashboard/settings/embed": "Embed",
  "/dashboard/settings/webhooks": "Webhooks",
  "/dashboard/settings/webhooks/new": "Create webhook",
  "/dashboard/settings/about": "About Paymug",
  "/dashboard/settings/store": "Store",
  "/dashboard/pages": "Pages"
};

export function getDashboardTopbarTitle(pathname: string): string {
  if (pathname === "/dashboard/products/new") return "New product";
  if (pathname.startsWith("/dashboard/products/")) return "Edit product";
  if (
    pathname.startsWith("/dashboard/settings/webhooks/") &&
    pathname !== "/dashboard/settings/webhooks/new"
  ) {
    return "Edit webhook";
  }
  if (pathname.startsWith("/dashboard/settings/payments/")) return "Payments";
  if (pathname.startsWith("/dashboard/setup/")) return "Setup";
  if (pathname.startsWith("/dashboard/customers/")) return "Customers";
  return dashboardTitles[pathname] ?? "Dashboard";
}
