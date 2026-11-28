import { http as api } from "../../shared/infrastructure/http-client.js";


/** Reads the clinics catalog. */
export async function readClinics() {
    return (await api.get("/clinics")).data;
}

/**
 * Reads the care providers of a clinic, or the independent ones.
 *
 * @param {{clinicId?: string, independent?: boolean}} filter - Listing filter.
 */
export async function readCareProviders(filter) {
    const params = filter.independent ? { independent: true } : { clinicId: filter.clinicId };
    return (await api.get("/care-providers", { params })).data;
}

/**
 * Registers a family caregiver together with the older adult and the first measurements.
 * Resolves with `{ok:true,data}` or `{ok:false,status,fields}` where `fields` maps field name to message.
 */
export async function registerFamilyCaregiver(payload) {
    try {
        const response = await api.post("/authentication/sign-up/family-caregiver", payload);
        return { ok: true, data: response.data };
    } catch (error) {
        const status = error.response?.status ?? 0;
        const body = error.response?.data ?? {};
        const fields = {};
        for (const [name, messages] of Object.entries(body.errors ?? {})) {
            fields[name] = Array.isArray(messages) ? messages[0] : String(messages);
        }
        return { ok: false, status, fields, title: body.title ?? "" };
    }
}
