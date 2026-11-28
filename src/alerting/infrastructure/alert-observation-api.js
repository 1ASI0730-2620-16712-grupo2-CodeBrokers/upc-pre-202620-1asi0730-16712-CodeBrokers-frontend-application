import { http as api } from "../../shared/infrastructure/http-client.js";
import { DEMO_PROFESSIONAL_ID } from "./demo-actors.js";



/** Maximum length of an observation, as validated by the backend. */
export const OBSERVATION_MAX_LENGTH = 1000;

/**
 * Error raised when an observation cannot be saved.
 *
 * @class ObservationError
 */
export class ObservationError extends Error {
    constructor(code) {
        super(code);
        this.code = code;
    }
}

/**
 * Reads the observation of an alert.
 *
 * @param {string} alertId - Alert identifier.
 * @returns {Promise<Object|null>} The observation, or null when the alert has none.
 */
export async function readObservation(alertId) {
    try {
        const response = await api.get(`/alerts/${alertId}/observation`);
        return response.status === 200 ? response.data : null;
    } catch (error) {
        if (error.response?.status === 404) return null;
        throw new ObservationError("UNAVAILABLE");
    }
}

/**
 * Saves the brief observation of an attended alert.
 *
 * @param {string} alertId - Alert identifier.
 * @param {string} text - Observation text.
 * @returns {Promise<Object>} The saved observation.
 */
export async function createObservation(alertId, text) {
    try {
        const response = await api.post(`/alerts/${alertId}/observation`, {
            text,
            // TODO: replace with the signed-in user once authentication is available (VTL-79).
            createdBy: DEMO_PROFESSIONAL_ID,
        });
        return response.data;
    } catch (error) {
        const status = error.response?.status;
        const code =
            status === 400 ? "INVALID" : status === 404 ? "NOT_FOUND" : status === 409 ? "CONFLICT" : "UNAVAILABLE";
        throw new ObservationError(code);
    }
}
