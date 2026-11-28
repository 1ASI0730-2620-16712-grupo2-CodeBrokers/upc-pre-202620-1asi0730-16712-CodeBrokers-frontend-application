import { http as api } from "../../shared/infrastructure/http-client.js";

/**
 * Reads the most recent measurement of each type of one older adult.
 *
 * @param {string} olderAdultId - Older adult identifier (GUID).
 * @returns {Promise<Object[]>} One record per type; empty when there are none.
 */
export async function readLatestHealthRecords(olderAdultId) {
    const response = await api.get(`/older-adults/${olderAdultId}/health-records/latest`);
    return response.data;
}

/**
 * Reads the open alerts (pending or in review) of every patient, in a single page.
 *
 * @returns {Promise<Object[]>} Open alerts.
 */
export async function readOpenAlerts() {
    const response = await api.get("/alerts", { params: { pageSize: 100 } });
    return response.data.items.filter((a) => a.status === "PENDING" || a.status === "IN_REVIEW");
}
