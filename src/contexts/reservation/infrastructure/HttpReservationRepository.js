import { httpClient } from '../../../shared/infrastructure/httpClient.js';

export class HttpReservationRepository {
  async create({ huariqueId, huariqueName, dinerName, date, time, partySize, notes }) {
    const response = await httpClient.post('/reservation-api/reservations', {
      huariqueId,
      huariqueName,
      dinerName,
      date,
      time,
      partySize: Number(partySize),
      notes: notes || '',
    });
    return response.data;
  }

  async listMine() {
    const response = await httpClient.get('/reservation-api/reservations/me');
    return Array.isArray(response.data) ? response.data : [];
  }

  async listByHuarique(huariqueId) {
    const response = await httpClient.get(
      `/reservation-api/reservations/huarique/${encodeURIComponent(huariqueId)}`,
    );
    return Array.isArray(response.data) ? response.data : [];
  }

  async updateStatus(id, status) {
    const response = await httpClient.put(
      `/reservation-api/reservations/${encodeURIComponent(id)}/status`,
      { status: String(status).toUpperCase() },
    );
    return response.data;
  }
}

export const reservationRepository = new HttpReservationRepository();
