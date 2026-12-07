import { Filter, ObjectId } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { JournalAudit } from "../types/models";
import { construirePagination } from "../utils/pagination";

export class AuditRepository {
  private get collection() {
    return DatabaseSingleton.getInstance().collection<JournalAudit>("journal_audit");
  }

  async ajouter(entree: JournalAudit) {
    await this.collection.insertOne(entree);
  }

  async lister(filtre: { type_ressource?: string; action?: string }, page: number, limit: number) {
    const mongoFiltre: Filter<JournalAudit> = {};
    if (filtre.type_ressource) mongoFiltre.type_ressource = filtre.type_ressource;
    if (filtre.action) mongoFiltre.action = filtre.action;
    const [items, total] = await Promise.all([
      this.collection
        .find(mongoFiltre)
        .sort({ date: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      this.collection.countDocuments(mongoFiltre)
    ]);
    return { items, pagination: construirePagination(page, limit, total) };
  }

  async parAdmin(adminId: ObjectId, limit = 20) {
    return this.collection.find({ admin_id: adminId }).sort({ date: -1 }).limit(limit).toArray();
  }
}
