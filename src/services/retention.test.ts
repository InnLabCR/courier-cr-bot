import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  messagesDelete: vi.fn(),
  sessionsDelete: vi.fn(),
  escalationsDelete: vi.fn(),
  surveysUpdate: vi.fn(),
  packagesUpdate: vi.fn(),
  logCreate: vi.fn(),
}));

vi.mock("../lib/db", () => ({
  db: {
    conversationMessage: { deleteMany: mocks.messagesDelete },
    conversationSession: { deleteMany: mocks.sessionsDelete },
    escalation: { deleteMany: mocks.escalationsDelete },
    satisfactionSurvey: { updateMany: mocks.surveysUpdate },
    package: { updateMany: mocks.packagesUpdate },
    deletionLog: { create: mocks.logCreate },
  },
}));

import { ANONYMIZED_PHONE, deletePersonalData, phoneVariants, purgeExpiredData, retentionCutoff } from "./retention";

beforeEach(() => {
  vi.clearAllMocks();
  for (const m of [mocks.messagesDelete, mocks.sessionsDelete, mocks.escalationsDelete, mocks.surveysUpdate, mocks.packagesUpdate]) {
    m.mockResolvedValue({ count: 0 });
  }
});

describe("retentionCutoff", () => {
  it("resta los dias de retencion", () => {
    const now = new Date("2026-11-12T00:00:00Z");
    expect(retentionCutoff(90, now).toISOString()).toBe("2026-08-14T00:00:00.000Z");
  });
});

describe("phoneVariants", () => {
  it("respeta los prefijos whatsapp: y web:", () => {
    expect(phoneVariants("whatsapp:+50688001001")).toEqual(["whatsapp:+50688001001"]);
    expect(phoneVariants("web:demo-abc")).toEqual(["web:demo-abc"]);
  });

  it("normaliza numeros escritos a mano", () => {
    expect(phoneVariants("+506 8800-1001")).toEqual(["whatsapp:+50688001001"]);
    expect(phoneVariants("88001001")).toEqual(["whatsapp:+50688001001"]);
  });

  it("devuelve vacio si no hay numero", () => {
    expect(phoneVariants("   ")).toEqual([]);
  });
});

describe("purgeExpiredData", () => {
  it("borra por fecha de corte y no registra nada si no habia datos vencidos", async () => {
    const counts = await purgeExpiredData(90, new Date("2026-11-12T00:00:00Z"));
    expect(counts).toEqual({ messages: 0, sessions: 0, escalations: 0, surveys: 0, packages: 0 });
    expect(mocks.messagesDelete).toHaveBeenCalledWith({
      where: { createdAt: { lt: new Date("2026-08-14T00:00:00.000Z") } },
    });
    expect(mocks.logCreate).not.toHaveBeenCalled();
  });

  it("registra en el log solo cantidades, sin telefonos", async () => {
    mocks.messagesDelete.mockResolvedValue({ count: 12 });
    mocks.sessionsDelete.mockResolvedValue({ count: 3 });
    await purgeExpiredData(90);
    expect(mocks.logCreate).toHaveBeenCalledWith({
      data: { reason: "RETENTION", messages: 12, sessions: 3, escalations: 0, surveys: 0, packages: 0 },
    });
  });

  it("anonimiza las encuestas en vez de borrarlas", async () => {
    await purgeExpiredData(90);
    expect(mocks.surveysUpdate.mock.calls[0][0].data).toEqual({ phone: ANONYMIZED_PHONE });
  });
});

describe("deletePersonalData", () => {
  it("borra por todas las variantes del numero y anonimiza paquetes y encuestas", async () => {
    mocks.messagesDelete.mockResolvedValue({ count: 4 });
    mocks.packagesUpdate.mockResolvedValue({ count: 1 });
    const counts = await deletePersonalData("+506 8800-1001");
    expect(counts.messages).toBe(4);
    expect(mocks.messagesDelete).toHaveBeenCalledWith({ where: { phone: { in: ["whatsapp:+50688001001"] } } });
    expect(mocks.packagesUpdate.mock.calls[0][0].data).toEqual({ recipientName: null, recipientPhone: null });
    expect(mocks.logCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ reason: "REQUEST", messages: 4, packages: 1 }),
    });
  });

  it("no toca nada si el numero esta vacio", async () => {
    await deletePersonalData("  ");
    expect(mocks.messagesDelete).not.toHaveBeenCalled();
  });
});
