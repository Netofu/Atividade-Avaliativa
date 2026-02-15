import express from 'express';
import { Server } from 'http';
import request from 'supertest';
import app from '../../src/app';
import prisma from '../../src/config/database';
import { logger } from '../../src/utils/logger';

export class TestServer {
  private static instance: TestServer;
  private server: Server;
  private baseUrl: string;

  private constructor() {
    this.baseUrl = '/api';
  }

  static async getInstance(): Promise<TestServer> {
    if (!TestServer.instance) {
      TestServer.instance = new TestServer();
      await TestServer.instance.start();
    }
    return TestServer.instance;
  }

  async start(): Promise<void> {
    const port = 3001; // Porta diferente para testes
    this.server = app.listen(port);
    logger.info(`Test server running on port ${port}`);
  }

  async stop(): Promise<void> {
    await prisma.$disconnect();
    this.server.close();
    logger.info('Test server stopped');
  }

  async clearDatabase(): Promise<void> {
    const tablenames = await prisma.$queryRaw<
      Array<{ tablename: string }>
    >`SELECT tablename FROM pg_tables WHERE schemaname='public'`;

    for (const { tablename } of tablenames) {
      if (tablename !== '_prisma_migrations') {
        try {
          await prisma.$executeRawUnsafe(
            `TRUNCATE TABLE "public"."${tablename}" RESTART IDENTITY CASCADE;`
          );
        } catch (error) {
          logger.error(`Error truncating table ${tablename}:`, error);
        }
      }
    }
  }

  // Métodos auxiliares para requisições HTTP
  async get(endpoint: string, token?: string) {
    const req = request(this.server).get(`${this.baseUrl}${endpoint}`);
    if (token) {
      req.set('Authorization', `Bearer ${token}`);
    }
    return req;
  }

  async post(endpoint: string, data: any, token?: string) {
    const req = request(this.server)
      .post(`${this.baseUrl}${endpoint}`)
      .send(data)
      .set('Content-Type', 'application/json');
    
    if (token) {
      req.set('Authorization', `Bearer ${token}`);
    }
    return req;
  }

  async put(endpoint: string, data: any, token?: string) {
    const req = request(this.server)
      .put(`${this.baseUrl}${endpoint}`)
      .send(data)
      .set('Content-Type', 'application/json');
    
    if (token) {
      req.set('Authorization', `Bearer ${token}`);
    }
    return req;
  }

  async patch(endpoint: string, data: any, token?: string) {
    const req = request(this.server)
      .patch(`${this.baseUrl}${endpoint}`)
      .send(data)
      .set('Content-Type', 'application/json');
    
    if (token) {
      req.set('Authorization', `Bearer ${token}`);
    }
    return req;
  }

  async delete(endpoint: string, token?: string) {
    const req = request(this.server).delete(`${this.baseUrl}${endpoint}`);
    if (token) {
      req.set('Authorization', `Bearer ${token}`);
    }
    return req;
  }

  // Métodos para criar dados de teste
  async createTestCategory(overrides: any = {}) {
    const defaultData = {
      name: `Test Category ${Date.now()}`,
      description: 'Test category description',
      isActive: true
    };

    return await prisma.category.create({
      data: { ...defaultData, ...overrides }
    });
  }

  async createTestReport(overrides: any = {}) {
    // Criar categoria se não for fornecida
    let categoryId = overrides.categoryId;
    if (!categoryId) {
      const category = await this.createTestCategory();
      categoryId = category.id;
    }

    const defaultData = {
      title: 'Test Report',
      description: 'This is a test report description with sufficient length',
      categoryId,
      location: 'Test Location',
      priority: 'MEDIA',
      status: 'ABERTA',
      reporterName: 'Test User'
    };

    return await prisma.report.create({
      data: { ...defaultData, ...overrides }
    });
  }

  async createTestUpdate(overrides: any = {}) {
    // Criar report se não for fornecido
    let reportId = overrides.reportId;
    if (!reportId) {
      const report = await this.createTestReport();
      reportId = report.id;
    }

    const defaultData = {
      reportId,
      comment: 'Test update comment with sufficient length',
      updatedBy: 'Test User'
    };

    return await prisma.update.create({
      data: { ...defaultData, ...overrides }
    });
  }

  async createTestReportWithHistory(updatesCount: number = 3) {
    const category = await this.createTestCategory();
    const report = await this.createTestReport({ categoryId: category.id });

    const updates = [];
    for (let i = 0; i < updatesCount; i++) {
      updates.push(
        await this.createTestUpdate({
          reportId: report.id,
          comment: `Update ${i + 1}: Test comment`,
          updatedBy: `User ${i + 1}`
        })
      );
    }

    return { category, report, updates };
  }

  async createBulkTestReports(count: number) {
    const category = await this.createTestCategory('Bulk Category');
    const reports = [];

    for (let i = 0; i < count; i++) {
      reports.push(
        await prisma.report.create({
          data: {
            title: `Bulk Report ${i + 1}`,
            description: `Description for bulk report ${i + 1} with sufficient length`,
            categoryId: category.id,
            location: `Location ${i + 1}`,
            priority: i % 3 === 0 ? 'ALTA' : i % 3 === 1 ? 'MEDIA' : 'BAIXA',
            status: i % 4 === 0 ? 'ABERTA' : 
                    i % 4 === 1 ? 'PROGRESSO' : 
                    i % 4 === 2 ? 'RESOLVIDA' : 'FECHADA'
          }
        })
      );
    }

    return { category, reports };
  }

  async createTestCategoryWithReports(reportsCount: number = 2) {
    const category = await this.createTestCategory();
    const reports = [];

    for (let i = 0; i < reportsCount; i++) {
      reports.push(
        await this.createTestReport({
          categoryId: category.id,
          title: `Report ${i + 1} for category`
        })
      );
    }

    return { category, reports };
  }
}

export const testServer = TestServer.getInstance();
