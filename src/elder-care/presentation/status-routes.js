/**
 * Route of the "Your patients' status" view for the doctor (inside the role shell).
 */
export const statusRoutes = [
    {
        path: "/professional/status",
        component: () => import("./views/patients-status.vue"),
        meta: { role: "professional", title: "psTitle" },
    },
];
