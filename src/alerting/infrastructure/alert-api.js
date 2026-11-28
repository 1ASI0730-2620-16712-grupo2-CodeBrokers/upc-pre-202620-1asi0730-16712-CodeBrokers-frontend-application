import { http as api } from "../../shared/infrastructure/http-client.js";
import { assembleApiAlerts, assembleStatusHistory } from "./alert.assembler.js";
import { readStoredSession } from "../../shared/infrastructure/session-storage.js";

/**
 * Error raised when an alert status change cannot be completed.
 *
 * @class AlertStatusError
 */
export class AlertStatusError extends Error {
    constructor(code) {
        super(code);
        this.code = code;
    }
}

/**
 * Reads the alerts of one patient with their status history.
 *
 * @param {string} patientId - Older adult identifier (GUID) returned by the backend.
 * @param {Object[]} records - Health records already loaded for the patient.
 * @returns {Promise<{alerts: Object[], interventions: Object[]}>}
 */
export async function readAlerts(patientId, records = []) {
    if (!patientId) return { alerts: [], interventions: [] };
    const page = await api.get("/alerts", {
        params: { olderAdultId: patientId, pageSize: 100 },
    });
    const alerts = assembleApiAlerts(patientId, page.data.items, records);
    if (!alerts.length) return { alerts, interventions: [] };
    // One request for every alert (VTL-109): ?alertIds=a&alertIds=b
    const response = await api.get("/alerts/status-history", {
        params: { alertIds: alerts.map((a) => a.id) },
        paramsSerializer: { indexes: null },
    });
    const histories = response.data.map((h) =>
        assembleStatusHistory(h.alertId, h.history),
    );
    return { alerts, interventions: histories.flat() };
}

/**
 * Changes the status of an alert, sending the version that was read.
 *
 * @param {Object} alert - Alert being changed.
 * @param {"IN_REVIEW"|"ATTENDED"} status - Requested status.
 * @returns {Promise<void>}
 */
export async function changeAlertStatus(alert, status) {
    try {
        await api.patch(`/alerts/${alert.id}/status`, {
            status,
            changedBy: readStoredSession()?.user?.id,
            version: alert.version,
        });
    } catch (error) {
        const code = { 409: "CONFLICT", 404: "NOT_FOUND", 400: "INVALID" }[
            error.response?.status
        ];
        throw new AlertStatusError(code ?? "UNAVAILABLE");
    }
}
