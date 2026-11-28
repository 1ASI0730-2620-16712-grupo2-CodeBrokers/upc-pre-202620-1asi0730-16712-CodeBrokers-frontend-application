import { http as api } from "../../shared/infrastructure/http-client.js";

/** Reads the clinics catalog. */
export async function readClinics() {
    return (await api.get("/clinics")).data;
}

/**
 * Validates a professional license (simulated verification on the backend).
 *
 * @param {string} licenseNumber - License number typed by the doctor.
 * @returns {Promise<{isValid: boolean, reason: string|null}>} Validation result.
 */
export async function validateLicense(licenseNumber) {
    const response = await api.post("/licenses/validate", { licenseNumber });
    return { isValid: response.data.isValid, reason: response.data.reason ?? null };
}

/**
 * Registers a care provider (doctor) account with its profile.
 * Resolves with `{ok:true,data}` or `{ok:false,status,title,fields}`.
 *
 * @param {Object} data - Sign-up data.
 */
export async function signUpCareProvider(data) {
    try {
        const response = await api.post("/authentication/sign-up", {
            ...data,
            role: "CARE_PROVIDER",
        });
        return { ok: true, data: response.data };
    } catch (error) {
        const body = error.response?.data ?? {};
        const fields = {};
        for (const [name, messages] of Object.entries(body.errors ?? {})) {
            fields[name.charAt(0).toLowerCase() + name.slice(1)] = Array.isArray(messages) ? messages[0] : String(messages);
        }
        return { ok: false, status: error.response?.status ?? 0, title: body.title ?? "", fields };
    }
}
