import request from 'supertest';
import app from '../../src/app';
import prisma from '../../src/config/database';
import { testServer } from '../helpers/test-server.helper';
import { updateFixtures } from '../fixtures/update.fixture';

describe('Update Routes Integration Tests', () => {
  beforeAll(async () => {
    await testServer;
  });

  afterAll(async () => {
    const server = await testServer;
    await server.stop();
  });

  beforeEach(async () => {
    const server = await testServer;
    await server.clearDatabase();
  });

  describe('POST /api/reports/:id/updates', () => {
    it('deve criar uma atualização com sucesso', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      const updateData = updateFixtures.valid[0];

      const response = await request(app)
        .post(`/api/reports/${report.id}/updates`)
        .send(updateData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Atualização registrada com sucesso');
      expect(response.body.data).toMatchObject({
        reportId: report.id,
        comment: updateData.comment,
        updatedBy: updateData.updatedBy
      });
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('createdAt');

      // Verificar no banco
      const savedUpdate = await prisma.update.findUnique({
        where: { id: response.body.data.id }
      });
      expect(savedUpdate).toBeTruthy();
    });

    it('deve criar atualização com status opcionais', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      const updateData = {
        comment: 'Status alterado',
        updatedBy: 'Sistema',
        statusOld: 'ABERTA',
        statusNew: 'PROGRESSO'
      };

      const response = await request(app)
        .post(`/api/reports/${report.id}/updates`)
        .send(updateData)
        .expect(201);

      expect(response.body.data).toMatchObject({
        statusOld: 'ABERTA',
        statusNew: 'PROGRESSO'
      });
    });

    it('deve retornar erro 404 para report inexistente', async () => {
      const response = await request(app)
        .post('/api/reports/99999/updates')
        .send(updateFixtures.valid[0])
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Denúncia não encontrada');
    });

    it('deve retornar erro 400 para comentário muito curto', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      const response = await request(app)
        .post(`/api/reports/${report.id}/updates`)
        .send(updateFixtures.invalid.shortComment)
        .expect(400);
    });

    it('deve retornar erro 400 para updatedBy muito longo', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      const response = await request(app)
        .post(`/api/reports/${report.id}/updates`)
        .send(updateFixtures.invalid.longUpdatedBy)
        .expect(400);
    });

    it('deve criar múltiplas atualizações para mesma denúncia', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      for (const update of updateFixtures.multiple) {
        const response = await request(app)
          .post(`/api/reports/${report.id}/updates`)
          .send(update)
          .expect(201);

        expect(response.body.data.comment).toBe(update.comment);
      }

      // Verificar total de atualizações
      const count = await prisma.update.count({
        where: { reportId: report.id }
      });
      expect(count).toBe(updateFixtures.multiple.length);
    });
  });

  describe('GET /api/reports/:id/updates', () => {
    it('deve listar atualizações de uma denúncia', async () => {
      const server = await testServer;
      const { report, updates } = await server.createTestReportWithHistory(3);

      const response = await request(app)
        .get(`/api/reports/${report.id}/updates`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Atualizações listadas com sucesso');
      expect(response.body.data).toHaveLength(3);
      expect(response.body.pagination.total).toBe(3);
    });

    it('deve retornar lista vazia quando não há atualizações', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      const response = await request(app)
        .get(`/api/reports/${report.id}/updates`)
        .expect(200);

      expect(response.body.data).toEqual([]);
      expect(response.body.pagination.total).toBe(0);
    });

    it('deve retornar atualizações em ordem cronológica inversa', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      // Criar atualizações com intervalos
      await prisma.update.create({
        data: {
          reportId: report.id,
          comment: 'Primeira',
          updatedBy: 'User1',
          createdAt: new Date('2024-01-01T10:00:00')
        }
      });

      await prisma.update.create({
        data: {
          reportId: report.id,
          comment: 'Segunda',
          updatedBy: 'User2',
          createdAt: new Date('2024-01-02T10:00:00')
        }
      });

      await prisma.update.create({
        data: {
          reportId: report.id,
          comment: 'Terceira',
          updatedBy: 'User3',
          createdAt: new Date('2024-01-03T10:00:00')
        }
      });

      const response = await request(app)
        .get(`/api/reports/${report.id}/updates`)
        .expect(200);

      const comments = response.body.data.map((u: any) => u.comment);
      expect(comments).toEqual(['Terceira', 'Segunda', 'Primeira']);
    });

    it('deve respeitar parâmetros de paginação', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      // Criar 15 atualizações
      for (let i = 1; i <= 15; i++) {
        await prisma.update.create({
          data: {
            reportId: report.id,
            comment: `Update ${i}`,
            updatedBy: `User ${i}`
          }
        });
      }

      const response = await request(app)
        .get(`/api/reports/${report.id}/updates`)
        .query({ page: 2, limit: 5 })
        .expect(200);

      expect(response.body.data).toHaveLength(5);
      expect(response.body.pagination).toMatchObject({
        page: 2,
        limit: 5,
        total: 15,
        totalPages: 3,
        hasNext: true,
        hasPrev: true
      });
    });

    it('deve retornar erro 404 para report inexistente', async () => {
      const response = await request(app)
        .get('/api/reports/99999/updates')
        .expect(404);
    });

    it('deve retornar apenas campos selecionados', async () => {
      const server = await testServer;
      const { report, updates } = await server.createTestReportWithHistory(1);

      const response = await request(app)
        .get(`/api/reports/${report.id}/updates`)
        .expect(200);

      const update = response.body.data[0];
      expect(update).toHaveProperty('id');
      expect(update).toHaveProperty('comment');
      expect(update).toHaveProperty('updatedBy');
      expect(update).toHaveProperty('statusOld');
      expect(update).toHaveProperty('statusNew');
      expect(update).toHaveProperty('createdAt');
      expect(update).not.toHaveProperty('reportId');
    });
  });

  describe('GET /api/reports/:id/updates/:updateId', () => {
    it('deve retornar uma atualização específica', async () => {
      const server = await testServer;
      const { report, updates } = await server.createTestReportWithHistory(1);
      const update = updates[0];

      const response = await request(app)
        .get(`/api/reports/${report.id}/updates/${update.id}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toMatchObject({
        id: update.id,
        reportId: report.id,
        comment: update.comment,
        updatedBy: update.updatedBy
      });
    });

    it('deve retornar erro 404 para update inexistente', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      const response = await request(app)
        .get(`/api/reports/${report.id}/updates/99999`)
        .expect(404);
    });
  });

  describe('Edge Cases', () => {
    it('deve lidar com caracteres especiais no comentário', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      const response = await request(app)
        .post(`/api/reports/${report.id}/updates`)
        .send({
          comment: 'Comentário @#$% com caracteres especiais!',
          updatedBy: 'User'
        })
        .expect(201);

      expect(response.body.data.comment).toBe('Comentário @#$% com caracteres especiais!');
    });

    it('deve lidar com acentuação', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      const response = await request(app)
        .post(`/api/reports/${report.id}/updates`)
        .send({
          comment: 'Comentário com acentuação e ção',
          updatedBy: 'Usuário'
        })
        .expect(201);

      expect(response.body.data.comment).toBe('Comentário com acentuação e ção');
      expect(response.body.data.updatedBy).toBe('Usuário');
    });

    it('deve permitir comentário com emojis', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      const response = await request(app)
        .post(`/api/reports/${report.id}/updates`)
        .send({
          comment: 'Comentário com 😊 emoji',
          updatedBy: 'User'
        })
        .expect(201);

      expect(response.body.data.comment).toBe('Comentário com 😊 emoji');
    });

    it('deve lidar com SQL injection no comentário', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      const maliciousComment = "'; DROP TABLE reports; --";
      
      const response = await request(app)
        .post(`/api/reports/${report.id}/updates`)
        .send({
          comment: maliciousComment,
          updatedBy: 'User'
        })
        .expect(201);

      expect(response.body.data.comment).toBe(maliciousComment);
      
      // Verificar se a tabela ainda existe
      const reportsCount = await prisma.report.count();
      expect(reportsCount).toBeGreaterThan(0);
    });

    it('deve permitir muitas atualizações sem degradação', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      // Criar 50 atualizações
      for (let i = 0; i < 50; i++) {
        await request(app)
          .post(`/api/reports/${report.id}/updates`)
          .send({
            comment: `Bulk update ${i}`,
            updatedBy: 'System'
          })
          .expect(201);
      }

      // Verificar listagem com paginação
      const response = await request(app)
        .get(`/api/reports/${report.id}/updates`)
        .query({ page: 5, limit: 10 })
        .expect(200);

      expect(response.body.pagination.total).toBe(50);
      expect(response.body.pagination.totalPages).toBe(5);
    });
  });

  describe('Performance Tests', () => {
    it('deve responder em menos de 200ms para listagem', async () => {
      const server = await testServer;
      const { report } = await server.createTestReportWithHistory(10);

      const start = Date.now();
      await request(app)
        .get(`/api/reports/${report.id}/updates`)
        .expect(200);
      const duration = Date.now() - start;

      expect(duration).toBeLessThan(200);
    });

    it('deve responder em menos de 100ms para criação', async () => {
      const server = await testServer;
      const report = await server.createTestReport();

      const start = Date.now();
      await request(app)
        .post(`/api/reports/${report.id}/updates`)
        .send(updateFixtures.valid[0])
        .expect(201);
      const duration = Date.now() - start;

      expect(duration).toBeLessThan(100);
    });
  });
});
