// infrastructure/database/repositories/TenantRepository.js

import { prisma } from '../prisma/client.js';
import { Tenant } from '../../../domain/entities/Tenant.js';

export class TenantRepository {
  _toDomain(data) {
    if (!data) return null;
    return new Tenant({
      id: data.id,
      name: data.name,
      slug: data.slug,
      email: data.email,
      phone: data.phone,
      industry: data.industry,
      plan: data.plan.toLowerCase(),
      status: data.status.toLowerCase(),
      settings: data.settings,
      whatsappConfig: data.whatsappConfig,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    });
  }

  async findById(id) {
    const data = await prisma.tenant.findUnique({
      where: { id },
      include: { whatsappConfig: true },
    });
    return this._toDomain(data);
  }

  async findBySlug(slug) {
    const data = await prisma.tenant.findUnique({
      where: { slug },
      include: { whatsappConfig: true },
    });
    return this._toDomain(data);
  }

  async findByPhoneNumberId(phoneNumberId) {
    const config = await prisma.whatsAppConfig.findFirst({
      where: { phoneNumberId },
      include: { tenant: true },
    });
    if (!config) return null;
    return this._toDomain({ ...config.tenant, whatsappConfig: config });
  }

  async getWhatsAppConfig(tenantId) {
    return await prisma.whatsAppConfig.findUnique({
      where: { tenantId },
    });
  }

  async create(data) {
    const tenant = await prisma.tenant.create({ data });
    return this._toDomain(tenant);
  }

  async update(id, data) {
    const tenant = await prisma.tenant.update({ where: { id }, data });
    return this._toDomain(tenant);
  }

  async upsertWhatsAppConfig(tenantId, configData) {
    return await prisma.whatsAppConfig.upsert({
      where: { tenantId },
      create: { tenantId, ...configData },
      update: configData,
    });
  }
}
