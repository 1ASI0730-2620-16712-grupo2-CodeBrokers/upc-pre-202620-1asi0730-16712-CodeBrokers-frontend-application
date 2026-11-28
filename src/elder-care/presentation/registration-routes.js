/**
 * Public route to register a family caregiver (outside the role shell).
 */
export const registrationRoute = {
    path: "/register/family-caregiver",
    name: "register-family-caregiver",
    component: () => import("./views/caregiver-registration.vue"),
    meta: { title: "registerCaregiver" },
};

/**
 * Routes of the measurement and monitoring-rule forms (inside the role shell).
 */
export const monitoringFormRoutes = [
    {
        path: "/professional/patients/:id/measurements/new",
        component: () =>
            import("../../preventive-monitoring/presentation/views/record-measurement.vue"),
        meta: { role: "professional", title: "mTitle" },
    },
    {
        path: "/professional/patients/:id/rules",
        component: () =>
            import("../../preventive-monitoring/presentation/views/monitoring-rules.vue"),
        meta: { role: "professional", title: "rTitle" },
    },
    {
        path: "/family/measurements/new",
        component: () =>
            import("../../preventive-monitoring/presentation/views/record-measurement.vue"),
        meta: { role: "family", title: "mTitle" },
    },
];
