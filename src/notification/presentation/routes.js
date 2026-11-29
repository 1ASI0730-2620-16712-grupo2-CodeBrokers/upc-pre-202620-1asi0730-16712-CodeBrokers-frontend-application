/**
 * Notification inbox for each role (inside the role shell).
 */
export const notificationRoutes = ["professional", "family"].map((role) => ({
    path: "/" + role + "/notifications",
    component: () => import("./views/notifications.vue"),
    meta: { role, title: "nfTitle" },
}));
